/*
 * WHAT THIS FILE IS FOR
 * The body of GET /api/experiments/{id}/logs: one batch of lines plus the cursor for the next poll.
 *   {"items": [...], "nextAfterSeq": 121}
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   LogService.tail() builds it. The client sends nextAfterSeq back as ?afterSeq= next time, so it
 *   only ever receives NEW lines (cursor pagination, not page numbers).
 *
 * ON THE FRONTEND
 *   Milestone 4: the log panel polls every couple of seconds while the run is active and appends
 *   "items" to what it already shows.
 */
package com.mlsystemslab.telemetry.web.dto;

import java.util.List;

// nextAfterSeq = seq of the last returned line, or the same cursor again if nothing new arrived.
public record LogPageResponse(List<LogEntryResponse> items, long nextAfterSeq) {
}
