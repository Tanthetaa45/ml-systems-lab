/*
 * WHAT THIS FILE IS FOR
 * The JSON shape of GET /api/papers/{slug}: every public field of one paper (more than the summary
 * card, because the detail page shows everything).
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   PaperController.getPaper(slug) -> CatalogService.getPaper(slug) -> one of these -> JSON object.
 *
 * ON THE FRONTEND (Milestone 4)
 *   The paper detail page header: full title, author list, venue/year, summary paragraph,
 *   "Read paper" link (url) and "Our write-up" link (docPath).
 */
package com.mlsystemslab.catalog.web.dto;

import java.util.List;

/** GET /api/papers/{slug}. */
public record PaperDetailResponse(
        String slug,
        String shortName,
        String title,
        List<String> authors, // Becomes a JSON array
        String venue,
        int year,
        String url,       // may be null -> JSON null (column is optional)
        String summary,
        String docPath) { // may be null -> JSON null

}
