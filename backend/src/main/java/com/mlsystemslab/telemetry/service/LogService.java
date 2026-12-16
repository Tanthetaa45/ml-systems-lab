/*
 * WHAT THIS FILE IS FOR
 * Reads an experiment's log lines for tailing: "the next N lines after seq X, at level L or more
 * severe". (Milestone 2b will add the write side used by event ingestion.)
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   TelemetryController GET /logs -> tail() -> ExperimentLogRepository -> Postgres
 *   -> LogPageResponse {items, nextAfterSeq}. Bad limit -> 400; unknown experiment -> 404.
 *
 * ON THE FRONTEND
 *   Milestone 4: the live log panel; it polls with ?afterSeq=<nextAfterSeq> to get only new lines,
 *   and a level dropdown sends ?level=WARNING.
 */
package com.mlsystemslab.telemetry.service;

import java.util.EnumSet;
import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mlsystemslab.experiment.repository.ExperimentRepository;
import com.mlsystemslab.shared.web.InvalidRequestException;
import com.mlsystemslab.shared.web.ResourceNotFoundException;
import com.mlsystemslab.telemetry.domain.ExperimentLog;
import com.mlsystemslab.telemetry.domain.LogLevel;
import com.mlsystemslab.telemetry.repository.ExperimentLogRepository;
import com.mlsystemslab.telemetry.web.dto.LogEntryResponse;
import com.mlsystemslab.telemetry.web.dto.LogPageResponse;

@Service
@Transactional(readOnly = true)
public class LogService {

    // Upper bound per request: ?limit=1000000 would otherwise load a huge batch at once.
    public static final int MAX_LIMIT = 1000;

    private final ExperimentLogRepository logRepository;
    private final ExperimentRepository experimentRepository;

    public LogService(ExperimentLogRepository logRepository, ExperimentRepository experimentRepository) {
        this.logRepository = logRepository;
        this.experimentRepository = experimentRepository;
    }

    public LogPageResponse tail(UUID experimentId, Long afterSeq, int limit, LogLevel minLevel) {
        // 400 in the usual "errors": [{field, message}] shape.
        if (limit < 1 || limit > MAX_LIMIT) {
            throw new InvalidRequestException("limit", "must be between 1 and " + MAX_LIMIT);
        }
        if (!experimentRepository.existsById(experimentId)) {
            throw new ResourceNotFoundException("Experiment", experimentId);
        }

        // No afterSeq -> -1 -> "from the very first line".
        long cursor = afterSeq != null ? afterSeq : -1;
        // "level" means "this level AND more severe": range(WARNING, ERROR) = {WARNING, ERROR}.
        // Relies on LogLevel being declared from least to most severe.
        EnumSet<LogLevel> levels = EnumSet.range(minLevel != null ? minLevel : LogLevel.DEBUG, LogLevel.ERROR);

        List<LogEntryResponse> items = logRepository
                .findByExperimentIdAndSeqGreaterThanAndLevelInOrderBySeqAsc(experimentId, cursor, levels, Limit.of(limit))
                .stream()
                .map(LogService::toResponse)
                .toList();

        // Next cursor: the last line we returned; if nothing new, keep the same cursor so the client
        // can poll again with it and miss nothing.
        long nextAfterSeq = items.isEmpty() ? cursor : items.getLast().seq();
        return new LogPageResponse(items, nextAfterSeq);
    }

    private static LogEntryResponse toResponse(ExperimentLog log) {
        return new LogEntryResponse(log.getSeq(), log.getTs(), log.getLevel(), log.getLogger(),
                log.getMessage(), log.getFields());
    }
}
