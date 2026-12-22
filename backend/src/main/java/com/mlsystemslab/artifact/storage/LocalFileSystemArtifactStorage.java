/*
 * WHAT THIS FILE IS FOR
 * ArtifactStorage on a local folder: <root>/<experiment-id>/<relative path>, read-only. Refuses every
 * path that would end up outside the run's own folder (path traversal), including through a symlink.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * The worker writes the files -> ArtifactService -> here -> Resource -> streamed to the browser.
 *
 * ON THE FRONTEND
 * Supplies the bytes behind the download button.
 */
package com.mlsystemslab.artifact.storage;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;
import java.util.Optional;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

@Component
public class LocalFileSystemArtifactStorage implements ArtifactStorage {

    private static final Logger log = LoggerFactory.getLogger(LocalFileSystemArtifactStorage.class);

    private final Path root;

    public LocalFileSystemArtifactStorage(ArtifactProperties properties) {
        this.root = properties.root().toAbsolutePath().normalize();
        log.info("Reading artifacts from {}", root); // a wrong ARTIFACT_ROOT is visible at start-up
    }

    @Override
    public boolean isSafePath(UUID experimentId, String relativePath) {
        return resolve(experimentId, relativePath).isPresent();
    }

    @Override
    public Optional<Resource> open(UUID experimentId, String relativePath) {
        return resolve(experimentId, relativePath)
                .filter(Files::isRegularFile)
                .filter(file -> staysInside(folder(experimentId), file))
                .map(FileSystemResource::new);
    }

    private Path folder(UUID experimentId) {
        return root.resolve(experimentId.toString());
    }

    // Text check: ".." and absolute paths. Same rule as the table's ck_artifacts_safe_path.
    private Optional<Path> resolve(UUID experimentId, String relativePath) {
        if (relativePath == null || relativePath.isBlank()) {
            return Optional.empty();
        }
        try {
            Path relative = Path.of(relativePath);
            for (Path part : relative) {
                if (part.toString().equals("..")) {
                    return Optional.empty();
                }
            }
            return relative.isAbsolute() ? Optional.empty() : Optional.of(folder(experimentId).resolve(relative));
        } catch (InvalidPathException e) { // e.g. a NUL character
            return Optional.empty();
        }
    }

    // Disk check: toRealPath follows symlinks, so a link pointing outside the folder is caught too.
    private static boolean staysInside(Path folder, Path file) {
        try {
            return file.toRealPath().startsWith(folder.toRealPath());
        } catch (IOException e) {
            return false;
        }
    }
}
