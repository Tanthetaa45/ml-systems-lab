/*
 * WHAT THIS FILE IS FOR
 * The JSON shape of one element of GET /api/papers/{slug}/modules: a runnable module version.
 * Internal fields of the entity (active, syncedAt) are deliberately left out: the API only ever
 * lists active modules.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Python module (Pydantic config model) -> worker GET /v1/modules (M2b) -> implementations row
 *   -> CatalogService.toResponse(...) -> this record -> JSON
 *   -> frontend form -> the user's input comes back as "config" in POST /api/experiments,
 *      together with "implementationId" (= id below).
 *
 * ON THE FRONTEND (Milestone 4)
 *   One row in the Modules section of a paper page (name, moduleKey + version badge, device chips,
 *   "Run experiment" button); configSchema generates the New experiment form's input fields.
 */
package com.mlsystemslab.catalog.web.dto;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** One runnable module in GET /api/papers/{slug}/modules. */
public record ImplementationResponse(
        UUID id,                          // JSON string; sent back as implementationId when creating an experiment
        String moduleKey,                 // e.g. "paged_attention.block_manager"
        String version,                   // e.g. "0.1.0"
        String name,
        String description,
        List<String> supportedDevices,    // e.g. ["cpu","mps"] -> device chips / allowed device choices
        Map<String, Object> configSchema) { // JSON Schema, passed through untouched (null values kept)

}
