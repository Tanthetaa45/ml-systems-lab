/*
 * WHAT THIS FILE IS FOR
 * Everything about artifacts: record one announced by the worker, list a run's artifacts, open one
 * for download.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * Write: RunEventIngestionService ("artifact" event) -> record -> artifacts row.
 * Read:  ArtifactController -> list / open -> ArtifactRepository + ArtifactStorage.
 *
 * ON THE FRONTEND
 * The artifact list and the download button on the experiment page.
 */
package com.mlsystemslab.artifact.service;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mlsystemslab.artifact.domain.Artifact;
import com.mlsystemslab.artifact.domain.ArtifactKind;
import com.mlsystemslab.artifact.repository.ArtifactRepository;
import com.mlsystemslab.artifact.storage.ArtifactStorage;
import com.mlsystemslab.artifact.web.dto.ArtifactResponse;
import com.mlsystemslab.experiment.repository.ExperimentRepository;
import com.mlsystemslab.shared.web.ResourceNotFoundException;

@Service
@Transactional(readOnly = true)
public class ArtifactService {

    private static final Logger log = LoggerFactory.getLogger(ArtifactService.class);

    // What a download needs: the row (name, type) and the bytes.
    public record Download(Artifact artifact, Resource content) {
    }

    private final ArtifactRepository artifacts;
    private final ExperimentRepository experiments;
    private final ArtifactStorage storage;

    public ArtifactService(ArtifactRepository artifacts, ExperimentRepository experiments, ArtifactStorage storage) {
        this.artifacts = artifacts;
        this.experiments = experiments;
        this.storage = storage;
    }

    // Joins the ingestion transaction. An unsafe path is skipped, not thrown: an exception would roll
    // back the whole batch, and the worker would resend that same batch forever.
    @Transactional
    public void record(UUID experimentId, ArtifactKind kind, String relativePath, String contentType,
            long sizeBytes, String sha256, Instant createdAt) {
        if (!storage.isSafePath(experimentId, relativePath)) {
            log.warn("Ignoring artifact with unsafe path '{}' for {}", relativePath, experimentId);
            return;
        }
        // The found entity is managed: changing it is enough, Hibernate writes the UPDATE at commit.
        artifacts.findByExperimentIdAndRelativePath(experimentId, relativePath).ifPresentOrElse(
                existing -> existing.replaceContent(kind, contentType, sizeBytes, sha256),
                () -> artifacts.save(new Artifact(UUID.randomUUID(), experimentId, kind, relativePath,
                        contentType, sizeBytes, sha256, createdAt)));
    }

    public List<ArtifactResponse> list(UUID experimentId) {
        if (!experiments.existsById(experimentId)) {
            throw new ResourceNotFoundException("Experiment", experimentId);
        }
        return artifacts.findByExperimentIdOrderByRelativePathAsc(experimentId).stream()
                .map(ArtifactResponse::from)
                .toList();
    }

    // 404 both when there is no such row and when the row exists but the file was deleted from disk.
    public Download open(UUID experimentId, UUID artifactId) {
        return artifacts.findByIdAndExperimentId(artifactId, experimentId)
                .flatMap(artifact -> storage.open(experimentId, artifact.getRelativePath())
                        .map(content -> new Download(artifact, content)))
                .orElseThrow(() -> new ResourceNotFoundException("Artifact", artifactId));
    }
}
