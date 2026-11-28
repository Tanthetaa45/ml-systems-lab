/*
 * WHAT THIS FILE IS FOR
 * The web layer of the catalog module: it maps HTTP URLs to CatalogService calls and does nothing
 * else (no business rules, no database access). Keeping it this thin means the same service can be
 * reused from tests, schedulers, etc. without HTTP.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   GET /api/papers/zero
 *     -> Tomcat (port 8080) -> PaperController.getPaper("zero")       <- this file
 *     -> CatalogService.getPaper("zero")       (transaction opens)
 *     -> PaperRepository.findBySlug("zero")    (SELECT ... WHERE slug = 'zero')
 *     -> Paper entity -> PaperDetailResponse   (transaction closes)
 *     -> Jackson turns the record into JSON -> 200 OK
 *   If the service throws, the return statement is never reached; GlobalExceptionHandler answers
 *   instead (404 for an unknown slug).
 *
 * ON THE FRONTEND
 *   The browser calls these URLs through the Vite dev proxy (/api -> localhost:8080), so they appear
 *   to come from the same origin as the app. In Milestone 4, services/api/papers.ts will call them for
 *   the Papers page, the paper detail page and its Modules section.
 *
 * ENDPOINTS (contract: docs/api/rest-api.md, section "Papers")
 *   GET /api/papers                  -> 200 [PaperSummaryResponse, ...]
 *   GET /api/papers/{slug}           -> 200 PaperDetailResponse     | 404 Problem Details
 *   GET /api/papers/{slug}/modules   -> 200 [ImplementationResponse] | 404 Problem Details
 */
package com.mlsystemslab.catalog.web;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mlsystemslab.catalog.service.CatalogService;
import com.mlsystemslab.catalog.web.dto.ImplementationResponse;
import com.mlsystemslab.catalog.web.dto.PaperDetailResponse;
import com.mlsystemslab.catalog.web.dto.PaperSummaryResponse;
// Note: no entity or repository imports. The web layer only knows the service and the DTOs.

/** HTTP adapter for the catalog: /api/papers/** (docs/api/rest-api.md "Papers"). */
// @RestController: this class handles HTTP requests, and whatever a method returns IS the response
//                  body (records/lists are converted to JSON automatically by Jackson).
// @RequestMapping("/api/papers"): URL prefix shared by every method in this class.
@RestController
@RequestMapping("/api/papers")
public class PaperController {

    private final CatalogService catalogService;

    // Constructor injection: Spring passes in the single CatalogService bean.
    public PaperController(CatalogService catalogService) {
        this.catalogService = catalogService;
    }

    /** GET /api/papers -> JSON array of paper cards, newest first. Status 200. */
    @GetMapping // no path = the prefix itself
    public List<PaperSummaryResponse> listPapers() {
        return catalogService.listPapers();
    }

    /**
     * GET /api/papers/{slug} -> one paper's details.
     * "{slug}" matches one URL segment; @PathVariable copies it into the parameter
     * (e.g. /api/papers/zero -> slug = "zero").
     */
    @GetMapping("/{slug}")
    public PaperDetailResponse getPaper(@PathVariable String slug) {
        return catalogService.getPaper(slug);
    }

    /** GET /api/papers/{slug}/modules -> the paper's active runnable modules (empty until M2b sync). */
    @GetMapping("/{slug}/modules")
    public List<ImplementationResponse> listModules(@PathVariable String slug) {
        return catalogService.listModules(slug);
    }
}
