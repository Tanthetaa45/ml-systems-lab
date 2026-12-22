/*
 * WHAT THIS FILE IS FOR
 * Where artifact files are read from, as an interface: ArtifactService asks for "this path of this
 * experiment" and doesn't know whether that is a local folder or, later, S3 or Google Cloud Storage.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * ArtifactService.open -> ArtifactStorage.open -> LocalFileSystemArtifactStorage -> the file.
 *
 * ON THE FRONTEND
 * Nothing directly; it is behind the download button.
 */
package com.mlsystemslab.artifact.storage;

import java.util.Optional;
import java.util.UUID;

import org.springframework.core.io.Resource;

public interface ArtifactStorage {

    // Could a file with this path exist inside a run's folder? false for "../x", "/etc/passwd", "".
    boolean isSafePath(UUID experimentId, String relativePath);

    // Empty when the file is missing or the path is unsafe.
    Optional<Resource> open(UUID experimentId, String relativePath);
}
