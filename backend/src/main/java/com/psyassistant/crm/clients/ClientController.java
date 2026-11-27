package com.psyassistant.crm.clients;

import com.psyassistant.common.exception.ErrorResponse;
import com.psyassistant.crm.clients.dto.ClientDetailDto;
import com.psyassistant.crm.clients.dto.ClientPageResponse;
import com.psyassistant.crm.clients.dto.ClientSummaryDto;
import com.psyassistant.crm.clients.dto.CreateClientRequest;
import com.psyassistant.crm.clients.dto.UpdateClientProfileRequest;
import com.psyassistant.crm.clients.dto.UpdateClientTagsRequest;
import com.psyassistant.users.UserManagementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/**
 * REST endpoints for reading client records.
 *
 * <p>Clients are created either by converting a lead or directly via {@code POST /api/v1/clients}.
 */
@RestController
@RequestMapping("/api/v1/clients")
@Tag(name = "CRM — Client Management",
        description = "Read access to client profiles created from converted leads")
public class ClientController {

    private final ClientProfileService clientProfileService;
    private final TimelineService timelineService;

    /**
     * Constructs the controller.
     *
     * @param clientProfileService client profile service
     * @param timelineService timeline service
     */
    public ClientController(final ClientProfileService clientProfileService,
                           final TimelineService timelineService) {
        this.clientProfileService = clientProfileService;
        this.timelineService = timelineService;
    }

    /**
     * Returns a list of all clients as lightweight summaries for dropdown/selection UIs.
     * Sorted alphabetically by display name.
     *
     * @return 200 with list of client summaries
     */
    @Operation(summary = "List all clients",
            description = "Returns lightweight client summaries for dropdown/selection UIs")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "List of clients",
            content = @Content(array = @ArraySchema(schema = @Schema(implementation = ClientSummaryDto.class)))),
        @ApiResponse(responseCode = "403", description = "Access denied",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
    })
    @GetMapping
    @PreAuthorize("hasAuthority('MANAGE_CLIENTS') "
            + "or hasAuthority('READ_CLIENTS_ALL') "
            + "or hasAuthority('READ_ASSIGNED_CLIENTS')")
    public ResponseEntity<List<ClientSummaryDto>> getAllClients() {
        return ResponseEntity.ok(clientProfileService.getAllClients());
    }

    /**
     * Returns a paginated, filterable client list for the /clients UI.
     *
     * @param page         zero-based page index (default 0)
     * @param size         page size between 1 and 100 (default 20)
     * @param sort         sort field: fullName | createdAt (default fullName)
     * @param dir          sort direction: asc | desc (default asc)
     * @param q            optional text filter
     * @param tags         optional tag filter (OR semantics, repeatable)
     * @param therapistId  optional assigned therapist UUID filter
     * @return 200 with a {@link ClientPageResponse}
     */
    @Operation(summary = "List clients (paginated)",
            description = "Paginated list with text search, tag filter, and therapist filter")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Client page",
            content = @Content(schema = @Schema(implementation = ClientPageResponse.class))),
        @ApiResponse(responseCode = "403", description = "Access denied",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
    })
    @GetMapping("/list")
    @PreAuthorize("hasAuthority('MANAGE_CLIENTS') "
            + "or hasAuthority('READ_CLIENTS_ALL') "
            + "or hasAuthority('READ_ASSIGNED_CLIENTS')")
    public ResponseEntity<ClientPageResponse> listClients(
            @RequestParam(value = "page", defaultValue = "0") final int page,
            @RequestParam(value = "size", defaultValue = "20") final int size,
            @RequestParam(value = "sort", defaultValue = "fullName") final String sort,
            @RequestParam(value = "dir", defaultValue = "asc") final String dir,
            @RequestParam(value = "q", required = false) final String q,
            @RequestParam(value = "tags", required = false) final List<String> tags,
            @RequestParam(value = "therapistId", required = false) final UUID therapistId) {
        return ResponseEntity.ok(
                clientProfileService.listClients(page, size, sort, dir, q, tags, therapistId));
    }

    /**
     * Returns all distinct tag values across all clients, sorted alphabetically.
     * Used to populate the tag filter dropdown on the client list page.
     *
     * @return 200 with sorted list of tag strings
     */
    @Operation(summary = "Get all client tags",
            description = "Returns distinct tag values for populating the tag filter")
    @ApiResponse(responseCode = "200", description = "Sorted distinct tags")
    @GetMapping("/tags")
    @PreAuthorize("hasAuthority('MANAGE_CLIENTS') "
            + "or hasAuthority('READ_CLIENTS_ALL') "
            + "or hasAuthority('READ_ASSIGNED_CLIENTS')")
    public ResponseEntity<List<String>> getAllTags() {
        return ResponseEntity.ok(clientProfileService.getAllTags());
    }

    /**
     * Returns the full detail view of a single client.
     *
     * @param id the client's UUID
     * @return 200 with a {@link ClientDetailDto}, or 404 if not found
     */
    @Operation(summary = "Get client",
            description = "Returns the full detail view of a single client")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Client detail",
            content = @Content(schema = @Schema(implementation = ClientDetailDto.class))),
        @ApiResponse(responseCode = "404", description = "Client not found",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
    })
    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('MANAGE_CLIENTS') "
            + "or hasAuthority('READ_CLIENTS_ALL') "
            + "or hasAuthority('READ_ASSIGNED_CLIENTS')")
    public ResponseEntity<ClientDetailDto> getClient(@PathVariable final UUID id) {
        return ResponseEntity.ok(clientProfileService.getClientProfile(id));
    }

    /**
     * Fully replaces PA-23 slice-one profile fields.
     *
     * @param id      client UUID
     * @param request validated profile update request
     * @param auth    current authentication principal
     * @return 200 with updated profile details
     */
    @Operation(summary = "Update client",
            description = "Full replacement of PA-23 slice-one profile fields")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Client updated",
            content = @Content(schema = @Schema(implementation = ClientDetailDto.class))),
        @ApiResponse(responseCode = "400", description = "Validation error",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
        @ApiResponse(responseCode = "403", description = "Access denied",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
        @ApiResponse(responseCode = "404", description = "Client not found",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
        @ApiResponse(responseCode = "409", description = "Update conflict",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
    })
    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('MANAGE_CLIENTS')")
    public ResponseEntity<ClientDetailDto> updateClient(
            @PathVariable final UUID id,
            @Valid @RequestBody final UpdateClientProfileRequest request,
            final Authentication auth) {
        UUID actorId = UserManagementService.currentPrincipalId();
        String actorName = auth != null ? auth.getName() : null;
        return ResponseEntity.ok(clientProfileService.updateClientProfile(id, request, actorId, actorName));
    }

    /**
     * Creates a client directly, bypassing the lead stage.
     */
    @Operation(summary = "Create client",
            description = "Creates a client directly without a lead")
    @ApiResponses({
        @ApiResponse(responseCode = "201", description = "Client created",
            content = @Content(schema = @Schema(implementation = ClientDetailDto.class))),
        @ApiResponse(responseCode = "400", description = "Validation error",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
        @ApiResponse(responseCode = "403", description = "Access denied",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
        @ApiResponse(responseCode = "422", description = "Assigned therapist not found",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
    })
    @PostMapping
    @PreAuthorize("hasAuthority('MANAGE_CLIENTS')")
    public ResponseEntity<ClientDetailDto> createClient(
            @Valid @RequestBody final CreateClientRequest request,
            final Authentication auth) {
        UUID actorId = UserManagementService.currentPrincipalId();
        String actorName = auth != null ? auth.getName() : null;
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(clientProfileService.createClient(request, actorId, actorName));
    }

    /**
     * Replaces all client tags in one request.
     */
    @PatchMapping("/{id}/tags")
    @PreAuthorize("hasAuthority('MANAGE_CLIENTS')")
    public ResponseEntity<ClientDetailDto> updateClientTags(
            @PathVariable final UUID id,
            @Valid @RequestBody final UpdateClientTagsRequest request,
            final Authentication auth) {
        UUID actorId = UserManagementService.currentPrincipalId();
        String actorName = auth != null ? auth.getName() : null;
        return ResponseEntity.ok(clientProfileService.updateClientTags(id, request, actorId, actorName));
    }

    /**
     * Uploads or replaces a profile photo for one client.
     */
    @PostMapping(path = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('MANAGE_CLIENTS')")
    public ResponseEntity<ClientDetailDto> uploadClientPhoto(
            @PathVariable final UUID id,
            @RequestParam("version") final Long version,
            @RequestParam("file") final MultipartFile file,
            final Authentication auth) {
        UUID actorId = UserManagementService.currentPrincipalId();
        String actorName = auth != null ? auth.getName() : null;
        return ResponseEntity.ok(
                clientProfileService.uploadClientPhoto(id, version, file, actorId, actorName)
        );
    }

    /**
     * Streams the client profile photo bytes.
     */
    @GetMapping("/{id}/photo")
    @PreAuthorize("hasAuthority('MANAGE_CLIENTS') "
            + "or hasAuthority('READ_CLIENTS_ALL') "
            + "or hasAuthority('READ_ASSIGNED_CLIENTS')")
    public ResponseEntity<byte[]> getClientPhoto(@PathVariable final UUID id) {
        ClientPhotoData photo = clientProfileService.getClientPhoto(id);
        MediaType mediaType;
        try {
            mediaType = MediaType.parseMediaType(photo.mimeType());
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Stored photo has invalid mime type", ex);
        }
        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(photo.content());
    }

    /**
     * Searches clients by name, email, phone, code, or tags.
     * Returns results ordered by relevance.
     *
     * @param query search term (case-insensitive)
     * @param limit maximum number of results (default 10, max 50)
     * @return 200 with list of matching clients
     */
    @Operation(summary = "Search clients",
            description = "Full-text search across name, email, phone, code, and tags")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Search results",
            content = @Content(array = @ArraySchema(
                schema = @Schema(implementation = com.psyassistant.crm.clients.dto.ClientSearchDto.class)))),
        @ApiResponse(responseCode = "403", description = "Access denied",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
    })
    @GetMapping("/search")
    @PreAuthorize("hasAuthority('MANAGE_CLIENTS') "
            + "or hasAuthority('READ_CLIENTS_ALL') "
            + "or hasAuthority('READ_ASSIGNED_CLIENTS')")
    public ResponseEntity<List<com.psyassistant.crm.clients.dto.ClientSearchDto>> searchClients(
            @RequestParam("q") final String query,
            @RequestParam(value = "limit", defaultValue = "10") final int limit) {
        return ResponseEntity.ok(clientProfileService.searchClients(query, limit));
    }

    /**
     * Returns the activity timeline for a specific client.
     * Aggregates appointments, profile changes, and conversion history.
     *
     * @param id client UUID
     * @param eventTypes optional event type filter (comma-separated)
     * @param page page number (0-based, default 0)
     * @param size page size (default 50, max 100)
     * @return 200 with list of timeline events in descending chronological order
     */
    @Operation(summary = "Get client timeline",
            description = "Returns activity timeline with appointments, profile changes, and history")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Timeline events",
            content = @Content(array = @ArraySchema(
                schema = @Schema(implementation = com.psyassistant.crm.clients.dto.TimelineEventDto.class)))),
        @ApiResponse(responseCode = "403", description = "Access denied",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class))),
        @ApiResponse(responseCode = "404", description = "Client not found",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
    })
    @GetMapping("/{id}/timeline")
    @PreAuthorize("hasAuthority('MANAGE_CLIENTS') "
            + "or hasAuthority('READ_CLIENTS_ALL') "
            + "or hasAuthority('READ_ASSIGNED_CLIENTS')")
    public ResponseEntity<List<com.psyassistant.crm.clients.dto.TimelineEventDto>> getClientTimeline(
            @PathVariable final UUID id,
            @RequestParam(value = "eventTypes", required = false) final List<String> eventTypes,
            @RequestParam(value = "page", defaultValue = "0") final int page,
            @RequestParam(value = "size", defaultValue = "50") final int size) {
        return ResponseEntity.ok(timelineService.getClientTimeline(id, eventTypes, page, size));
    }
}
