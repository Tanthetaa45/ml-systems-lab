/*
 * WHAT THIS FILE IS FOR
 * The request body {"events": [...]}. @Valid on the element type runs RunEvent's checks on every item.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * The worker sends up to 100 events per batch; the backend applies one batch in one transaction.
 *
 * ON THE FRONTEND
 * Nothing directly.
 */
package com.mlsystemslab.execution.ingest.dto;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;

public record RunEventBatch(@NotEmpty List<@Valid RunEvent> events) {
}
