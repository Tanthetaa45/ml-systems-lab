/*
 * WHAT THIS FILE IS FOR
 * The body of GET /api/experiments/{id}/metrics (docs/api/rest-api.md):
 *   {"summary": [{name, value, unit, evidenceClass, tags}],
 *    "series":  [{name, unit, evidenceClass, tags, points: [{step, value}, ...]}]}
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   MetricService splits the flat experiment_metrics rows into summary values (step = null) and
 *   series (rows grouped by name + unit + evidenceClass + tags) -> this record -> JSON.
 *
 * ON THE FRONTEND
 *   Milestone 4: "summary" -> the cards row ("Peak blocks 3,012 · SIMULATED");
 *   "series" -> one line per series on the metric charts, each with its evidence badge.
 */
package com.mlsystemslab.telemetry.web.dto;

import java.util.List;
import java.util.Map;

import com.mlsystemslab.telemetry.domain.EvidenceClass;

public record MetricResponse(List<Summary> summary, List<Series> series) {

    // One scalar result of the run, e.g. kv.blocks.peak_used = 3012 count.
    public record Summary(String name, double value, String unit, EvidenceClass evidenceClass,
            Map<String, Object> tags) {
    }

    // One chart line: everything that identifies it, plus its points in step order.
    public record Series(String name, String unit, EvidenceClass evidenceClass, Map<String, Object> tags,
            List<Point> points) {
    }

    // One (x, y) point: step on the x axis, value on the y axis.
    public record Point(long step, double value) {
    }
}
