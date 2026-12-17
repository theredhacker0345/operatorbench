# results/ — the public record

One JSON file per harness run. This directory is the only source of truth for
any score quoted anywhere — site, README, issues, or PRs. Nothing gets quoted
unless it came out of this harness.

## Schema

```jsonc
{
  "label": "redhand-cdp",          // the run's label (--label)
  "server": "npx redhand-mcp",     // the command the harness spawned
  "env": { "REDHAND_MODE": "cdp" },// env passed to the server process
  "benchVersion": "v0.2.0",        // harness version that produced this run
  "nonce": "3dcedc4b",             // per-run nonce every page/endpoint carried
  "at": "2026-12-17T18:39:23.015Z",
  "results": [
    {
      "id": "t01-register-basic",
      "title": "…",                // task title at run time
      "goal": "…",                 // task goal at run time
      "pass": true,
      "note": "",                  // failure detail when pass === false
      "turns": 18,                 // tool round-trips (driver-counted)
      "bytes": 3961,               // output bytes across those round-trips
      "elapsedMs": 14315           // wall time
    }
  ]
}
```

## Rules

- Scorecards are **harness-written**. Hand-edited records are rejected and
  tagged `untrusted` on resubmission.
- The nonce is the receipt: it identifies the fixture generation the run saw,
  and every accepted payload carried it. Re-running with the same bench
  version and preconditions must reproduce the same pass set modulo timing
  tolerances.
- Versioned rows on the leaderboard link their record here — pinning an
  old row means linking the commit that carried it.
