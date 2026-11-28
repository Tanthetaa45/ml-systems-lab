//When a service calls paperRepository.findBySlug("zero"), Hibernate runs the SQL and fills in a Paper object.
/* Because of ```ddl-auto:validate```, Hibernate checks at startup that every
mapped field matches a real column of a compatible type */
/*
 * WHAT THIS FILE IS FOR
 * A JPA entity: one Paper object = one row of the `papers` table (created by V1, filled by V2).
 * Papers are curated content, so Java only READS them: there are getters but no setters, and no
 * public constructor.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   GET /api/papers/zero -> PaperController -> CatalogService -> PaperRepository.findBySlug("zero")
 *   -> Hibernate: SELECT ... FROM papers WHERE slug = 'zero' -> builds this object
 *   -> CatalogService copies the getters into a PaperDetailResponse DTO -> JSON.
 *   Entities never leave the service layer; only DTOs reach the controller.
 *
 * ON THE FRONTEND (Milestone 4)
 *   The Papers page cards (shortName, title, venue, year) and the paper detail page
 *   (authors list, summary, "Read paper" link = url, "Our write-up" link = docPath).
 */
package com.mlsystemslab.catalog.domain;

import java.time.Instant;
import java.util.*;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** A research paper (table papers). Seeded by V2__seed_papers.sql; read-only from Java. */
// @Entity: Hibernate maps this class to a table.  @Table(name = "papers"): which table
// (without it Hibernate would look for a table called "paper").
@Entity
@Table(name = "papers")
public class Paper {
    // Primary key. No generator annotation: papers are inserted only by V2 SQL, where Postgres
    // generates the UUID (DEFAULT gen_random_uuid()); Java never creates papers.
    @Id
    private UUID id;

    // URL-friendly unique name, e.g. "paged-attention". unique = the UNIQUE index used by findBySlug.
    @Column(nullable = false, unique = true, length = 64)
    private String slug;

    @Column(nullable = false)
    private String title;

    // name = "short_name": needed because the Java field name differs from the column name.
    @Column(name = "short_name", nullable = false, length = 64)
    private String shortName;

    // Postgres text[] array <-> Java List<String>. Plain JPA has no arrays, so:
    // @JdbcTypeCode(SqlTypes.ARRAY) tells Hibernate to read/write it as a SQL array, and
    // columnDefinition tells the startup validator exactly which column type to expect.
    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(nullable = false, columnDefinition = "text[]")
    private List<String> authors;

    @Column(nullable = false, length = 64)
    private String venue;

    // short = SQL smallint (2 bytes). Using int here would fail schema validation.
    @Column(nullable = false)
    private short year;

    // No @Column needed: the field name already matches the column, and it is nullable.
    private String url;

    @Column(nullable = false)
    private String summary;

    @Column(name = "doc_path")
    private String docPath;

    // insertable/updatable = false: Hibernate only reads these; the database fills them (DEFAULT now()).
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false, insertable = false, updatable = false)
    private Instant updatedAt;

    // JPA requires a no-argument constructor. "protected": Hibernate can use it, our code cannot
    // accidentally create an empty, invalid Paper.
    protected Paper() {
        // for JPA: Hibernate creates the object empty, then fills fields from the row
    }

    // ------------------------------------------------------------------ getters (read-only)
    // Used by CatalogService to build DTOs. No setters: nothing in the app should edit a paper.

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

    // Returns int (easier for callers); the short field widens to int automatically.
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
