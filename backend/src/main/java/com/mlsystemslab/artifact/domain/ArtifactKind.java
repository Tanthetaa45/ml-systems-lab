/*
 * WHAT THIS FILE IS FOR
 * What sort of file an artifact is. Same names as the worker's Python ArtifactKind and the CHECK
 * constraint on artifacts.kind, so change all three together.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * "artifact" event -> ArtifactService.record -> Artifact.kind -> ArtifactResponse.
 *
 * ON THE FRONTEND
 * The label on each row of the artifact list (Manifest, Raw samples, Plot, ...).
 */
package com.mlsystemslab.artifact.domain;

public enum ArtifactKind {
    MANIFEST, LOG, METRICS_CSV, RAW_SAMPLES, PLOT, REPORT, OTHER
}
