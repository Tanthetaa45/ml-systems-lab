/*
 * WHAT THIS FILE IS FOR
 * Thrown when an event arrives with a seq beyond the next expected one (some events were lost in between).
 * Carries the seq the backend wants, so the worker can resend from there.
 *
 * WHERE IT SITS IN THE WORKFLOW
 * RunEventIngestionService throws it; WorkerEventController turns it into 409 {"expectedSeq": n}.
 *
 * ON THE FRONTEND
 * Nothing; the worker recovers on its own and the UI just sees the events arrive in order.
 */
package com.mlsystemslab.execution.ingest;

public class EventSequenceGapException extends RuntimeException {

    private final long expectedSeq;

    public EventSequenceGapException(long expectedSeq, long receivedSeq) {
        super("Expected event seq " + expectedSeq + " but received " + receivedSeq);
        this.expectedSeq = expectedSeq;
    }

    public long getExpectedSeq() {
        return expectedSeq;
    }
}
