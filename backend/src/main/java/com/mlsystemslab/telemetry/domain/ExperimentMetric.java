/*
 * WHAT THIS FILE IS FOR
 * One measured / simulated / computed number from a run (table experiment_metrics). A row is either
 *   - a SUMMARY scalar (step = null), e.g. kv.blocks.peak_used = 3012 count, or
 *   - ONE POINT of a time series (step = 0, 1, 2, ...), e.g. kv.utilization at step 7 = 0.41.
 * Every value carries its EvidenceClass, so nothing simulated can be mistaken for a measurement.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Write side (Milestone 2b): worker MetricRecorder -> event batch -> RunEventIngestionService
 *   -> new ExperimentMetric(...).
 *   Read side (now): TelemetryController GET /metrics -> MetricService (groups points into series)
 *   -> ExperimentMetricRepository -> this.
 *
 * ON THE FRONTEND
 *   Milestone 4: summary cards ("Peak blocks 3,012 · SIMULATED") and one chart line per series.
 */
package com.mlsystemslab.telemetry.domain;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "experiment_metrics")
public class ExperimentMetric {

    // bigint identity: Postgres assigns the id on INSERT. Long (object): null until saved.
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // A plain UUID column, not @ManyToOne Experiment: one run can write tens of thousands of metric
    // rows, we never need the Experiment object from a metric, and the 2b ingestion code only has
    // the id. The database foreign key still guarantees the experiment exists.
    @Column(name = "experiment_id", nullable = false)
    private UUID experimentId;

    // Dotted metric name, e.g. "kv.fragmentation.internal_ratio".
    @Column(nullable = false, length = 128)
    private String name;

    // double precision column.
    @Column(nullable = false)
    private double value;

    // "count", "ratio", "ms", "bytes", ...
    @Column(nullable = false, length = 32)
    private String unit;

    // Stored by NAME ('SIMULATED'), matching the table's CHECK constraint.
    @Enumerated(EnumType.STRING)
    @Column(name = "evidence_class", nullable = false, length = 24)
    private EvidenceClass evidenceClass;

    // Long (nullable): null = summary scalar, a number = position in a time series.
    private Long step;

    // Extra labels (jsonb), e.g. {"block_size": 16}. Same name + different tags = different series.
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> tags;

    @Column(name = "recorded_at", nullable = false)
    private Instant recordedAt;

    // For Hibernate only.
    protected ExperimentMetric() {
    }

    // public: the 2b ingestion service (package execution.ingest) creates these.
    public ExperimentMetric(UUID experimentId, String name, double value, String unit,
            EvidenceClass evidenceClass, Long step, Map<String, Object> tags, Instant recordedAt) {
        this.experimentId = experimentId;
        this.name = name;
        this.value = value;
        this.unit = unit;
        this.evidenceClass = evidenceClass;
        this.step = step;
        // null -> {} (the column is NOT NULL); LinkedHashMap copy, since Map.copyOf rejects null values.
        this.tags = tags == null ? new LinkedHashMap<>() : new LinkedHashMap<>(tags);
        this.recordedAt = recordedAt;
    }

    // ------------------------------------------------------------------ getters (read-only)

    public Long getId() {
        return id;
    }

    public UUID getExperimentId() {
        return experimentId;
    }

    public String getName() {
        return name;
    }

    public double getValue() {
        return value;
    }

    public String getUnit() {
        return unit;
    }

    public EvidenceClass getEvidenceClass() {
        return evidenceClass;
    }

    public Long getStep() {
        return step;
    }

    public Map<String, Object> getTags() {
        return Collections.unmodifiableMap(tags); // read-only view
    }

    public Instant getRecordedAt() {
        return recordedAt;
    }
}
