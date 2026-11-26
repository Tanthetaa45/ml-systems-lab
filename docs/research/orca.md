# Orca

## 1. Paper
Yu, Jeong, Kim, Kim, Chun. *Orca: A Distributed Serving System for Transformer-Based Generative Models.*
**OSDI 2022.**

## 2. Core problem
Earlier inference servers scheduled at **request granularity**: a batch runs until *all* its requests finish.
Generative requests have very different output lengths, so (a) requests that finish early wait for the
longest one, and (b) newly arrived requests wait for the whole batch to drain. Result: high latency and
idle capacity.

## 3. Main contribution
1. **Iteration-level scheduling**: the scheduler picks the batch *for each single model iteration*
   (one decode step). Finished requests leave immediately; new requests join at the next iteration.
   (Now commonly called *continuous batching*.)
2. **Selective batching**: requests in a batch have different sequence lengths, so tensors can't be
   batched rectangularly. Orca flattens tokens for the non-attention ops (QKV projection, MLP, layer norm),
   which are position-independent, and runs **attention per request** separately.
3. Distributed execution with intra-layer and inter-layer (pipeline) parallelism, with control
   messages separated from tensor data.

## 4. Mathematical foundations
Queueing theory: arrivals λ (Poisson), service per iteration. Little's law `L = λ·W`.
Per-iteration cost model (we choose and document it): `t_iter(batch) = c_0 + c_tok · Σ new_tokens + c_attn · Σ context_len`,
where prefill contributes many tokens and decode contributes one per request.
Latency metrics: TTFT (time to first token), TPOT (time per output token), end-to-end latency, normalized
latency (latency / output length), throughput (tokens/s, requests/s). Report p50/p90/p99.

## 5. Algorithmic explanation
Loop: (1) select up to `max_batch_size` requests from the pool, FCFS, subject to KV memory availability
(Orca **reserves** KV slots for `max_tokens` upfront, the exact inefficiency PagedAttention later attacks);
(2) run one iteration; (3) append one token to each running request; (4) return finished requests.
Prefill of new requests and decode of running ones may share an iteration.

## 6. Our implementation architecture (`papers/orca/`, Milestone 6)
A **discrete-event simulator** (DES): a priority queue of events ordered by simulated time.
- `simulator.py`: event loop, simulated clock (`sim_ms`).
- `cost_model.py`: iteration time as a function of batch composition (configurable coefficients; optionally
  *calibrated* by timing a small PyTorch transformer layer on CPU/MPS, a calibration that is itself a MEASURED metric).
- `schedulers.py`: `RequestLevelScheduler` (baseline), `IterationLevelScheduler` (Orca), with admission
  control (max batch, KV budget with reservation or with paged allocation from Milestone 3) and preemption policies.
- `request_queue.py`, `metrics.py` (latency percentiles from per-request timestamps).

## 7. Workload design
Poisson arrivals at rates λ swept to saturation; prompt/output lengths from distributions (uniform, log-normal,
bimodal short/long); seeded; same trace replayed against each scheduler (paired comparison).

## 8. Evaluation methodology
Throughput-vs-latency curves (vary λ); p99 latency at fixed throughput; effect of output-length variance;
effect of reservation vs. paged KV allocation on admitted batch size (connects to Milestone 3).
DES correctness tests: hand-computed tiny traces (2–3 requests) with known timelines.

## 9. Expected metrics
`serve.throughput.tokens_per_s`, `serve.latency.{p50,p99}`, `serve.ttft.*`, `serve.batch_size.mean`, queue length series:
all **SIMULATED** (units `sim_s`, `sim_ms`). Cost-model calibration timings: MEASURED_CPU/MPS.
Paper headline (large speedup vs. FasterTransformer on GPT-3 175B at same latency): PAPER_REPORTED, verify exact figure in §6.

## 10. Limitations
Results depend entirely on the cost model; we demonstrate *scheduling effects* (relative behaviour of
policies), not absolute GPU latency. Selective batching is represented in the cost model, not implemented
as kernels. Distributed (pipeline/tensor parallel) aspects are out of scope initially.
