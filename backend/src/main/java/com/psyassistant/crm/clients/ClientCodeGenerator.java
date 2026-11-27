package com.psyassistant.crm.clients;

import java.util.UUID;

/**
 * Builds the human-readable client code derived from the client's UUID.
 */
public final class ClientCodeGenerator {

    private static final String PREFIX = "CL-";
    private static final int CODE_LENGTH = 8;

    private ClientCodeGenerator() {
    }

    /**
     * Builds the client code: {@code CL-} followed by the first 8 hex characters of the id, upper case.
     *
     * @param clientId the client UUID
     * @return the client code
     */
    public static String forClientId(final UUID clientId) {
        String raw = clientId.toString().replace("-", "").toUpperCase();
        return PREFIX + raw.substring(0, CODE_LENGTH);
    }
}
