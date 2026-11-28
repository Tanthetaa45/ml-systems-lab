/*
 * WHAT THIS FILE IS FOR
 * Database access for papers. It is only an INTERFACE: at startup Spring Data generates the
 * implementation, including the SQL, from the method names below.
 * Extending JpaRepository<Paper, UUID> also gives findById, findAll, save, count, delete for free.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   PaperController -> CatalogService -> PaperRepository (this file) -> Postgres `papers` table.
 *   Only services call repositories; controllers never do.
 *
 * ON THE FRONTEND (Milestone 4)
 *   findAllByOrderBy...  -> the Papers page grid (newest first)
 *   findBySlug           -> the paper detail page /papers/<slug>
 */
package com.mlsystemslab.catalog.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mlsystemslab.catalog.domain.Paper;

// <Paper, UUID> = "a repository of Paper entities whose @Id is a UUID".
public interface PaperRepository extends JpaRepository<Paper, UUID> {
    // Generated SQL: SELECT ... FROM papers WHERE slug = ?   (uses the UNIQUE index on slug)
    // Optional: empty when no paper matches -> the service turns that into a 404.
    Optional<Paper> findBySlug(String slug);

    // "find all, ordered by year descending, then short name ascending"
    // Generated SQL: SELECT ... FROM papers ORDER BY year DESC, short_name ASC
    // ("By" followed by nothing = no WHERE filter). Result: FlexGen, PagedAttention, Orca, ZeRO, TVM.
    List<Paper> findAllByOrderByYearDescShortNameAsc();
}
