Runtime artifact storage (git-ignored). Layout: `artifacts/<experiment-id>/{manifest.json, run.log.jsonl, ...}`.
The worker writes here; the backend reads here and records metadata in the `artifacts` table.
