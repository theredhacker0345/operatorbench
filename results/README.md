# results/ — the public record

One JSON file per bench run. This directory is the only source of truth for
any score quoted anywhere — site, README, issues, or pull requests. Nothing is
quoted unless the harness wrote it.

## Layout

Where a record lives decides which rules apply to it. `npm run validate-results`
enforces every row of this table in CI.

| Path | What lives there | Rule |
|---|---|---|
| `<label>.json` | The **current board**: the latest run for each label. | Must carry the current bench version. |
| `archive/<label>-<benchVersion>-<date>-<nonce>.json` | The immutable copy of every run that reached the board. | Same rules as the record it archives. A row links its archived copy so it never repoints at newer data. |
| `legacy/v<version>/` | The board of a superseded bench version, kept verbatim. | Every record carries that version. Never compared with the current board. |
| `legacy/unreproducible/` | Records whose server command is a machine-local path. | History only. Never a leaderboard row. |
| `legacy/unreproducible/partial/` | v0.x runs that did not cover every task (a filtered debug run, or a lost browser connection). | History only. |

A run in which every task ends in a harness or tool error measured nothing: it
is **void**, writes no record, and the validator rejects it anywhere outside
`partial/`.

The current board holds one version on purpose: scorecards from different
bench versions are not comparable, and mixing them in one table implies that
they are.

## Schema (bench v0.x)

```jsonc
{
  "label": "ci-redhand-4-3-0",     // the run's label (--label)
  "server": "npx --yes redhand-mcp@4.3.0", // the command the harness spawned
  "serverVersion": "4.3.0",        // version of the server under test (--server-version)
  "adapter": "redhand",            // adapters/<adapter>.mjs that drove the run
  "author": "theredhacker0345",    // from the adapter's metadata export
  "adapterUrl": "https://…",       // from the adapter's metadata export
  "runner": "ci",                  // who produced the record: "author" | "ci"
  "harnessCommit": "96fcd9b",      // the harness git commit this run used
  "env": { "…": "…" },             // env passed to the server process
  "benchVersion": "v0.4.0",        // harness version that produced this run
  "nonce": "f0828106",             // per-run nonce every page and endpoint carried
  "at": "2026-12-25T06:59:44.063Z",
  "results": [
    {
      "id": "t01-register-basic",
      "title": "…",                // task title at run time
      "goal": "…",                 // task goal at run time
      "pass": true,
      "note": "",                  // failure detail when pass === false
      "turns": 18,                 // tool round-trips (driver-counted)
      "bytes": 4638,               // output across those round-trips
      "elapsedMs": 14323           // wall time
    }
  ]
}
```

The v1.0 record schema (trials, environment, per-call trace) is specified in
[the roadmap](../docs/ROADMAP.md#51-record-schema-v2).

## Metric definitions

- **turns** — every tool round-trip between harness and server, counted at the
  driver (`driver.call`), including re-snapshots and retries.
- **bytes** — tool output returned across those round-trips. Text counts by
  content length; an embedded image is charged a flat 1200 bytes (a declared
  heuristic, not a measurement).
- **elapsedMs** — per-task wall time, including the server's own waits.
- **pass** — server-truth check: what the fixture endpoints recorded against
  the nonce, never what the page claims.

Turns and bytes depend on how an adapter is written as much as on the tool it
drives. They are reported, not ranked.

## Reproducing a published run

Every record carries `benchVersion` and `nonce`. With the harness at the
record's commit, `--nonce <hex>` regenerates the exact fixture pages that run
saw:

```bash
git checkout <harnessCommit>
npm install
node run.mjs --server "<server command from the record>" --adapter <adapter> \
  --label repro --nonce <nonce from the record>
```

If your re-run disagrees with a published row, open an issue with your results
JSON: discrepancies are treated as harness bugs first.

## Rules

- Scorecards are **harness-written**. Hand-edited records are rejected.
- The official record for a submission is the one the `bench` CI workflow
  produced (`runner: "ci"`). A maintainer's local run can debug; it is not a row.
- The nonce is the receipt: it identifies the fixture generation the run saw,
  and every accepted payload carried it.
