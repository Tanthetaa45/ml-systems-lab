/*
 * WHAT THIS FILE IS FOR
 * Integration tests for ImplementationSyncService against a real PostgreSQL (Testcontainers),
 * with WorkerClient replaced by a Mockito mock so each test decides what the "worker" advertises.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Covers the sync rules: new modules are added and linked to their paper, a repeat sync updates
 *   instead of duplicating, unlisted versions are retired (not deleted), and an unknown paper slug
 *   is stored without a paper.
 *
 * ON THE FRONTEND
 *   Nothing; test code.
 */
package com.mlsystemslab.catalog.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import com.mlsystemslab.catalog.domain.Implementation;
import com.mlsystemslab.catalog.repository.ImplementationRepository;
import com.mlsystemslab.catalog.service.ImplementationSyncService.SyncResult;
import com.mlsystemslab.execution.client.WorkerClient;
import com.mlsystemslab.execution.client.dto.WorkerModuleDescriptor;
import com.mlsystemslab.support.PostgresIntegrationTest;

@SpringBootTest
class ImplementationSyncServiceIntegrationTest extends PostgresIntegrationTest {

    // Replaces the real WorkerClient bean in this test's Spring context.
    @MockitoBean
    private WorkerClient workerClient;

    @Autowired
    private ImplementationSyncService syncService;

    @Autowired
    private ImplementationRepository implementations;

    @Autowired
    private JdbcTemplate jdbc;

    // Each test starts from an empty table so the retire counts are exact. Experiments go first
    // (they reference implementations); their child rows are removed by ON DELETE CASCADE.
    @BeforeEach
    void startWithoutImplementations() {
        jdbc.update("DELETE FROM experiments");
        jdbc.update("DELETE FROM implementations");
    }

    @Test
    void addsNewModulesAndLinksThemToTheirPaper() {
        when(workerClient.listModules()).thenReturn(List.of(
                module("diagnostics.dummy", "0.1.0", null),
                module("paged_attention.allocator", "0.1.0", "paged-attention")));

        SyncResult result = syncService.sync();

        assertThat(result).isEqualTo(new SyncResult(2, 0, 0));
        Implementation paged = implementations.findByModuleKeyAndVersion("paged_attention.allocator", "0.1.0").orElseThrow();
        assertThat(paged.isActive()).isTrue();
        assertThat(jdbc.queryForObject(
                "SELECT p.slug FROM implementations i JOIN papers p ON p.id = i.paper_id WHERE i.module_key = ?",
                String.class, "paged_attention.allocator")).isEqualTo("paged-attention");
    }

    @Test
    void secondSyncUpdatesInsteadOfDuplicating() {
        when(workerClient.listModules()).thenReturn(List.of(module("diagnostics.dummy", "0.1.0", null)));
        syncService.sync();

        when(workerClient.listModules()).thenReturn(List.of(new WorkerModuleDescriptor("diagnostics.dummy", "0.1.0",
                null, "Renamed", "new text", List.of("cpu", "mps"), Map.of("type", "object"))));
        SyncResult result = syncService.sync();

        assertThat(result).isEqualTo(new SyncResult(0, 1, 0));
        assertThat(implementations.count()).isEqualTo(1);
        Implementation dummy = implementations.findByModuleKeyAndVersion("diagnostics.dummy", "0.1.0").orElseThrow();
        assertThat(dummy.getName()).isEqualTo("Renamed");
        assertThat(dummy.getSupportedDevices()).containsExactly("cpu", "mps");
    }

    @Test
    void modulesNoLongerAdvertisedAreRetiredNotDeleted() {
        when(workerClient.listModules()).thenReturn(List.of(
                module("diagnostics.dummy", "0.1.0", null), module("diagnostics.dummy", "0.2.0", null)));
        syncService.sync();

        when(workerClient.listModules()).thenReturn(List.of(module("diagnostics.dummy", "0.2.0", null)));
        SyncResult result = syncService.sync();

        assertThat(result).isEqualTo(new SyncResult(0, 1, 1));
        assertThat(implementations.count()).isEqualTo(2);
        assertThat(implementations.findByModuleKeyAndVersion("diagnostics.dummy", "0.1.0").orElseThrow().isActive())
                .isFalse();
    }

    @Test
    void unknownPaperSlugIsStoredWithoutAPaper() {
        when(workerClient.listModules()).thenReturn(List.of(module("mystery.module", "1.0.0", "no-such-paper")));

        syncService.sync();

        assertThat(jdbc.queryForObject("SELECT paper_id IS NULL FROM implementations WHERE module_key = ?",
                Boolean.class, "mystery.module")).isTrue();
    }

    private static WorkerModuleDescriptor module(String key, String version, String paperSlug) {
        return new WorkerModuleDescriptor(key, version, paperSlug, key, "test module", List.of("cpu"),
                Map.of("type", "object"));
    }
}
