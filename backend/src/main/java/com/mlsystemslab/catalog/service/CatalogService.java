/*
 * WHAT THIS FILE IS FOR
 * The service layer of the catalog module. It is the only code that controllers call to read papers
 * and modules. For every request it:
 *   1. opens a read-only database transaction,
 *   2. asks the repositories for entities (Paper, Implementation),
 *   3. applies the catalog's rules ("unknown slug -> 404", "only active modules are listed"),
 *   4. converts entities into DTOs (records) BEFORE the transaction ends.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Browser -> PaperController -> CatalogService (this file) -> PaperRepository / ImplementationRepository -> Postgres
 *   Errors thrown here (ResourceNotFoundException) travel up to GlobalExceptionHandler -> HTTP 404 JSON.
 *
 * ON THE FRONTEND (Milestone 4)
 *   listPapers()  -> the Papers page: a grid of paper cards with a "N modules" badge
 *   getPaper()    -> the paper detail page header: title, authors, venue/year, summary, links
 *   listModules() -> the "Modules" section of the paper page, each with a "Run experiment" button
 */
package com.mlsystemslab.catalog.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mlsystemslab.catalog.domain.Implementation;
import com.mlsystemslab.catalog.domain.Paper;
import com.mlsystemslab.catalog.repository.ImplementationRepository;
import com.mlsystemslab.catalog.repository.PaperRepository;
import com.mlsystemslab.catalog.web.dto.ImplementationResponse;
import com.mlsystemslab.catalog.web.dto.PaperDetailResponse;
import com.mlsystemslab.catalog.web.dto.PaperSummaryResponse;
import com.mlsystemslab.shared.web.ResourceNotFoundException;

/** Read side of the catalog: papers and their runnable modules, returned as DTOs. */
// @Service: Spring creates ONE instance of this class at startup (a "bean") and injects it wherever
//           it is needed (here: into PaperController).
// @Transactional(readOnly = true) on the class: EVERY public method below runs inside one database
//           transaction. It keeps the Hibernate session open while we build DTOs (so LAZY fields can
//           load), and "readOnly" tells Hibernate/Postgres nothing will be written (faster, safer).
//           When the method returns, the transaction ends; with open-in-view=false the session closes,
//           which is why entities must already be converted to DTOs by then.
@Service
@Transactional(readOnly = true)
public class CatalogService {

    // The two repositories this service reads from. "final" = assigned once, never replaced.
    private final PaperRepository paperRepository;
    private final ImplementationRepository implementationRepository;

    // Constructor injection: Spring sees this constructor needs two repositories and passes in the
    // implementations it generated from your Step 5 interfaces. (Project rule: no field injection.)
    public CatalogService(PaperRepository paperRepository,
            ImplementationRepository implementationRepository) {
        this.paperRepository = paperRepository;
        this.implementationRepository = implementationRepository;
    }

    /**
     * GET /api/papers: every paper, newest first, each with the number of active modules.
     * Example element: {"slug":"flexgen","shortName":"FlexGen",...,"year":2023,"moduleCount":0}
     */
    public List<PaperSummaryResponse> listPapers() {
        // 1 query: SELECT ... FROM papers ORDER BY year DESC, short_name ASC
        return paperRepository.findAllByOrderByYearDescShortNameAsc().stream()
                // For each Paper entity, build one summary card (a lambda: "given paper, return card").
                .map(paper -> new PaperSummaryResponse(
                        paper.getSlug(),
                        paper.getShortName(),
                        paper.getTitle(),
                        paper.getVenue(),
                        paper.getYear(),
                        // +1 small query per paper: SELECT count(*) ... WHERE paper_id = ? AND active.
                        // Fine for 5 papers; with hundreds you'd replace it with one GROUP BY query.
                        implementationRepository.countByPaperAndActiveTrue(paper)))
                .toList(); // collect the cards into an unmodifiable List -> JSON array
    }

    /**
     * GET /api/papers/{slug}: full details of one paper.
     * Unknown slug -> ResourceNotFoundException -> 404 Problem Details (via GlobalExceptionHandler).
     */
    public PaperDetailResponse getPaper(String slug) {
        Paper paper = findPaper(slug); // returns the paper or throws (see helper below)
        // Copy every public field from the entity into the DTO. getAuthors() already returns a copy,
        // so nothing the caller does to the DTO can change the entity.
        return new PaperDetailResponse(
                paper.getSlug(),
                paper.getShortName(),
                paper.getTitle(),
                paper.getAuthors(),
                paper.getVenue(),
                paper.getYear(),
                paper.getUrl(),      // may be null -> JSON null
                paper.getSummary(),
                paper.getDocPath()); // may be null -> JSON null
    }

    /**
     * GET /api/papers/{slug}/modules: the paper's ACTIVE modules, sorted by key then version.
     * We look the paper up first so an unknown slug gives 404 ("no such paper") instead of an
     * empty list (which would mean "a real paper with no modules yet").
     * Until the worker syncs modules (Milestone 2b) this returns [] for every paper.
     */
    public List<ImplementationResponse> listModules(String slug) {
        Paper paper = findPaper(slug);
        return implementationRepository.findByPaperAndActiveTrueOrderByModuleKeyAscVersionAsc(paper)
                .stream()
                .map(CatalogService::toResponse) // method reference = impl -> toResponse(impl)
                .toList();
    }

    // ------------------------------------------------------------------ private helpers

    /** Find a paper by slug, or throw "Paper '<slug>' not found" (-> HTTP 404). Used by 2 methods. */
    private Paper findPaper(String slug) {
        // findBySlug returns Optional<Paper>: either the paper, or empty.
        // orElseThrow unwraps it, or throws the exception built by the lambda when it is empty.
        return paperRepository.findBySlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Paper", slug));
    }

    /**
     * Entity -> DTO for one module. "static" because it uses no fields of this service (pure
     * conversion); "private" because nothing outside this class needs it.
     * Internal fields (active, syncedAt) are deliberately NOT exposed in the API.
     */
    private static ImplementationResponse toResponse(Implementation implementation) {
        return new ImplementationResponse(
                implementation.getId(),               // frontend sends this back as implementationId
                implementation.getModuleKey(),
                implementation.getVersion(),
                implementation.getName(),
                implementation.getDescription(),
                implementation.getSupportedDevices(), // e.g. ["cpu","mps"] -> device chips in the UI
                implementation.getConfigSchema());    // JSON Schema -> drives the "New experiment" form
    }
}
