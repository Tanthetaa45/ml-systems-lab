/*
 * WHAT THIS FILE IS FOR
 * One entry of the worker's GET /v1/modules list: the Java twin of Python's ModuleInfo
 * (worker/src/mlsl_worker/core/contracts.py). It describes one runnable module version.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   WorkerClient.listModules() -> ImplementationSyncService -> one Implementation row per
 *   (moduleKey, version), added or refreshed.
 *
 * ON THE FRONTEND
 *   Indirectly: the synced rows are the modules on a paper page and in the New experiment picker,
 *   and configSchema is what the generated config form is built from.
 */
package com.mlsystemslab.execution.client.dto;

import java.util.List;
import java.util.Map;

public record WorkerModuleDescriptor(
        String moduleKey,                  // e.g. "diagnostics.dummy"
        String version,                    // e.g. "0.1.0"; with moduleKey, the identity of a row
        String paperSlug,                  // e.g. "paged-attention"; null for diagnostics modules
        String name,                       // human-readable name
        String description,
        List<String> supportedDevices,     // e.g. ["cpu", "mps"]
        Map<String, Object> configSchema) { // the module's Pydantic config model as JSON Schema

    // Names the "null slug = diagnostics" rule, so callers do not write null checks.
    public boolean belongsToPaper() {
        return paperSlug != null;
    }
}
