# Roadmap

Durations assume part-time work (~10–12 h/week) and include learning time. They are estimates, not
deadlines. **A milestone is done when its exit criteria pass, not when the time is up.**

| # | Milestone | Est. | Exit criteria (all must hold) |
|---|---|---|---|
| 1 | Foundation | 1–2 wk | Postgres in Docker; backend starts and reports `/actuator/health` UP with DB; worker `GET /v1/health` works; frontend shell renders and shows backend health; CI green on all four jobs |
| 2a | Experiment infrastructure: backend | 2–3 wk | Flyway schema V1 matches `database-schema.md`; papers seeded; experiment CRUD + state machine with full transition test matrix; REST contracts per `rest-api.md`; Problem Details errors |
| 2b | Experiment infrastructure: worker & pipeline | 2–3 wk | Module registry + `/v1/modules` sync; subprocess runner; event forwarder with seq/idempotency; scheduler + watchdog; **dummy experiment runs end-to-end** producing logs, metrics, manifest artifact; cancel works mid-run; kill -9 of the child → FAILED |
| 3 | PagedAttention | 3–4 wk | Allocator/block table/manager/CoW/prefix cache with unit + property tests; fragmentation analysis; paged vs contiguous experiment; block-size sweep; research doc updated with *our* results |
| 4 | Frontend dashboard | 2–3 wk | Paper library/detail; schema-driven config form; live monitoring; logs tail; metric charts with evidence badges; compare 2–5 experiments; artifact downloads |
| 5 | ZeRO | 3–4 wk | Analytical model; multiprocess stages 1–3 numerically equivalent to baseline; measured vs analytical memory; comm-volume validation |
| 6 | Orca | 3 wk | DES with hand-verified timelines; request- vs iteration-level schedulers; latency/throughput curves; reservation vs paged KV admission |
| 7 | TVM | 4–5 wk | Graph IR + verifier; constant folding, DCE, fusion, memory planning; semantic-preservation property tests; measured CPU comparison |
| 8 | FlexGen | 3 wk | Hardware/model specs; cost model; LP policy search validated by brute force; schedule simulation; real 4-bit quantization |
| 9 | Final engineering | 2 wk | Report generation; reproducibility check (rerun → same simulated metrics bit-for-bit); docs complete; tagged GitHub release |

Why 2 is split: the backend half can be fully tested without Python, and the pipeline half is where most
distributed-systems bugs (ordering, retries, timeouts, partial failure) live. Mixing them makes failures hard to localise.

Why the dummy experiment matters: it lets you debug the *pipeline* with a module whose behaviour you fully
control (sleep N seconds, emit K metrics, optionally fail or hang on purpose). Never debug infrastructure
and research code at the same time.
