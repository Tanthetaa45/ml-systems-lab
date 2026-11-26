/*
 * Maps the workload , describes what input an experiment runs on: how many
 * requests, how many often they
 * arrive and how long they are
 */
package com.mlsystemslab.experiment.domain;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** A reusable, named workload template (table workloads). */
@Entity
@Table(name = "workloads")
public class Workload {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 128)
    private String name;

    @Column(name = "generator_key", nullable = false, length = 128) // names a Python function in the worker
    private String generatorKey;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> parameters;
    // parameters holds that function's arguments as JSON

    private String description;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    /*
     * when an experiment is created from a template, the service copies
     * generatorKey and parameters into the experiment's workload_snapshot. When the
     * run is dispatched (Milestone 2b), that snapshot goes to the worker, and the
     * worker calls the generator with these parameters, seeded by the experiment's
     * seed.
     */

    protected Workload() {
        // for JPA
    }

    public Workload(UUID id, String name, String generatorKey, Map<String, Object> parameters,
            String description,
            Instant createdAt) {
        this.id = id;
        this.name = name;
        this.generatorKey = generatorKey;
        this.parameters = new LinkedHashMap<>(parameters); // copy: caller's later edits can't leak in
        this.description = description;
        this.createdAt = createdAt;
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getGeneratorKey() {
        return generatorKey;
    }

    public Map<String, Object> getParameters() {
        return Collections.unmodifiableMap(parameters);
    }

    public String getDescription() {
        return description;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

}