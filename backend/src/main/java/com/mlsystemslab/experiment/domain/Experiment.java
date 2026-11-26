/*
 * heart of the backend. It maps the experiments table, and it is the only place
 * allowed to change an experiment's status
 */
package com.mlsystemslab.experiment.domain;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import com.mlsystemslab.catalog.domain.Implementation;

/**
 * Aggregate root of the experiment module (table experiments). Status changes
 * ONLY through the
 * lifecycle methods below, which enforce ExperimentStatus rules and record an
 * audit transition.
 */
@Entity
@Table(name = "experiments")
public class Experiment {

    @Id
    private UUID id;

    @Column(nullable = false, length = 200)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "implementation_id", nullable = false)
    private Implementation implementation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workload_id")
    private Workload workload;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "workload_snapshot", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> workloadSnapshot;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> config;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "config_sha256", nullable = false, length = 64)
    private String configSha256;

    @Column(nullable = false)
    private long seed;

    @Column(name = "device_requested", nullable = false, length = 16)
    private String deviceRequested;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private ExperimentStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name = "failure_reason", length = 32)
    private FailureReason failureReason;

    @Column(name = "failure_message")
    private String failureMessage;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "rerun_of_id")
    private Experiment rerunOf;

    @Column(name = "git_commit", length = 40)
    private String gitCommit;

    @Column(name = "git_dirty")
    private Boolean gitDirty;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private Map<String, Object> environment;

    @Column(name = "dispatch_attempts", nullable = false)
    private int dispatchAttempts;

    @Column(name = "cancel_requested_at")
    private Instant cancelRequestedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "queued_at")
    private Instant queuedAt;

    @Column(name = "dispatched_at")
    private Instant dispatchedAt;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "last_heartbeat_at")
    private Instant lastHeartbeatAt;

    @Column(name = "last_event_seq", nullable = false)
    private long lastEventSeq;

    @Version
    @Column(nullable = false)
    private Long version; // object type: null = "not saved yet", so save() INSERTs

    @OneToMany(mappedBy = "experiment", cascade = CascadeType.PERSIST)
    @OrderBy("occurredAt ASC, id ASC")
    private List<ExperimentStatusTransition> transitions = new ArrayList<>();

    protected Experiment() {
        // for JPA
    }

    public Experiment(UUID id, String name, Implementation implementation, Workload workload,
            Map<String, Object> workloadSnapshot, Map<String, Object> config, String configSha256,
            long seed, String deviceRequested, Experiment rerunOf, boolean draft, Instant now) {
        this.id = id;
        this.name = name;
        this.implementation = implementation;
        this.workload = workload;
        this.workloadSnapshot = new LinkedHashMap<>(workloadSnapshot);
        this.config = new LinkedHashMap<>(config);
        this.configSha256 = configSha256;
        this.seed = seed;
        this.deviceRequested = deviceRequested;
        this.rerunOf = rerunOf;
        this.createdAt = now;
        ExperimentStatus initial = draft ? ExperimentStatus.CREATED : ExperimentStatus.QUEUED;
        enter(null, initial, draft ? "created as draft" : "submitted", now);
    }
    // ------------------------------------------------------------------ lifecycle

    /** CREATED -> QUEUED (POST /submit). */
    public void submit(Instant now) {
        transitionTo(ExperimentStatus.QUEUED, "submitted", now);
    }

    /**
     * POST /cancel. Never-dispatched experiments are cancelled immediately;
     * dispatched or running
     * ones only get cancel_requested_at, and become CANCELLED when the worker
     * confirms (M2b).
     * Calling it twice is harmless. Throws if the experiment already finished.
     */
    public void requestCancel(Instant now) {
        if (status == ExperimentStatus.CANCELLED) {
            return; // already done: cancelling twice is not an error
        }
        if (status.isTerminal()) {
            throw new IllegalStateTransitionException(id, status, ExperimentStatus.CANCELLED);
        }
        if (cancelRequestedAt == null) {
            cancelRequestedAt = now;
        }
        boolean neverDispatched = status == ExperimentStatus.CREATED
                || (status == ExperimentStatus.QUEUED && dispatchedAt == null);
        if (neverDispatched) {
            transitionTo(ExperimentStatus.CANCELLED, "cancelled before dispatch", now);
        }
    }

    /** QUEUED -> RUNNING when the worker reports run.started (M2b). */
    public void markStarted(Instant now) {
        transitionTo(ExperimentStatus.RUNNING, "worker started run", now);
        lastHeartbeatAt = now;
    }

    /** RUNNING -> COMPLETED when the worker reports run.completed (M2b). */
    public void markCompleted(Instant now) {
        transitionTo(ExperimentStatus.COMPLETED, "run completed", now);
    }

    /**
     * RUNNING/QUEUED -> CANCELLED once the worker confirms the child stopped (M2b).
     */
    public void markCancelled(Instant now) {
        transitionTo(ExperimentStatus.CANCELLED, "worker confirmed cancellation", now);
    }

    /**
     * QUEUED/RUNNING -> FAILED. The only way to reach FAILED, so a reason is always
     * present.
     */
    public void fail(FailureReason reason, String message, Instant now) {
        transitionTo(ExperimentStatus.FAILED, reason.name(), now);
        this.failureReason = reason;
        this.failureMessage = message;
    }

    private void transitionTo(ExperimentStatus target, String reason, Instant now) {
        if (!status.canTransitionTo(target)) {
            throw new IllegalStateTransitionException(id, status, target);
        }
        enter(status, target, reason, now);
    }

    private void enter(ExperimentStatus from, ExperimentStatus target, String reason, Instant now) {
        this.status = target;
        switch (target) {
            case QUEUED -> queuedAt = now;
            case RUNNING -> startedAt = now;
            case COMPLETED, FAILED, CANCELLED -> completedAt = now;
            case CREATED -> {
                /* no timestamp besides createdAt */ }
        }
        transitions.add(new ExperimentStatusTransition(this, from, target, reason, now));
    }

    // ------------------------------------------------------------------ getters

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public Implementation getImplementation() {
        return implementation;
    }

    public Workload getWorkload() {
        return workload;
    }

    public Map<String, Object> getWorkloadSnapshot() {
        return Collections.unmodifiableMap(workloadSnapshot);
    }

    public Map<String, Object> getConfig() {
        return Collections.unmodifiableMap(config);
    }

    public String getConfigSha256() {
        return configSha256;
    }

    public long getSeed() {
        return seed;
    }

    public String getDeviceRequested() {
        return deviceRequested;
    }

    public ExperimentStatus getStatus() {
        return status;
    }

    public FailureReason getFailureReason() {
        return failureReason;
    }

    public String getFailureMessage() {
        return failureMessage;
    }

    public Experiment getRerunOf() {
        return rerunOf;
    }

    public String getGitCommit() {
        return gitCommit;
    }

    public Boolean getGitDirty() {
        return gitDirty;
    }

    public Map<String, Object> getEnvironment() {
        return environment == null ? null : Collections.unmodifiableMap(environment);
    }

    public int getDispatchAttempts() {
        return dispatchAttempts;
    }

    public Instant getCancelRequestedAt() {
        return cancelRequestedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getQueuedAt() {
        return queuedAt;
    }

    public Instant getDispatchedAt() {
        return dispatchedAt;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public Instant getLastHeartbeatAt() {
        return lastHeartbeatAt;
    }

    public long getLastEventSeq() {
        return lastEventSeq;
    }

    public Long getVersion() {
        return version;
    }

    public List<ExperimentStatusTransition> getTransitions() {
        return Collections.unmodifiableList(transitions);
    }
}
