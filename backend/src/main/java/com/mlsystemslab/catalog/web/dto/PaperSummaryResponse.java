/*
 * DTO stands for Data transfer Object and is the exact shape of JSON the API
 * sends
 * Helps rename a database column without changing the API and the frontend
 * doesnt break
 */
/*
 * WHAT THIS FILE IS FOR
 * The JSON shape of ONE element of GET /api/papers. A Java record: list the fields once and Java
 * generates the constructor, accessors, equals and toString; it is immutable. Jackson turns each
 * component into a JSON key with the same name:
 *   {"slug":"flexgen","shortName":"FlexGen","title":"...","venue":"ICML","year":2023,"moduleCount":0}
 * Why a DTO instead of the Paper entity: we choose exactly what is public, the API stays stable if
 * columns change, and there is no lazy-loading crash after the transaction closes.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   CatalogService.listPapers() builds one per paper -> PaperController returns the list -> JSON array.
 *
 * ON THE FRONTEND (Milestone 4)
 *   One card on the Papers page: short name, venue + year, title, "N modules" badge, link to /papers/<slug>.
 */
package com.mlsystemslab.catalog.web.dto;

/** One card in GET /api/papers. */
public record PaperSummaryResponse(
        String slug,          // used for the card's link: /papers/<slug>
        String shortName,
        String title, // Each component becomes a JSON field
        String venue,
        int year,
        long moduleCount) {   // not a column: computed by the service (count of active modules)

}
