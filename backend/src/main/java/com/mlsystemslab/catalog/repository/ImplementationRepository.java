package com.mlsystemslab.catalog.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mlsystemslab.catalog.domain.Implementation;
import com.mlsystemslab.catalog.domain.Paper;

public interface ImplementationRepository extends JpaRepository<Implementation, UUID> {

    List<Implementation> findByPaperAndActiveTrueOrderByModuleKeyAscVersionAsc(Paper paper);

    long countByPaperAndActiveTrue(Paper paper);

    Optional<Implementation> findByModuleKeyAndVersion(String moduleKey, String version);
}