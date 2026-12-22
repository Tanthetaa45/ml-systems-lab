/*
 * WHAT THIS FILE IS FOR
 * The backend's inbound endpoint for the worker: POST /internal/v1/runs/{id}/events. Checks X-Worker-Token
 * (constant-time compare), validates the batch, hands it to the ingestion service and answers 204.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * Responses follow docs/api/worker-protocol.md: 204 applied, 401 bad token, 404 unknown run, 409 {expectedSeq} on a gap.
 *
 * ON THE FRONTEND
 * Not called by the browser; /internal/** is worker-only.
 */
package com.mlsystemslab.execution.ingest;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.mlsystemslab.execution.client.WorkerProperties;
import com.mlsystemslab.execution.ingest.dto.RunEventBatch;

@RestController
@RequestMapping("/internal/v1/runs")
public class WorkerEventController {

    private final RunEventIngestionService ingestion;
    private final byte[] expectedToken;

    public WorkerEventController(RunEventIngestionService ingestion, WorkerProperties properties) {
        this.ingestion = ingestion;
        this.expectedToken = properties.sharedSecret().getBytes(StandardCharsets.UTF_8);
    }

    @PostMapping("/{experimentId}/events")
    public ResponseEntity<Void> receive(@PathVariable UUID experimentId,
            @RequestHeader(name = "X-Worker-Token", required = false) String token,
            @Valid @RequestBody RunEventBatch batch) {
        requireToken(token);
        ingestion.ingest(experimentId, batch.events());
        return ResponseEntity.noContent().build();
    }

    @ExceptionHandler(EventSequenceGapException.class)
    ResponseEntity<Map<String, Long>> onGap(EventSequenceGapException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("expectedSeq", ex.getExpectedSeq()));
    }

    private void requireToken(String token) {
        byte[] given = token == null ? new byte[0] : token.getBytes(StandardCharsets.UTF_8);
        // Constant-time compare so response timing does not leak how much of the token matched.
        if (!MessageDigest.isEqual(given, expectedToken)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Missing or invalid X-Worker-Token");
        }
    }
}
