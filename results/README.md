# results/ — the public record

One JSON file per harness run. This directory is the only source of truth for
any score quoted anywhere — site, README, issues, or PRs. Nothing gets quoted
unless it came out of this harness.

## Where records live

- `results/<label>.json` — the latest run for that label.
- `results/archive/<label>-<benchVersion>-<date>-<nonce>.json` — every run is
  also archived under an immutable name; leaderboard rows link these so a row
  never points at a file that was later overwritten.

## Schema

```jsonc
{
  "label": "redhand-cdp",          // the run's label (--label)
  "server": "npx redhand-mcp",     // the command the harness spawned
  "serverVersion": "4.0.4",        // version of the server under test (--server-version)
  "adapter": "redhand",            // adapters/<adapter>.mjs that drove the run
  "author": "theredhacker0345",    // from the adapter's metadata export
  "adapterUrl": "https://…",       // from the adapter's metadata export
  "runner": "author",              // who produced the record: "author" | "ci"
  "harnessCommit": "dd9ea6d",      // the harness git commit this run used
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

## Metric definitions

- **turns** — every tool round-trip between harness and server, counted at the
  driver (`driver.call`), including re-snapshots and retries.
- **bytes** — bytes of tool output returned across those round-trips: the
  context bill the run pays. Text counts by content length; an embedded image
  is charged a flat 1200 bytes (the harness's context-cost heuristic —
  declared here because it sits inside a headline metric).
- **elapsedMs** — per-task wall time, including the server's own waits and
  humanized timing.
- **pass** — server-truth check: what the fixture endpoints recorded against
  the nonce, never what the page claims.

## Reproducing a published run

Every record carries `benchVersion` and `nonce`. With the harness at the
record's commit, `--nonce <hex>` regenerates the exact fixture pages that run
saw:

```bash
git checkout <harnessCommit>
npm install
node run.mjs --server "<server command>" --adapter <adapter> \
  --label repro --nonce <nonce from the record>
```

Pass sets must reproduce modulo the timing tolerances named in
[docs/TASKS.md](../docs/TASKS.md). If your re-run disagrees with a published
row, that is a finding we want — open an issue with your results JSON.

## Rules

- Scorecards are **harness-written**. Hand-edited records are rejected and
  tagged `untrusted` on resubmission. Since the `bench` CI workflow, the
  official record for a submission is the one CI produced (`runner: "ci"`).
- The nonce is the receipt: it identifies the fixture generation the run saw,
  and every accepted payload carried it.
- Versioned rows on the leaderboard link their archived record so a row never
  silently repoints at newer data.
