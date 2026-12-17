/*
 * WHAT THIS FILE IS FOR
 * Our own small, stable JSON envelope for one page of results (docs/api/rest-api.md "Pagination"):
 *   {"items": [...], "page": 0, "size": 20, "totalItems": 137, "totalPages": 7}
 * Spring's own Page JSON is verbose and may change between versions, so we don't expose it.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Repository findAll(spec, pageable) -> Page<Experiment> (entities)
 *   -> PageResponse.from(page, entity -> dto) -> JSON. Entities never leave the service.
 *
 * ON THE FRONTEND
 *   Milestone 4: the experiments table, its "Page 1 of 7 · 137 experiments" footer and prev/next buttons.
 */
package com.mlsystemslab.shared.web;

import java.util.List;
import java.util.function.Function;

import org.springframework.data.domain.Page;

// Generic <T>: the same envelope can hold experiment rows now and other lists (artifacts, ...) later.
// totalItems is long because a count can in theory exceed int.
public record PageResponse<T>(List<T> items, int page, int size, long totalItems, int totalPages) {

    // E = entity type (Experiment), T = DTO type (ExperimentSummaryResponse).
    // mapper converts one row; the page numbers are copied straight from Spring's Page.
    public static <E, T> PageResponse<T> from(Page<E> page, Function<E, T> mapper) {
        return new PageResponse<>(
                page.getContent().stream().map(mapper).toList(),
                page.getNumber(),        // 0-based page index
                page.getSize(),          // requested page size
                page.getTotalElements(), // rows matching the filters, across all pages
                page.getTotalPages());
    }
}
