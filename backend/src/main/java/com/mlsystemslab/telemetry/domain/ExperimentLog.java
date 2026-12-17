/*
 * WHAT THIS FILE IS FOR
 * One log line a module wrote during a run (table experiment_logs). seq is the line's position in
 * that run (1, 2, 3, ...), unique per experiment; the UI uses it as a cursor to tail the log.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Write side (Milestone 2b): worker -> event batch -> RunEventIngestionService -> new ExperimentLog(...)
 *   Read side (now): TelemetryController GET /logs -> LogService -> ExperimentLogRepository -> this.
 *
 * ON THE FRONTEND
 *   Milestone 4: the live log panel on the experiment page:
 *     10:15:32  INFO     pa.block_manager  allocated 16 blocks
 *     10:15:33  WARNING  pa.block_manager  free list below 5%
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
@Table(name = "experiment_logs")
public class ExperimentLog {

    // bigint identity: Postgres assigns 1, 2, 3, ... on INSERT. Long (object): null until saved.
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // A plain UUID column, not @ManyToOne Experiment: a run can write thousands of lines, we never
    // need the Experiment object from a log line, and the 2b ingestion code only has the id.
    // The database foreign key still guarantees the experiment exists.
    @Column(name = "experiment_id", nullable = false)
    private UUID experimentId;

    // Position of this line within its run; UNIQUE (experiment_id, seq) in the table.
    @Column(nullable = false)
    private long seq;

    // When the module wrote the line (worker clock), not when we stored it.
    @Column(nullable = false)
    private Instant ts;

    // Stored by NAME ('WARNING'), matching the table's CHECK constraint.
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 8)
    private LogLevel level;

    // Python logger name, e.g. "paged_attention.block_manager".
    @Column(nullable = false, length = 128)
    private String logger;

    // text column: no length limit.
    @Column(nullable = false)
    private String message;

    // Structured extras from the JSON log record (jsonb), e.g. {"free_blocks": 12}.
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> fields;

    // For Hibernate only.
    protected ExperimentLog() {
    }

    // public: the 2b ingestion service (package execution.ingest) creates these.
    public ExperimentLog(UUID experimentId, long seq, Instant ts, LogLevel level, String logger,
            String message, Map<String, Object> fields) {
        this.experimentId = experimentId;
        this.seq = seq;
        this.ts = ts;
        this.level = level;
        this.logger = logger;
        this.message = message;
        // null -> {} (the column is NOT NULL); LinkedHashMap copy, since Map.copyOf rejects null values.
        this.fields = fields == null ? new LinkedHashMap<>() : new LinkedHashMap<>(fields);
    }

    // ------------------------------------------------------------------ getters (read-only)

    public Long getId() {
        return id;
    }

    public UUID getExperimentId() {
        return experimentId;
    }

    public long getSeq() {
        return seq;
    }

    public Instant getTs() {
        return ts;
    }

    public LogLevel getLevel() {
        return level;
    }

    public String getLogger() {
        return logger;
    }

    public String getMessage() {
        return message;
    }

    public Map<String, Object> getFields() {
        return Collections.unmodifiableMap(fields); // read-only view
    }
}
