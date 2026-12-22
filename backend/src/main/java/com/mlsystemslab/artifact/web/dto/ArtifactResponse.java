/*
 * WHAT THIS FILE IS FOR
 * One item of GET /api/experiments/{id}/artifacts.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * Artifact -> ArtifactResponse.from -> JSON.
 *
 * ON THE FRONTEND
 * One row of the artifact list; id builds the download link .../artifacts/{id}/content.
 */
package com.mlsystemslab.artifact.web.dto;

import java.time.Instant;
import java.util.UUID;

import com.mlsystemslab.artifact.domain.Artifact;
import com.mlsystemslab.artifact.domain.ArtifactKind;

public record ArtifactResponse(UUID id, ArtifactKind kind, String relativePath, String contentType,
        long sizeBytes, String sha256, Instant createdAt) {

    public static ArtifactResponse from(Artifact a) {
        return new ArtifactResponse(a.getId(), a.getKind(), a.getRelativePath(), a.getContentType(),
                a.getSizeBytes(), a.getSha256(), a.getCreatedAt());
    }
}
