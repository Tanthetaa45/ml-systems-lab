/*
 * WHAT THIS FILE IS FOR
 * Artifacts from worker event to download, against real Postgres and a real temp folder: list,
 * content and headers, the rewritten manifest, unsafe paths, a missing file, another run's artifact.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * RunEventIngestionService -> ArtifactService -> ArtifactController, with files placed by the test
 * where the worker would put them.
 *
 * ON THE FRONTEND
 * Guards the artifact list and the download button.
 */
package com.mlsystemslab.artifact;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.mlsystemslab.artifact.domain.Artifact;
import com.mlsystemslab.artifact.repository.ArtifactRepository;
import com.mlsystemslab.catalog.domain.Implementation;
import com.mlsystemslab.catalog.repository.ImplementationRepository;
import com.mlsystemslab.catalog.repository.PaperRepository;
import com.mlsystemslab.execution.ingest.RunEventIngestionService;
import com.mlsystemslab.execution.ingest.dto.RunEvent;
import com.mlsystemslab.experiment.domain.Experiment;
import com.mlsystemslab.experiment.repository.ExperimentRepository;
import com.mlsystemslab.support.PostgresIntegrationTest;

@SpringBootTest
class ArtifactApiTest extends PostgresIntegrationTest {

    @TempDir
    static Path root;

    @DynamicPropertySource // points the storage at the temp folder before the context starts
    static void artifactRoot(DynamicPropertyRegistry registry) {
        registry.add("mlsl.artifacts.root", root::toString);
    }

    @Autowired
    private RunEventIngestionService ingestion;
    @Autowired
    private ArtifactRepository artifacts;
    @Autowired
    private ExperimentRepository experiments;
    @Autowired
    private PaperRepository papers;
    @Autowired
    private ImplementationRepository implementations;
    @Autowired
    private WebApplicationContext context;

    private MockMvc mvc;
    private UUID experimentId;

    @BeforeEach
    void createExperiment() {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
        experimentId = newExperiment();
    }

    @Test
    void anAnnouncedFileIsListedAndCanBeDownloaded() throws Exception {
        writeFile("raw/samples.csv", "step,ms\n0,1.5\n");
        ingestion.ingest(experimentId, List.of(artifact(1, "RAW_SAMPLES", "raw/samples.csv", "text/csv", 14)));

        mvc.perform(get("/api/experiments/{id}/artifacts", experimentId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].kind").value("RAW_SAMPLES"))
                .andExpect(jsonPath("$[0].sizeBytes").value(14));
        mvc.perform(get("/api/experiments/{id}/artifacts/{a}/content", experimentId, only().getId()))
                .andExpect(status().isOk())
                .andExpect(content().string("step,ms\n0,1.5\n"))
                .andExpect(header().string("Content-Disposition", containsString("attachment")))
                .andExpect(header().string("Content-Disposition", containsString("samples.csv")));
    }

    @Test
    void aFileWrittenTwiceKeepsOneRowAndItsId() {
        ingestion.ingest(experimentId, List.of(artifact(1, "MANIFEST", "manifest.json", "application/json", 10)));
        UUID id = only().getId();
        ingestion.ingest(experimentId, List.of(artifact(2, "MANIFEST", "manifest.json", "application/json", 99)));

        assertThat(only().getId()).isEqualTo(id);
        assertThat(only().getSizeBytes()).isEqualTo(99);
    }

    @Test
    void anUnsafePathIsIgnoredWithoutBlockingTheRestOfTheBatch() {
        ingestion.ingest(experimentId, List.of(
                artifact(1, "OTHER", "../secret.txt", "text/plain", 1),
                artifact(2, "OTHER", "/etc/passwd", "text/plain", 1),
                artifact(3, "OTHER", "fine.txt", "text/plain", 1)));

        assertThat(only().getRelativePath()).isEqualTo("fine.txt");
        assertThat(experiments.findById(experimentId).orElseThrow().getLastEventSeq()).isEqualTo(3);
    }

    @Test
    void missingFilesSymlinksAndOtherRunsArtifactsAreNotFound() throws Exception {
        Files.writeString(root.resolve("outside.txt"), "secret");
        Files.createDirectories(root.resolve(experimentId.toString()));
        Files.createSymbolicLink(root.resolve(experimentId.toString()).resolve("link.txt"),
                root.resolve("outside.txt"));
        writeFile("real.txt", "x");
        ingestion.ingest(experimentId, List.of(
                artifact(1, "OTHER", "gone.txt", "text/plain", 1),
                artifact(2, "OTHER", "link.txt", "text/plain", 6),
                artifact(3, "OTHER", "real.txt", "text/plain", 1)));

        assertContentNotFound(experimentId, "gone.txt");
        assertContentNotFound(experimentId, "link.txt");
        assertContentNotFound(newExperiment(), "real.txt"); // right artifact, wrong experiment
        mvc.perform(get("/api/experiments/{id}/artifacts", UUID.randomUUID())).andExpect(status().isNotFound());
    }

    private void assertContentNotFound(UUID urlExperiment, String path) throws Exception {
        UUID id = artifacts.findByExperimentIdAndRelativePath(experimentId, path).orElseThrow().getId();
        mvc.perform(get("/api/experiments/{id}/artifacts/{a}/content", urlExperiment, id))
                .andExpect(status().isNotFound());
    }

    private Artifact only() {
        List<Artifact> all = artifacts.findByExperimentIdOrderByRelativePathAsc(experimentId);
        assertThat(all).hasSize(1);
        return all.getFirst();
    }

    private void writeFile(String path, String text) throws IOException {
        Path file = root.resolve(experimentId.toString()).resolve(path);
        Files.createDirectories(file.getParent());
        Files.writeString(file, text);
    }

    private static RunEvent artifact(long seq, String kind, String path, String contentType, int size) {
        return new RunEvent(seq, "artifact", Instant.now(), Map.of("kind", kind, "relativePath", path,
                "contentType", contentType, "sizeBytes", size, "sha256", "a".repeat(64)));
    }

    private UUID newExperiment() {
        Implementation implementation = implementations.save(new Implementation(UUID.randomUUID(),
                papers.findBySlug("paged-attention").orElseThrow(), "test." + UUID.randomUUID(), "0.1.0",
                "Test module", null, Map.of(), List.of("cpu"), Instant.now()));
        return experiments.save(new Experiment(UUID.randomUUID(), "artifacts", implementation, null,
                Map.of("generator", "none", "params", Map.of()), Map.of(), "0".repeat(64), 1L, "cpu",
                null, false, Instant.now())).getId();
    }
}
