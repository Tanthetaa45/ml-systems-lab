/*
 * WHAT THIS FILE IS FOR
 * Database access for the artifacts table; all three queries come from the method names.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * ArtifactService -> here -> artifacts.
 *
 * ON THE FRONTEND
 * Nothing directly; it feeds the artifact list and the downloads.
 */
package com.mlsystemslab.artifact.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mlsystemslab.artifact.domain.Artifact;

public interface ArtifactRepository extends JpaRepository<Artifact, UUID> {

    List<Artifact> findByExperimentIdOrderByRelativePathAsc(UUID experimentId);

    // Was this path already announced? Then update that row instead of adding a second one.
    Optional<Artifact> findByExperimentIdAndRelativePath(UUID experimentId, String relativePath);

    // Both ids: /experiments/A/artifacts/{an artifact of B} must be a 404.
    Optional<Artifact> findByIdAndExperimentId(UUID id, UUID experimentId);
}
