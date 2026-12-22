/*
 * WHAT THIS FILE IS FOR
 * The read endpoints for a run's files (docs/api/rest-api.md):
 *   GET /api/experiments/{id}/artifacts                      -> list of ArtifactResponse
 *   GET /api/experiments/{id}/artifacts/{artifactId}/content -> the file itself
 *
 * WHERE IT SITS IN THE WORKFLOW
 * Browser -> this controller -> ArtifactService -> database + artifacts folder.
 *
 * ON THE FRONTEND
 * The artifact list and its download buttons on the experiment page.
 */
package com.mlsystemslab.artifact.web;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;

import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mlsystemslab.artifact.service.ArtifactService;
import com.mlsystemslab.artifact.web.dto.ArtifactResponse;

@RestController
@RequestMapping("/api/experiments/{id}/artifacts")
public class ArtifactController {

    private final ArtifactService service;

    public ArtifactController(ArtifactService service) {
        this.service = service;
    }

    @GetMapping
    List<ArtifactResponse> list(@PathVariable UUID id) {
        return service.list(id);
    }

    // Returning a Resource streams the file in chunks, so a 1 GB trajectory never sits in memory.
    @GetMapping("/{artifactId}/content")
    ResponseEntity<Resource> content(@PathVariable UUID id, @PathVariable UUID artifactId) {
        ArtifactService.Download download = service.open(id, artifactId);
        String fileName = Path.of(download.artifact().getRelativePath()).getFileName().toString();
        // "attachment" + nosniff: the browser saves the file and never runs it as a page of our site.
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(download.artifact().getContentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(fileName, StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .body(download.content());
    }
}
