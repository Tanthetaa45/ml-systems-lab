/*
 * WHAT THIS FILE IS FOR
 * Computes an experiment's configSha256. Identical configs must ALWAYS get identical hashes, even if
 * the JSON keys arrive in a different order ({"a":1,"b":2} and {"b":2,"a":1} are the same config),
 * so it hashes a CANONICAL form with keys sorted at every nesting level.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentService.create() -> configHasher.sha256(request.config()) -> stored on the experiment
 *   (char(64) column). A rerun copies the original's hash, since its config is identical.
 *
 * ON THE FRONTEND
 *   Milestone 4: the short hash on the experiment page (3fa9c1...), and later a "find runs with an
 *   identical config" link.
 */
package com.mlsystemslab.experiment.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Map;

import org.springframework.stereotype.Component;

// Jackson 3 lives in tools.jackson.* (Jackson 2 was com.fasterxml.jackson.*, which won't compile here).
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.json.JsonMapper;

// @Component: Spring creates one instance and injects it into ExperimentService (and a test could swap it).
@Component
public class ConfigHasher {

    // Our own JSON writer (not Spring's shared one, so changing it can't affect anything else),
    // configured to sort map keys alphabetically, including inside nested maps.
    private final JsonMapper canonicalJson = JsonMapper.builder()
            .enable(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS)
            .build();

    // config -> sorted JSON text -> UTF-8 bytes -> SHA-256 (32 bytes) -> 64 lowercase hex characters.
    public String sha256(Map<String, Object> config) {
        byte[] json = canonicalJson.writeValueAsString(config).getBytes(StandardCharsets.UTF_8);
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(json));
        } catch (NoSuchAlgorithmException e) {
            // Checked exception Java forces us to handle, though every JDK must provide SHA-256.
            throw new IllegalStateException("SHA-256 is always available in the JDK", e);
        }
    }
}
