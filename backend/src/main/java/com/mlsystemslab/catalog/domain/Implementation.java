package com.mlsystemslab.catalog.domain;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "implementations")
public class Implementation {
    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY) // Dont load the paper until someone else calls
    @JoinColumn(name = "paper_id")
    private Paper paper;

    @Column(name = "module_key", nullable = false, length = 128)
    private String moduleKey;

    @Column(nullable = false, length = 32)
    private String version;

    @Column(nullable = false)
    private String name;

    private String description;
    /*
     * When the scheduler dispatches a run (Milestone 2b), it sends moduleKey
     * and version to the worker's POST /v1/runs.
     * That's how the worker knows which Python class to run.
     * name and description are shown in the UI
     */

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "config_schema", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> configSchema;
    /*
     * SqlTypes.JSON tells Hibernate to convert this Map to JSON text on write and
     * parse it back on read. (Spring Boot's Jackson library does the conversion.)
     * Map<String, Object> because a JSON Schema has arbitrary nesting: values can
     * be strings, numbers, lists or other maps.
     */
    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "supported_devices", nullable = false, columnDefinition = "text[]")
    private List<String> supportedDevices;

    @Column(nullable = false)
    private boolean active;

    

    @Column(name = "synced_at", nullable = false)
    private Instant syncedAt;

    protected Implementation(){
        //for JPA
    }

    public Implementation(UUID id, Paper paper, String moduleKey, String version, String name, String description,
            Map<String, Object> configSchema, List<String> supportedDevices, Instant syncedAt) {
        this.id = id;
        this.paper = paper;
        this.moduleKey = moduleKey;
        this.version = version;
        this.name = name;
        this.description = description;
        // Copies, so later changes to the caller's map/list cannot leak into the entity.
        // LinkedHashMap (not Map.copyOf): JSON Schemas may contain null values, e.g. "default": null.
        this.configSchema = new LinkedHashMap<>(configSchema);
        this.supportedDevices = List.copyOf(supportedDevices);
        this.active = true; // a module the worker just advertised is active by definition
        this.syncedAt = syncedAt;
    }

    public UUID getId() {
        return id;
    }

    public Paper getPaper() {
        return paper;
    }

    public String getModuleKey() {
        return moduleKey;
    }

    public String getVersion() {
        return version;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public Map<String, Object> getConfigSchema() {
        return Collections.unmodifiableMap(configSchema);
    }

    public List<String> getSupportedDevices() {
        return List.copyOf(supportedDevices);
    }

    public boolean isActive() {
        return active;
    }

    public Instant getSyncedAt() {
        return syncedAt;
    }
}
