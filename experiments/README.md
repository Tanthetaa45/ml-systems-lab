# Experiment specifications

Version-controlled experiment definitions ("experiments as code"). Each JSON file is a valid
`POST /api/experiments` request body, so any run can be recreated from git alone:

```bash
curl -X POST localhost:8080/api/experiments -H 'Content-Type: application/json' \
     -d @experiments/configs/diagnostics/dummy-sleep.json
```

Rules: one file per experiment design; always set `seed`; name files by what they test, e.g.
`paged_attention/fragmentation-vs-block-size.json`. You will author these from Milestone 2 onward.
