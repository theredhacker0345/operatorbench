<!--
  Submission PR: one adapter + one harness-produced scorecard. See CONTRIBUTING.md.
-->

## Submission: <your-server>

### Checklist

- [ ] `adapters/<your-server>.mjs` implements the sixteen-method interface — no task ids, fixture paths, or expected values appear anywhere in it
- [ ] `results/<your-label>.json` was produced by `npm run bench` at the current bench version (v0.2.x) and carries `benchVersion` + `nonce`
- [ ] `npm run selftest` passes locally
- [ ] The scorecard is unedited — the nonce matches a reproducible run
- [ ] Turn/output counts are plausible for the passes claimed (endpoint-shortcut runs are rejected)

### Server

- **Name / version:** 
- **What it is:** MCP server / CLI / agent library / other
- **Browser attachment:** debug port / extension bridge / other
- **Command the harness should spawn:** 

### Scorecard summary

| metric | value |
|---|---|
| pass | /18 |
| turns | |
| output | kB |
| wall | s |

Any notes on environment (browser version, OS, headless/headed):
