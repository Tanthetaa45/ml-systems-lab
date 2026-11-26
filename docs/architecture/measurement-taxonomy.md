# Measurement Taxonomy: Being Honest About Numbers

This project runs on an M1 MacBook Air. The papers we study report results on NVIDIA A100/V100 clusters.
**A number without its provenance is a liability.** Every metric the platform stores carries exactly one
evidence class, and the UI shows it next to the value.

| Evidence class | Meaning | Example | May be compared with |
|---|---|---|---|
| `MEASURED_CPU` | Wall-clock / memory actually measured on the host CPU | Block-allocation latency in µs over 10k ops | Other `MEASURED_CPU` from the **same machine & environment** |
| `MEASURED_MPS` | Measured using PyTorch on Apple's Metal backend | Attention kernel time on MPS | Other `MEASURED_MPS`, same machine |
| `SIMULATED` | Produced by a model of a system, in simulated units | Orca p99 latency in *simulated* ms from a discrete-event sim; KV-cache waste fraction | Other `SIMULATED` with the same cost model |
| `ANALYTICAL` | Closed-form estimate from a formula | ZeRO-3 per-GPU memory = (2+2+K)·Ψ/N_d bytes | The formula's assumptions, and simulations |
| `PAPER_REPORTED` | Number transcribed from the paper, with citation (table/figure) | "vLLM: 2-4× throughput vs. Orca" | Context only. Never plotted on the same axis as our measurements without a clear visual separation |

## Rules

1. **Counts are not timings.** Fragmentation %, blocks allocated, bytes moved: these are exact properties of
   the algorithm under a workload and are `SIMULATED` (algorithmic) even though they are computed precisely.
   They *are* comparable to the paper's qualitative claims, unlike our timings.
2. **CPU timings validate algorithmic complexity, not GPU performance.** "Our block manager does O(1)
   allocation" is a supportable claim. "vLLM is 2× faster" is not something we can measure.
3. **Simulated time has its own unit.** Use `sim_ms`, `sim_s`, never plain `ms`, for discrete-event outputs.
4. **Every timing reports dispersion.** Median + IQR (or bootstrap 95% CI) over ≥ N repetitions after warm-up.
   Single-shot timings are not stored as results.
5. **One measured run at a time.** `WORKER_MAX_CONCURRENT_RUNS=1` by default; concurrent runs contaminate
   each other's timings (shared cores, memory bandwidth, thermal throttling: the Air is fanless).
6. **Record the environment.** Thermal state can't be controlled on an Air; record battery/AC state, CPU
   count and thread settings (`torch.get_num_threads()`, `OMP_NUM_THREADS`) in the manifest.

## Benchmarking methodology checklist (applies to every `MEASURED_*` metric)
- Warm-up iterations discarded (JIT, caches, allocator pools, MPS shader compilation).
- Use `time.perf_counter_ns()`; for MPS call `torch.mps.synchronize()` before stopping the clock
  (GPU work is asynchronous; without sync you time the *enqueue*, not the work).
- Fixed seeds; fixed thread count.
- Report n, median, IQR, min; keep raw samples as an artifact (CSV) for later re-analysis.
