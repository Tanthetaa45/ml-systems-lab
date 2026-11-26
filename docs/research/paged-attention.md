# PagedAttention

## 1. Paper
Kwon, Li, Zhuang, Sheng, Zheng, Yu, Gonzalez, Zhang, Stoica. *Efficient Memory Management for Large
Language Model Serving with PagedAttention.* **SOSP 2023.** arXiv:2309.06180. System: vLLM.

## 2. Core problem
Autoregressive decoding stores a **key/value (KV) cache** per request that grows by one token per step
and whose final length is unknown in advance. Prior serving systems stored each request's KV cache in a
**contiguous** buffer sized for the maximum possible length. This causes:
- **Reservation waste**: space reserved for tokens not yet generated (and maybe never generated);
- **Internal fragmentation**: over-provisioning when the request finishes early;
- **External fragmentation**: free memory split into holes too small for a new contiguous buffer;
- **No sharing**: parallel sampling / beam search / shared prompts duplicate identical KV data.

KV memory limits batch size, and batch size limits throughput, so wasted KV memory is lost throughput.

## 3. Main contribution
Apply **OS virtual memory paging** to the KV cache: split each sequence's KV cache into fixed-size
**blocks** (e.g. 16 tokens), stored non-contiguously in a pool of **physical blocks**. A per-sequence
**block table** maps logical block *i* → physical block. Attention kernels are modified to gather keys and
values through the block table ("PagedAttention"). Physical blocks are **reference-counted**, enabling
sharing across sequences with **copy-on-write** on divergence.

## 4. Mathematical foundations
KV bytes per token: `2 (K and V) × n_layers × n_kv_heads × head_dim × bytes_per_elem`.
Example (OPT-13B, FP16): `2 × 40 × 5120 × 2 B ≈ 800 KB/token` (paper's figure; hidden = heads×head_dim = 5120).

With block size `B` and a sequence of `L` tokens: blocks = `⌈L / B⌉`; internal waste ≤ `B − 1` tokens per
sequence (only in the last block). If `L mod B` is ~uniform, expected waste ≈ `(B − 1)/2` tokens per
sequence. Contrast contiguous allocation with reservation `L_max`: waste = `L_max − L` per sequence.

Metrics we define:
- *Utilization* = tokens actually stored / (allocated blocks × B).
- *Internal fragmentation* = 1 − utilization (paged) or (reserved − used)/reserved (contiguous).
- *Sharing savings* = 1 − physical blocks / Σ logical blocks.

Trade-off: smaller `B` → less internal waste but larger block tables and less efficient kernels (worse
memory coalescing on GPU). This we can only reason about, not measure, without a GPU.

## 5. Algorithmic explanation
- **Allocator:** free list of physical block IDs. `allocate()` O(1) pop; `free(id)` O(1) push. No
  external fragmentation by construction: every block is the same size.
- **Append token:** if last logical block is full (or none), allocate a new physical block, append to
  block table. If last block is shared (refcount > 1), **copy-on-write**: allocate new block, copy its
  contents, decrement the old block's refcount, remap.
- **Fork (parallel sampling / beam):** child's block table = copy of parent's; increment refcount of every
  block. O(#blocks), no data copy.
- **Free sequence:** decrement refcounts; blocks reaching 0 return to the free list.
- **Prefix caching** (vLLM's later "automatic prefix caching", extending the paper's shared-prefix idea):
  hash each *full* block by `(hash(previous block), tokens in block)`; a new request whose prefix blocks
  hash-match reuses them (refcount++). Freed-but-cached blocks go on an evictable LRU list instead of the
  free list.
- **Preemption** when out of blocks: evict a whole sequence group (all-or-nothing) by swapping to CPU or
  recomputing later. FCFS ordering.

## 6. Our implementation architecture (`worker/src/mlsl_worker/papers/paged_attention/`)
| File | Responsibility |
|---|---|
| `config.py` | Pydantic config: `block_size`, `num_physical_blocks`, `enable_prefix_caching`, `allocation_mode` (`paged`/`contiguous` baseline), `max_seq_len` |
| `block_allocator.py` | `BlockAllocator`: free list, refcounts, allocate/free/incref/decref, invariants |
| `block_table.py` | `BlockTable`: logical→physical mapping per sequence, slot computation for token index |
| `block_manager.py` | `BlockManager`: sequence lifecycle (`allocate`, `append_slot`, `fork`, `free`, `can_allocate`), CoW |
| `prefix_cache.py` | Block hashing, hash→block map, LRU of evictable cached blocks |
| `fragmentation.py` | Pure functions computing utilization/fragmentation for paged and contiguous allocators |
| `workload.py` | Request trace: prompt/output lengths, shared prefixes, parallel-sampling fan-out |
| `experiment.py` | `ExperimentModule` implementation: drives a trace through the manager, records metrics |

Optional extension (later): a small **NumPy/PyTorch KV storage tensor** `[num_blocks, block_size, heads, head_dim]`
plus a reference attention that gathers through the block table, verified numerically against contiguous attention.

## 7. Workload design
Synthetic, seeded: Poisson arrivals; prompt and output lengths from configurable distributions
(uniform, log-normal fitted to resemble chat traces; we do **not** ship ShareGPT data); optional shared
system-prompt prefix of length P for fraction f of requests; parallel sampling fan-out n.

## 8. Evaluation methodology
- Sweep `block_size ∈ {1, 2, 4, 8, 16, 32, 64}` → utilization and fragmentation.
- Paged vs. contiguous (reservation = `max_seq_len`) under the same trace → max concurrent sequences
  that fit in N blocks' worth of memory.
- Prefix caching on/off with shared-prefix workload → physical blocks used, hit rate.
- Parallel sampling n ∈ {1, 2, 4, 8} → sharing savings from CoW.
- Microbenchmarks: allocate/free/append latency (expect O(1) independent of pool size).

## 9. Expected metrics
| Metric | Unit | Evidence class |
|---|---|---|
| `kv.utilization`, `kv.fragmentation.internal` | ratio | SIMULATED |
| `kv.max_concurrent_sequences` | count | SIMULATED |
| `kv.prefix_cache.hit_rate`, `kv.sharing.savings` | ratio | SIMULATED |
| `kv.blocks.peak_used`, `kv.cow.copies` | count | SIMULATED |
| `kv.bytes.peak` (via formula for a chosen model shape) | bytes | ANALYTICAL |
| `alloc.latency.p50/p99` | ns | MEASURED_CPU |
| Paper: existing systems use only ~20–40% of KV memory for token states; vLLM waste < 4%; 2–4× throughput | — | PAPER_REPORTED (cite figure/section; verify against the paper before recording) |

## 10. Limitations of our implementation
- **No GPU kernel.** We do not implement the CUDA PagedAttention kernel; throughput claims cannot be reproduced.
- Memory metrics are **exact for the allocator under our synthetic trace**, not for a real model run.
- No real model generates tokens; output lengths are sampled, not produced by EOS.
- Python-level allocator latencies reflect interpreter overhead, not vLLM's (also Python, but GPU-bound) performance.
- Swap/recompute preemption is modelled for block accounting only, without transfer timing (FlexGen milestone covers transfer cost).

**Implemented:** allocator, block tables, refcounting, CoW, prefix caching, fragmentation analysis.
**Simulated:** request arrival, token generation. **Measured:** CPU latency of our data structures.
**Not reproduced:** GPU throughput/latency.
