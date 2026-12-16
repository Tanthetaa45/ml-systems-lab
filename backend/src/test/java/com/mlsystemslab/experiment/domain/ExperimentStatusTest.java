/*
 * WHAT THIS FILE IS FOR
 * Proves the experiment state machine is exactly the one in docs/database-schema.md:
 *   - the full 6 x 6 transition matrix (every allowed move allowed, every other move rejected);
 *   - that the Experiment entity's lifecycle methods actually obey it, stamp the right timestamps
 *     and write one history row per move;
 *   - the special cancel rules (immediate vs. requested, idempotent, 409 once finished).
 * Pure unit test: no Spring, no database, runs in milliseconds.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ./gradlew build / make backend-test -> JUnit runs it. If anyone edits ExperimentStatus or the
 *   lifecycle methods in Experiment so they drift from the design, this fails before it ships.
 *
 * ON THE FRONTEND
 *   Nothing visible. It protects what the UI relies on: which buttons (Submit / Cancel / Rerun) make
 *   sense for each status, and that a finished run can never silently change state.
 */
package com.mlsystemslab.experiment.domain;

// Static imports let the test say CREATED instead of ExperimentStatus.CREATED.
import static com.mlsystemslab.experiment.domain.ExperimentStatus.CANCELLED;
import static com.mlsystemslab.experiment.domain.ExperimentStatus.COMPLETED;
import static com.mlsystemslab.experiment.domain.ExperimentStatus.CREATED;
import static com.mlsystemslab.experiment.domain.ExperimentStatus.FAILED;
import static com.mlsystemslab.experiment.domain.ExperimentStatus.QUEUED;
import static com.mlsystemslab.experiment.domain.ExperimentStatus.RUNNING;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.MethodSource;

class ExperimentStatusTest {

    // The design, typed out by hand ON PURPOSE. If the expected answer came from allowedTargets(),
    // the test would compare the code with itself and could never fail. Two independent copies must agree.
    private static final Map<ExperimentStatus, Set<ExperimentStatus>> ALLOWED = Map.of(
            CREATED, EnumSet.of(QUEUED, CANCELLED),
            QUEUED, EnumSet.of(RUNNING, CANCELLED, FAILED),
            RUNNING, EnumSet.of(COMPLETED, FAILED, CANCELLED),
            COMPLETED, EnumSet.noneOf(ExperimentStatus.class),
            FAILED, EnumSet.noneOf(ExperimentStatus.class),
            CANCELLED, EnumSet.noneOf(ExperimentStatus.class));

    // Fixed instants so timestamp assertions never depend on the real clock.
    private static final Instant T0 = Instant.parse("2026-01-01T00:00:00Z");
    private static final Instant T1 = T0.plusSeconds(1);
    private static final Instant T2 = T0.plusSeconds(2);
    private static final Instant T3 = T0.plusSeconds(3);

    // ---------------------------------------------------------------- the rule table itself

    // Every (from, to) pair: 6 x 6 = 36 test cases for the matrix below.
    static Stream<Arguments> allPairs() {
        List<Arguments> pairs = new ArrayList<>();
        for (ExperimentStatus from : ExperimentStatus.values()) {
            for (ExperimentStatus to : ExperimentStatus.values()) {
                pairs.add(Arguments.of(from, to));
            }
        }
        return pairs.stream();
    }

    // Runs once per pair; each run is reported as e.g. "COMPLETED -> QUEUED". Checks both directions:
    // allowed moves must be allowed AND forbidden moves must be forbidden.
    @ParameterizedTest(name = "{0} -> {1}")
    @MethodSource("allPairs")
    void transitionMatrix(ExperimentStatus from, ExperimentStatus to) {
        assertThat(from.canTransitionTo(to)).isEqualTo(ALLOWED.get(from).contains(to));
    }

    // Runs once per status: terminal <=> no way out.
    @ParameterizedTest
    @EnumSource(ExperimentStatus.class)
    void terminalStatesAreExactlyTheOnesWithNoWayOut(ExperimentStatus status) {
        assertThat(status.isTerminal()).isEqualTo(ALLOWED.get(status).isEmpty());
    }

    // ---------------------------------------------------------------- the entity uses the table

    // draft=true -> CREATED (not queued yet); draft=false -> QUEUED straight away. Either way the
    // first history row goes from null (nothing) to the starting status.
    @Test
    void draftStartsCreatedAndRunStartsQueued() {
        Experiment draft = newExperiment(true);
        assertThat(draft.getStatus()).isEqualTo(CREATED);
        assertThat(draft.getQueuedAt()).isNull();
        assertTransitions(draft, null, CREATED);

        Experiment run = newExperiment(false);
        assertThat(run.getStatus()).isEqualTo(QUEUED);
        assertThat(run.getQueuedAt()).isEqualTo(T0);
        assertTransitions(run, null, QUEUED);
    }

    // The full happy path: each step stamps its own timestamp; starting also counts as the first heartbeat.
    @Test
    void happyPathStampsEveryTimestampAndRecordsTheHistory() {
        Experiment e = newExperiment(true);
        e.submit(T1);
        e.markStarted(T2);
        e.markCompleted(T3);

        assertThat(e.getStatus()).isEqualTo(COMPLETED);
        assertThat(e.getCreatedAt()).isEqualTo(T0);
        assertThat(e.getQueuedAt()).isEqualTo(T1);
        assertThat(e.getStartedAt()).isEqualTo(T2);
        assertThat(e.getLastHeartbeatAt()).isEqualTo(T2);
        assertThat(e.getCompletedAt()).isEqualTo(T3);
        assertTransitions(e, null, CREATED, QUEUED, RUNNING, COMPLETED);
    }

    // fail() keeps the reason + message (shown in the UI's failure box) and copies the reason
    // onto the history row.
    @Test
    void failRecordsReasonAndMessage() {
        Experiment e = newExperiment(false);
        e.markStarted(T1);
        e.fail(FailureReason.MODULE_ERROR, "ZeroDivisionError", T2);

        assertThat(e.getStatus()).isEqualTo(FAILED);
        assertThat(e.getFailureReason()).isEqualTo(FailureReason.MODULE_ERROR);
        assertThat(e.getFailureMessage()).isEqualTo("ZeroDivisionError");
        assertThat(e.getCompletedAt()).isEqualTo(T2);
        assertThat(e.getTransitions().getLast().getReason()).isEqualTo("MODULE_ERROR");
    }

    // An illegal move throws (-> 409 via GlobalExceptionHandler, whose body uses getFrom/getTo)
    // and leaves the entity exactly as it was: same status, no extra history row.
    @Test
    void illegalTransitionThrowsAndChangesNothing() {
        Experiment e = newExperiment(false);

        assertThatThrownBy(() -> e.submit(T1))
                .isInstanceOf(IllegalStateTransitionException.class)
                .satisfies(ex -> {
                    IllegalStateTransitionException ise = (IllegalStateTransitionException) ex;
                    assertThat(ise.getFrom()).isEqualTo(QUEUED);
                    assertThat(ise.getTo()).isEqualTo(QUEUED);
                });
        assertThat(e.getStatus()).isEqualTo(QUEUED);
        assertThat(e.getTransitions()).hasSize(1);
    }

    // A draft was never dispatched, so the worker can't start or fail it.
    @Test
    void draftCannotFailOrStartWithoutBeingSubmitted() {
        Experiment e = newExperiment(true);
        assertThatThrownBy(() -> e.fail(FailureReason.MODULE_ERROR, "x", T1))
                .isInstanceOf(IllegalStateTransitionException.class);
        assertThatThrownBy(() -> e.markStarted(T1))
                .isInstanceOf(IllegalStateTransitionException.class);
        assertThat(e.getStatus()).isEqualTo(CREATED);
    }

    // ---------------------------------------------------------------- cancel rules

    // CREATED / QUEUED: nothing is running yet, so cancel takes effect immediately.
    @Test
    void cancellingANeverDispatchedExperimentIsImmediate() {
        Experiment draft = newExperiment(true);
        draft.requestCancel(T1);
        assertThat(draft.getStatus()).isEqualTo(CANCELLED);
        assertThat(draft.getCancelRequestedAt()).isEqualTo(T1);
        assertThat(draft.getCompletedAt()).isEqualTo(T1);

        Experiment queued = newExperiment(false);
        queued.requestCancel(T1);
        assertThat(queued.getStatus()).isEqualTo(CANCELLED);
        assertTransitions(queued, null, QUEUED, CANCELLED);
    }

    // RUNNING: cancel is only a REQUEST (the worker has to stop). Status stays RUNNING, the first
    // request time is kept, and only markCancelled (the worker's confirmation) moves it to CANCELLED.
    @Test
    void cancellingARunningExperimentOnlyRequestsIt() {
        Experiment e = newExperiment(false);
        e.markStarted(T1);

        e.requestCancel(T2);
        e.requestCancel(T3);

        assertThat(e.getStatus()).isEqualTo(RUNNING);
        assertThat(e.getCancelRequestedAt()).isEqualTo(T2);

        e.markCancelled(T3);
        assertThat(e.getStatus()).isEqualTo(CANCELLED);
        assertTransitions(e, null, QUEUED, RUNNING, CANCELLED);
    }

    // Double-clicking Cancel is harmless: the second call changes nothing (same completedAt, no new row).
    @Test
    void cancellingTwiceIsANoOp() {
        Experiment e = newExperiment(false);
        e.requestCancel(T1);
        e.requestCancel(T2);

        assertThat(e.getStatus()).isEqualTo(CANCELLED);
        assertThat(e.getCompletedAt()).isEqualTo(T1);
        assertThat(e.getTransitions()).hasSize(2);
    }

    // A finished run can't be cancelled (409), and the failed attempt leaves no trace.
    // names = {...} limits @EnumSource to just these statuses.
    @ParameterizedTest
    @EnumSource(value = ExperimentStatus.class, names = {"COMPLETED", "FAILED"})
    void finishedExperimentsCannotBeCancelled(ExperimentStatus finished) {
        Experiment e = experimentIn(finished);
        assertThatThrownBy(() -> e.requestCancel(T3))
                .isInstanceOf(IllegalStateTransitionException.class);
        assertThat(e.getStatus()).isEqualTo(finished);
        assertThat(e.getCancelRequestedAt()).isNull();
    }

    // Terminal means terminal: every lifecycle method throws, and the history doesn't grow.
    // E.g. a late HEARTBEAT_TIMEOUT from the watchdog can't turn a COMPLETED run into FAILED.
    @ParameterizedTest
    @EnumSource(value = ExperimentStatus.class, names = {"COMPLETED", "FAILED", "CANCELLED"})
    void terminalExperimentsRejectEveryLifecycleMethod(ExperimentStatus terminal) {
        Experiment e = experimentIn(terminal);
        int historySize = e.getTransitions().size();

        // Executable = "a piece of code to run later"; each must throw.
        List<Executable> actions = List.of(
                () -> e.submit(T3),
                () -> e.markStarted(T3),
                () -> e.markCompleted(T3),
                () -> e.markCancelled(T3),
                () -> e.fail(FailureReason.HEARTBEAT_TIMEOUT, "late", T3));
        for (Executable action : actions) {
            assertThatThrownBy(action::execute).isInstanceOf(IllegalStateTransitionException.class);
        }
        assertThat(e.getStatus()).isEqualTo(terminal);
        assertThat(e.getTransitions()).hasSize(historySize);
    }

    // ---------------------------------------------------------------- helpers

    // A plain Java object: implementation and workload are null because nothing here touches the DB.
    private static Experiment newExperiment(boolean draft) {
        return new Experiment(UUID.randomUUID(), "test", null, null,
                Map.of("generator", "g", "params", Map.of()), Map.of(), "0".repeat(64),
                42L, "cpu", null, draft, T0);
    }

    // Reaches each status ONLY through the real lifecycle methods (there is no status setter).
    private static Experiment experimentIn(ExperimentStatus status) {
        Experiment e = newExperiment(false);
        switch (status) {
            case CREATED -> {
                return newExperiment(true);
            }
            case QUEUED -> {
                // newExperiment(false) already starts QUEUED.
            }
            case RUNNING -> e.markStarted(T1);
            case COMPLETED -> {
                e.markStarted(T1);
                e.markCompleted(T2);
            }
            case FAILED -> {
                e.markStarted(T1);
                e.fail(FailureReason.MODULE_ERROR, "boom", T2);
            }
            case CANCELLED -> e.requestCancel(T1);
        }
        return e;
    }

    // assertTransitions(e, null, QUEUED, CANCELLED) reads "history went null->QUEUED, then QUEUED->CANCELLED".
    // ExperimentStatus... = any number of arguments, received as an array.
    private static void assertTransitions(Experiment e, ExperimentStatus... chain) {
        List<ExperimentStatusTransition> transitions = e.getTransitions();
        assertThat(transitions).hasSize(chain.length - 1);
        for (int i = 0; i < transitions.size(); i++) {
            assertThat(transitions.get(i).getFromStatus()).isEqualTo(chain[i]);
            assertThat(transitions.get(i).getToStatus()).isEqualTo(chain[i + 1]);
        }
    }
}
