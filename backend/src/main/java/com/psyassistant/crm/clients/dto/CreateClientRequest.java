package com.psyassistant.crm.clients.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.psyassistant.crm.leads.dto.ContactMethodRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/**
 * Request body for creating a client directly, without a lead.
 *
 * @param fullName            client's full name
 * @param contactMethods      at least one contact method
 * @param notes               optional free-text notes
 * @param assignedTherapistId optional therapist profile id; must belong to the caller's
 *                            organization and have a linked user, whose id is stored on the client
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record CreateClientRequest(
        @NotBlank(message = "Full name must not be blank")
        @Size(max = 255, message = "Full name must not exceed 255 characters")
        String fullName,

        @NotEmpty(message = "At least one contact method is required")
        @Valid
        List<ContactMethodRequest> contactMethods,

        @Size(max = 5000, message = "Notes must not exceed 5000 characters")
        String notes,

        UUID assignedTherapistId
) {
}
