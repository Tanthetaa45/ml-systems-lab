/*
 * WHAT THIS FILE IS FOR
 * One file a run produced (table artifacts): METADATA only. The bytes stay on disk under
 * <ARTIFACT_ROOT>/<experiment-id>/<relative path>.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * Worker writes the file -> "artifact" event -> ArtifactService.record -> this row.
 * GET /artifacts reads the rows; GET /artifacts/{id}/content uses the row to find the file.
 *
 * ON THE FRONTEND
 * One row of the experiment's artifact list: name, kind, size, download button.
 */
package com.mlsystemslab.artifact.domain;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "artifacts")
public class Artifact {

    @Id
    private UUID id;

    // Plain UUID, not @ManyToOne: we never need the Experiment object from here (as in ExperimentLog).
    @Column(name = "experiment_id", nullable = false)
    private UUID experimentId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private ArtifactKind kind;

    // "samples.csv" or "raw/samples.csv"; UNIQUE per experiment.
    @Column(name = "relative_path", nullable = false)
    private String relativePath;

    @Column(name = "content_type", nullable = false, length = 128)
    private String contentType;

    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;

    // SqlTypes.CHAR because the column is char(64), as for Experiment.configSha256.
    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(nullable = false, length = 64)
    private String sha256;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    // For Hibernate only.
    protected Artifact() {
    }

    public Artifact(UUID id, UUID experimentId, ArtifactKind kind, String relativePath, String contentType,
            long sizeBytes, String sha256, Instant createdAt) {
        this.id = id;
        this.experimentId = experimentId;
        this.kind = kind;
        this.relativePath = relativePath;
        this.contentType = contentType;
        this.sizeBytes = sizeBytes;
        this.sha256 = sha256;
        this.createdAt = createdAt;
    }

    // The same path was written again (manifest.json: once at start, once at the end). Keeps the id,
    // so a download link the browser already has stays valid.
    public void replaceContent(ArtifactKind kind, String contentType, long sizeBytes, String sha256) {
        this.kind = kind;
        this.contentType = contentType;
        this.sizeBytes = sizeBytes;
        this.sha256 = sha256;
    }

    public UUID getId() {
        return id;
    }

    public UUID getExperimentId() {
        return experimentId;
    }

    public ArtifactKind getKind() {
        return kind;
    }

    public String getRelativePath() {
        return relativePath;
    }

    public String getContentType() {
        return contentType;
    }

    public long getSizeBytes() {
        return sizeBytes;
    }

    public String getSha256() {
        return sha256;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
