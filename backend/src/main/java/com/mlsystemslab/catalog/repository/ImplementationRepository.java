/*
 * WHAT THIS FILE IS FOR
 * Database access for runnable module versions (`implementations` table). Interface only: Spring
 * Data generates the SQL from the method names.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   CatalogService            -> list a paper's modules, count them for the paper cards
 *   ExperimentService (next)  -> load the implementation an experiment will run
 *   ImplementationSyncService (Milestone 2b) -> findByModuleKeyAndVersion: "do we already know this
 *                                version the worker advertises?" before inserting a new row
 *
 * ON THE FRONTEND (Milestone 4)
 *   The "N modules" badge on each paper card, the Modules list on the paper page, and the module
 *   picker in the New experiment form.
 */
package com.mlsystemslab.catalog.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mlsystemslab.catalog.domain.Implementation;
import com.mlsystemslab.catalog.domain.Paper;

public interface ImplementationRepository extends JpaRepository<Implementation, UUID> {

    // SELECT ... WHERE paper_id = ? AND active = true ORDER BY module_key ASC, version ASC
    // "ActiveTrue" is a keyword meaning "this boolean is true" (no parameter needed).
    List<Implementation> findByPaperAndActiveTrueOrderByModuleKeyAscVersionAsc(Paper paper);

    // SELECT count(*) ... WHERE paper_id = ? AND active = true   (counts without loading rows)
    long countByPaperAndActiveTrue(Paper paper);

    // SELECT ... WHERE module_key = ? AND version = ?  (uses the UNIQUE (module_key, version) index)
    Optional<Implementation> findByModuleKeyAndVersion(String moduleKey, String version);

    // WHERE active = true: ImplementationSyncService retires the ones the worker stopped advertising.
    List<Implementation> findByActiveTrue();
}
