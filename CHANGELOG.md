# Changelog

All notable changes to the OperatorBench harness are recorded here. The bench
version is what every scorecard carries in its `benchVersion` field; tasks,
fixtures and scoring only change between versions, never silently mid-version.

## v0.4.0 — 2026-12-20

The first competitor row — and a neutrality sweep the row forced.

- **`adapters/playwright-mcp.mjs`** — the second bundled adapter, mapping the
  contract onto [Microsoft's playwright-mcp](https://github.com/microsoft/playwright-mcp)
  (accessibility-tree refs, `browser_click`/`type`/`select_option`,
  `browser_file_upload` chooser flow, `browser_network_requests`). Scored
  **16/18** (286 turns) on v0.4.0; the two opens are honest capability gaps of
  an a11y-only snapshot — closed shadow roots (t07) and pointer-cursor hover
  triggers (t13) — documented on the record, not papered over.
- **`clear(index)` joins the contract** (seventeen methods) — tasks must no
  longer clear fields through `evaluate` page mutations, which violated the
  harness's own read-only rule and happened to lean on a redhand-only DOM
  annotation (`data-redhand-id`). redhand implements it as click + select-all
  + delete; playwright-mcp as its native empty fill.
- **Task neutrality fixes** — t01 finds the terms checkbox by any surface's
  rendering instead of redhand's value-attribute quirk; t02 clears fields via
  the contract instead of redhand internals. A competitor adapter can now be
  written without touching redhand-specific behavior.
- **Driver timeout fix** — the driver passed `timeoutMs` where the MCP SDK
  reads `timeout`, silently capping every tool call at 60s. Now threads the
  configured value (first browser launch no longer trips it).

## v0.3.0 — 2026-12-17

Integrity and provenance release — the scorecard makes itself.

- **CI-produced records** — a `bench` GitHub Action runs the exam on every
  submission PR: on GitHub's infrastructure, from the base repo's harness,
  with only the submitting PR's adapter overlaid. The full per-task scorecard
  is posted on the PR (pass or fail, every failure's reason); the
  CI-produced record lands in `results/` with `runner: "ci"`. Submitters can
  no longer be the source of their own numbers.
- **`--nonce`** — replay a published run's fixture generation; determinism is
  now testable, not asserted.
- **Self-describing records** — `serverVersion`, `adapter`, `author`
  (from the adapter's `metadata` export), `runner`, `harnessCommit`.
- **Immutable archive** — every run also lands as
  `results/archive/<label>-<benchVersion>-<date>-<nonce>.json`, so a
  leaderboard row never repoints at newer data.
- **Results validation in CI** — `npm run validate-results` checks schema,
  task ids, nonce format, provenance fields, and rejects machine-local
  absolute paths in `server`.
- **CLI** — `--help`, required `--server` (quote-aware or JSON argv),
  sanitized `--label`/`--adapter`, exit codes documented.
- **Docs** — `docs/ADAPTER.md` (the sixteen-method contract as a format
  spec), issue templates, `CITATION.cff`, `SECURITY.md`, troubleshooting and
  related-work sections in the README.

## v0.2.0 — 2026-12-17

The first version official runs are recorded against.

- **Output-bytes metric** — every task now reports the context bill
  (bytes of tool output) alongside turns and wall time.
- **`--adapter` flag** — run the bench against any adapter, not just the
  built-in one; the tasks never change across adapters.
- **Markdown reports** — `--report-md results/RESULTS.md` emits a paste-ready
  per-task table.
- **Hero card** — `.github/bench-card.png` for the repo/social previews.
- **README rebuild** — methodology, adapter contract, running preconditions.
- **Page verification in selftest** — every fixture page must contain its
  `post(...)` helper: a page that renders but cannot post silently fails its
  task, so the harness now checks this at boot.

## v0.1.0 — 2026-12-17

- Initial harness: 18 tasks across forms, auth, state carry, extraction,
  pagination, shadow DOM, same-origin/cross-origin/nested frames, file
  uploads, hover menus, lazy scroll, timing discipline, network correlation,
  tab coordination, and stale-control recovery.
- Two fixture origins with per-run nonces; server-truth verification for
  every pass condition.
- Turn + byte accounting at the driver; `--filter`, `--server`, `--label`,
  `--env.KEY=VAL`; `--selftest`.
- GitHub Pages site; selftest CI.
