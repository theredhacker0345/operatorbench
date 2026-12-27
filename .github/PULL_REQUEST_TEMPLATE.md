<!--
  Submission PR: your adapter only. The scorecard is produced by CI.
  See CONTRIBUTING.md.
-->

## Submission: <your-server>

### The bench spec (CI reads this from the PR body — keep it exactly one line)

```
bench: {"server": "npx your-mcp-server", "label": "your-server", "serverVersion": "0.1.0"}
```

### Checklist

- [ ] `adapters/<your-server>.mjs` implements the seventeen-method interface — no task ids, fixture paths, or expected values appear anywhere in it
- [ ] The adapter default-exports its class and exports `metadata = { name, author, url }` (lands in the record and the leaderboard's Author column)
- [ ] `npm run selftest` passes locally
- [ ] I ran the bench locally to debug; I understand the OFFICIAL record comes from the CI run on this PR
- [ ] No harness files (`run.mjs`, `tasks.mjs`, `server.mjs`, `pages.mjs`, `driver.mjs`, `adapters/parse.mjs`) are touched — CI restores them from the base branch anyway

### Server

- **Name / version:** 
- **What it is:** MCP server / CLI / agent library / other
- **Browser attachment:** debug port / extension bridge / other
- **CI notes:** does `npx your-mcp-server` work on a fresh Linux runner? Any setup it needs?

CI will post the full per-task scorecard here when the run finishes — pass or fail, with every failure's reason.
