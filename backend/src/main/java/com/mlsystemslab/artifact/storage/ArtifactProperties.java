/*
 * WHAT THIS FILE IS FOR
 * The mlsl.artifacts.root setting: the folder the worker writes run files to and the backend reads.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * ARTIFACT_ROOT / application.yml -> this record -> LocalFileSystemArtifactStorage.
 *
 * ON THE FRONTEND
 * Nothing directly. If it points at the wrong folder, every download is a 404.
 */
package com.mlsystemslab.artifact.storage;

import java.nio.file.Path;

import jakarta.validation.constraints.NotNull;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "mlsl.artifacts")
public record ArtifactProperties(@NotNull Path root) {
}
