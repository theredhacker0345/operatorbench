# Unreproducible records

The records in this directory were produced by the harness, but their `server`
command names a path on the machine that ran them. Nobody else can run that
command, so nobody else can check the score. They are kept verbatim for
history and they are **not leaderboard rows**.

`scripts/validate-results.mjs` checks everything about them except the
machine-local path, and rejects a machine-local path anywhere else under
`results/`.

Each is superseded by a CI-produced record with a public command on the
current board:

| Record | Superseded by |
|---|---|
| `redhand-430.json` (redhand-mcp 4.3.0, local run) | `../../ci-redhand-4-3-0.json` |
| `4-2-0-pointer-local.json` (redhand-mcp 4.2.0, local debug run) | none. 4.2.0 is no longer the current release; the row is kept for history. |

`archive/` holds the archived copies of every complete local run. `partial/`
holds runs that did not cover every task: single-task debug runs, and runs the
browser connection lost part-way through. `logs/` holds the console output of
the two complete runs.
