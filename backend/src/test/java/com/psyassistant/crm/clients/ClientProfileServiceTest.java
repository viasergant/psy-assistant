package com.psyassistant.crm.clients;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import com.psyassistant.common.tenant.TenantContext;
import com.psyassistant.crm.clients.audit.ClientProfileAuditRecorder;
import com.psyassistant.crm.clients.dto.ClientDetailDto;
import com.psyassistant.crm.clients.dto.CreateClientRequest;
import com.psyassistant.crm.clients.dto.UpdateClientProfileRequest;
import com.psyassistant.crm.clients.dto.UpdateClientTagsRequest;
import com.psyassistant.crm.leads.dto.ContactMethodRequest;
import com.psyassistant.sessions.repository.SessionRecordRepository;
import com.psyassistant.therapists.domain.TherapistProfile;
import com.psyassistant.therapists.repository.TherapistProfileRepository;
import jakarta.persistence.EntityNotFoundException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

/**
 * Unit tests for {@link ClientProfileService}.
 */
@ExtendWith(MockitoExtension.class)
class ClientProfileServiceTest {

    @Mock
    private ClientRepository clientRepository;

    @Mock
    private ClientProfileAuditRecorder auditRecorder;

    @Mock
    private ClientTagRepository clientTagRepository;

    @Mock
    private ClientPhotoStorage clientPhotoStorage;

    @Mock
    private SessionRecordRepository sessionRecordRepository;

    @Mock
    private TherapistProfileRepository therapistProfileRepository;

    private ClientProfileService service;

    private final UUID clientId = UUID.randomUUID();
    private final UUID therapistId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        service = new ClientProfileService(
                clientRepository,
                clientTagRepository,
                auditRecorder,
                clientPhotoStorage,
                5_242_880L,
                sessionRecordRepository,
                therapistProfileRepository
        );
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
        TenantContext.clear();
    }

    @Test
    void getClientProfileForManageClientsReturnsEditableCapabilities() {
        Client client = makeClient(clientId, 4L, therapistId);
        when(clientRepository.findById(clientId)).thenReturn(Optional.of(client));
        when(clientTagRepository.findAllByClientId(clientId)).thenReturn(List.of());
        setAuth(UUID.randomUUID(), "MANAGE_CLIENTS");

        ClientDetailDto dto = service.getClientProfile(clientId);

        assertThat(dto.id()).isEqualTo(clientId);
        assertThat(dto.canEditProfile()).isTrue();
        assertThat(dto.canEditTags()).isTrue();
        assertThat(dto.canUploadPhoto()).isTrue();
    }

    @Test
    void getClientProfileForAssignedTherapistReturnsReadOnly() {
        Client client = makeClient(clientId, 2L, therapistId);
        when(clientRepository.findById(clientId)).thenReturn(Optional.of(client));
        when(clientTagRepository.findAllByClientId(clientId)).thenReturn(List.of());
        setAuth(therapistId, "READ_ASSIGNED_CLIENTS");

        ClientDetailDto dto = service.getClientProfile(clientId);

        assertThat(dto.canEditProfile()).isFalse();
        assertThat(dto.id()).isEqualTo(clientId);
    }

    @Test
    void getClientProfileForUnassignedTherapistThrowsAccessDenied() {
        Client client = makeClient(clientId, 2L, therapistId);
        when(clientRepository.findById(clientId)).thenReturn(Optional.of(client));
        setAuth(UUID.randomUUID(), "READ_ASSIGNED_CLIENTS");

        assertThatThrownBy(() -> service.getClientProfile(clientId))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void updateClientProfileWithoutManageClientsThrowsAccessDenied() {
        setAuth(UUID.randomUUID(), "READ_CLIENTS_ALL");

        assertThatThrownBy(() -> service.updateClientProfile(
                clientId,
                updateRequest(1L, "Updated"),
                UUID.randomUUID(),
                "tester"))
                .isInstanceOf(AccessDeniedException.class);

        verify(clientRepository, never()).save(any(Client.class));
    }

    @Test
    void updateClientProfileWithStaleVersionThrowsConflict() {
        Client client = makeClient(clientId, 3L, therapistId);
        when(clientRepository.findById(clientId)).thenReturn(Optional.of(client));
        setAuth(UUID.randomUUID(), "MANAGE_CLIENTS");

        assertThatThrownBy(() -> service.updateClientProfile(
                clientId,
                updateRequest(2L, "Updated"),
                UUID.randomUUID(),
                "tester"))
                .isInstanceOf(ObjectOptimisticLockingFailureException.class);

        verify(clientRepository, never()).save(any(Client.class));
    }

    @Test
    void updateClientProfileWritesAuditWhenFieldsChange() {
        UUID actorId = UUID.randomUUID();
        Client client = makeClient(clientId, 1L, therapistId);
        when(clientRepository.findById(clientId)).thenReturn(Optional.of(client));
        when(clientRepository.save(any(Client.class))).thenAnswer(inv -> inv.getArgument(0));
        when(clientTagRepository.findAllByClientId(clientId)).thenReturn(List.of());
        setAuth(actorId, "MANAGE_CLIENTS");

        ClientDetailDto dto = service.updateClientProfile(
                clientId,
                updateRequest(1L, "Anna Updated"),
                actorId,
                actorId.toString());

        assertThat(dto.fullName()).isEqualTo("Anna Updated");
        verify(clientRepository).save(any(Client.class));
        verify(auditRecorder).recordProfileUpdate(any(), any(), any(), any());
    }

    @Test
    void getClientProfileUnknownIdThrowsNotFound() {
        when(clientRepository.findById(clientId)).thenReturn(Optional.empty());
        setAuth(UUID.randomUUID(), "MANAGE_CLIENTS");

        assertThatThrownBy(() -> service.getClientProfile(clientId))
                .isInstanceOf(EntityNotFoundException.class);
    }

    @Test
    void updateClientTagsReplacesTagSet() {
        UUID actorId = UUID.randomUUID();
        Client client = makeClient(clientId, 2L, therapistId);
        when(clientRepository.findById(clientId)).thenReturn(Optional.of(client));
        when(clientRepository.save(any(Client.class))).thenAnswer(inv -> inv.getArgument(0));
        when(clientTagRepository.findAllByClientId(clientId)).thenReturn(List.of());
        setAuth(actorId, "MANAGE_CLIENTS");

        ClientDetailDto dto = service.updateClientTags(
                clientId,
                new UpdateClientTagsRequest(2L, List.of("adult", "priority")),
                actorId,
                "actor"
        );

        assertThat(dto.tags()).containsExactly("adult", "priority");
        InOrder inOrder = org.mockito.Mockito.inOrder(clientTagRepository);
        inOrder.verify(clientTagRepository).deleteAllByClientId(clientId);
        inOrder.verify(clientTagRepository).flush();
        inOrder.verify(clientTagRepository).saveAll(any());
    }

    private Client makeClient(final UUID id, final Long version, final UUID assignedTherapistId) {
        Client client = new Client("Anna Kovalenko");
        client.setAssignedTherapistId(assignedTherapistId);
        ReflectionTestUtils.setField(client, "id", id);
        ReflectionTestUtils.setField(client, "version", version);
        return client;
    }

    private UpdateClientProfileRequest updateRequest(final Long version, final String fullName) {
        return new UpdateClientProfileRequest(
                version,
                fullName,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null
        );
    }

    @Test
    void createClientBuildsClientInCallersOrgWithoutLead() {
        UUID orgId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        TenantContext.set(orgId);
        setAuth(actorId, "MANAGE_CLIENTS");
        when(clientRepository.save(any(Client.class))).thenAnswer(inv -> {
            Client c = inv.getArgument(0);
            if (c.getId() == null) {
                ReflectionTestUtils.setField(c, "id", clientId);
            }
            return c;
        });

        service.createClient(new CreateClientRequest("Jane Doe",
                List.of(new ContactMethodRequest("EMAIL", "jane@example.com", true)), "note", null),
                actorId, "actor");

        ArgumentCaptor<Client> captor = ArgumentCaptor.forClass(Client.class);
        verify(clientRepository, org.mockito.Mockito.times(2)).save(captor.capture());
        Client saved = captor.getValue();
        assertThat(saved.getOrgId()).isEqualTo(orgId);
        assertThat(saved.getOwnerId()).isEqualTo(actorId);
        assertThat(saved.getSourceLeadId()).isNull();
        assertThat(saved.getClientCode()).isEqualTo(ClientCodeGenerator.forClientId(clientId));
        assertThat(saved.getContactMethods()).hasSize(1);
        verify(auditRecorder).recordCreated(clientId, actorId, "actor");
    }

    @Test
    void createClientStoresTheTherapistsUserIdNotTheProfileId() {
        UUID orgId = UUID.randomUUID();
        UUID therapistUserId = UUID.randomUUID();
        TenantContext.set(orgId);
        setAuth(UUID.randomUUID(), "MANAGE_CLIENTS");
        TherapistProfile profile = new TherapistProfile();
        profile.setOrgId(orgId);
        profile.setUserId(therapistUserId);
        when(therapistProfileRepository.findById(therapistId)).thenReturn(Optional.of(profile));
        when(clientRepository.save(any(Client.class))).thenAnswer(inv -> {
            Client c = inv.getArgument(0);
            ReflectionTestUtils.setField(c, "id", clientId);
            return c;
        });

        service.createClient(new CreateClientRequest("Jane Doe",
                List.of(new ContactMethodRequest("EMAIL", "j@example.com", true)), null, therapistId),
                UUID.randomUUID(), "actor");

        ArgumentCaptor<Client> captor = ArgumentCaptor.forClass(Client.class);
        verify(clientRepository, org.mockito.Mockito.atLeastOnce()).save(captor.capture());
        assertThat(captor.getValue().getAssignedTherapistId()).isEqualTo(therapistUserId);
    }

    @Test
    void createClientRejectsTherapistWithoutLinkedUser() {
        UUID orgId = UUID.randomUUID();
        TenantContext.set(orgId);
        setAuth(UUID.randomUUID(), "MANAGE_CLIENTS");
        TherapistProfile profile = new TherapistProfile();
        profile.setOrgId(orgId);
        when(therapistProfileRepository.findById(therapistId)).thenReturn(Optional.of(profile));
        CreateClientRequest request = new CreateClientRequest("Jane Doe",
                List.of(new ContactMethodRequest("EMAIL", "j@example.com", true)), null, therapistId);

        assertThatThrownBy(() -> service.createClient(request, UUID.randomUUID(), "actor"))
                .isInstanceOf(ResponseStatusException.class);
        verify(clientRepository, never()).save(any());
    }

    @Test
    void createClientRejectsTherapistFromAnotherOrg() {
        TenantContext.set(UUID.randomUUID());
        setAuth(UUID.randomUUID(), "MANAGE_CLIENTS");
        TherapistProfile foreign = new TherapistProfile();
        foreign.setOrgId(UUID.randomUUID());
        when(therapistProfileRepository.findById(therapistId)).thenReturn(Optional.of(foreign));

        CreateClientRequest request = new CreateClientRequest("Jane Doe",
                List.of(new ContactMethodRequest("PHONE", "+380501234567", true)), null, therapistId);

        assertThatThrownBy(() -> service.createClient(request, UUID.randomUUID(), "actor"))
                .isInstanceOf(ResponseStatusException.class);
        verify(clientRepository, never()).save(any());
    }

    @Test
    void createClientWithoutManageClientsIsDenied() {
        TenantContext.set(UUID.randomUUID());
        setAuth(UUID.randomUUID(), "READ_CLIENTS_ALL");
        CreateClientRequest request = new CreateClientRequest("Jane Doe",
                List.of(new ContactMethodRequest("EMAIL", "j@example.com", true)), null, null);

        assertThatThrownBy(() -> service.createClient(request, UUID.randomUUID(), "actor"))
                .isInstanceOf(AccessDeniedException.class);
    }

    private void setAuth(final UUID subject, final String authority) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        subject.toString(),
                        "N/A",
                        java.util.List.of(new SimpleGrantedAuthority(authority))
                )
        );
    }
}
