//When a service calls paperRepository.findBySlug("zero"), Hibernate runs the SQL and fills in a Paper object.
/* Because of ```ddl-auto:validate```, Hibernate checks at startup that every
mapped field matches a real column of a compatible type */
package com.mlsystemslab.catalog.domain;

import java.time.Instant;
import java.util.*;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "papers")
public class Paper {
    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 64)
    private String slug;

    @Column(nullable = false)
    private String title;

    @Column(name = "short_name", nullable = false, length = 64)
    private String shortName;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(nullable = false, columnDefinition = "text[]")
    private List<String> authors;
    
    @Column(nullable = false, length = 64)
    private String venue;

    @Column(nullable = false)
    private short year;

    private String url;

    @Column(nullable = false)
    private String summary;

    @Column(name = "doc_path")
    private String docPath;

    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false, insertable = false, updatable = false)
    private Instant updatedAt;

    protected Paper() {
        // for JPA: Hibernate creates the object empty, then fills fields from the row
    }

    public UUID getId() {
        return id;
    }

    public String getSlug() {
        return slug;
    }

    public String getTitle() {
        return title;
    }

    public String getShortName() {
        return shortName;
    }

    public List<String> getAuthors() {
        return List.copyOf(authors); // unmodifiable copy: callers cannot edit the entity
    }

    public String getVenue() {
        return venue;
    }

    public int getYear() {
        return year;
    }

    public String getUrl() {
        return url;
    }

    public String getSummary() {
        return summary;
    }

    public String getDocPath() {
        return docPath;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
