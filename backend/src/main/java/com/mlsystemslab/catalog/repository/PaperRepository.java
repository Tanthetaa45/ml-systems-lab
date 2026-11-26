package com.mlsystemslab.catalog.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mlsystemslab.catalog.domain.Paper;

public interface PaperRepository extends JpaRepository<Paper, UUID> {
    Optional<Paper> findBySlug(String slug);

    // "find all, ordered by year descending, then short name ascending"
    List<Paper> findAllByOrderByYearDescShortNameAsc();
}