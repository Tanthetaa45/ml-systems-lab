/*
 * WHAT THIS FILE IS FOR
 * Keeps the `implementations` table in step with the modules the Python worker advertises.
 * For every (moduleKey, version) the worker lists: add a row if new, refresh it if known.
 * Every active row the worker no longer lists is retired (active = false), never deleted,
 * because past experiments still reference it.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   @Scheduled timer (5 s after start-up, then every 60 s) -> sync() -> WorkerClient.listModules()
 *   (GET /v1/modules) -> one transaction of Implementation add / refresh / retire.
 *
 * ON THE FRONTEND
 *   Module counts on the Papers page, the Modules section of a paper page, and the module picker
 *   and generated config form on New experiment all read the rows this service maintains.
 */
package com.mlsystemslab.catalog.service;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import com.mlsystemslab.catalog.domain.Implementation;
import com.mlsystemslab.catalog.domain.Paper;
import com.mlsystemslab.catalog.repository.ImplementationRepository;
import com.mlsystemslab.catalog.repository.PaperRepository;
import com.mlsystemslab.execution.client.WorkerClient;
import com.mlsystemslab.execution.client.WorkerUnavailableException;
import com.mlsystemslab.execution.client.dto.WorkerModuleDescriptor;

@Service
public class ImplementationSyncService {

    private static final Logger log = LoggerFactory.getLogger(ImplementationSyncService.class);

    private final WorkerClient workerClient;
    private final ImplementationRepository implementations;
    private final PaperRepository papers;
    private final TransactionTemplate transaction; // programmatic transactions, see sync()
    private final Clock clock;                     // injected so tests control "now"
    private final boolean autoSync;                // mlsl.catalog.auto-sync; false in integration tests

    public ImplementationSyncService(WorkerClient workerClient, ImplementationRepository implementations,
            PaperRepository papers, TransactionTemplate transaction, Clock clock,
            @Value("${mlsl.catalog.auto-sync}") boolean autoSync) {
        this.workerClient = workerClient;
        this.implementations = implementations;
        this.papers = papers;
        this.transaction = transaction;
        this.clock = clock;
        this.autoSync = autoSync;
    }

    // Immutable summary of one sync: logged by the timer and asserted by the tests.
    public record SyncResult(int added, int updated, int retired) {
    }

    // fixedDelay: the next run starts 60 s after the previous one FINISHED, so runs never overlap.
    // A down worker is expected (e.g. backend started first): log and retry next time.
    @Scheduled(initialDelayString = "${mlsl.catalog.initial-delay}", fixedDelayString = "${mlsl.catalog.sync-interval}")
    void scheduledSync() {
        if (!autoSync) {
            return;
        }
        try {
            SyncResult result = sync();
            log.info("Catalog sync: {} added, {} updated, {} retired", result.added(), result.updated(), result.retired());
        } catch (WorkerUnavailableException e) {
            log.warn("Catalog sync skipped: {}", e.getMessage());
        }
    }

    // The HTTP call happens OUTSIDE the transaction (no DB connection held while waiting on the
    // network); all row changes then commit together or not at all.
    // TransactionTemplate instead of @Transactional: scheduledSync() calls sync() on `this`, which
    // bypasses Spring's proxy, so a @Transactional annotation here would be silently ignored.
    public SyncResult sync() {
        List<WorkerModuleDescriptor> advertised = workerClient.listModules();
        return transaction.execute(status -> apply(advertised, clock.instant()));
    }

    // Runs inside the transaction. Refreshed entities need no save(): Hibernate's dirty checking
    // writes the changes of managed entities at commit.
    private SyncResult apply(List<WorkerModuleDescriptor> advertised, Instant now) {
        int added = 0;
        int updated = 0;
        for (WorkerModuleDescriptor module : advertised) {
            Paper paper = resolvePaper(module);
            var existing = implementations.findByModuleKeyAndVersion(module.moduleKey(), module.version());
            if (existing.isPresent()) {
                existing.get().refresh(paper, module.name(), module.description(), module.configSchema(),
                        module.supportedDevices(), now);
                updated++;
            } else {
                implementations.save(new Implementation(UUID.randomUUID(), paper, module.moduleKey(),
                        module.version(), module.name(), module.description(), module.configSchema(),
                        module.supportedDevices(), now));
                added++;
            }
        }
        int retired = retireMissing(advertised);
        return new SyncResult(added, updated, retired);
    }

    // Any active row whose (moduleKey, version) the worker did not list is retired.
    private int retireMissing(List<WorkerModuleDescriptor> advertised) {
        int retired = 0;
        for (Implementation implementation : implementations.findByActiveTrue()) {
            boolean stillAdvertised = advertised.stream()
                    .anyMatch(m -> implementation.matches(m.moduleKey(), m.version()));
            if (!stillAdvertised) {
                implementation.retire();
                retired++;
            }
        }
        return retired;
    }

    // Diagnostics modules have no paper. An unknown slug is a worker/seed mismatch: keep the module
    // usable (stored without a paper) and warn, rather than failing the whole sync.
    private Paper resolvePaper(WorkerModuleDescriptor module) {
        if (!module.belongsToPaper()) {
            return null;
        }
        return papers.findBySlug(module.paperSlug()).orElseGet(() -> {
            log.warn("Module {} {} names unknown paper '{}'; stored without a paper",
                    module.moduleKey(), module.version(), module.paperSlug());
            return null;
        });
    }
}
