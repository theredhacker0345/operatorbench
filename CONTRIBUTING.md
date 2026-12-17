# Contributing to OperatorBench

The exam is only as good as the servers that take it. This is the exact path
from "my tool drives a browser" to "my row is on the leaderboard".

## What counts as a submission

A submission is a **pull request** containing exactly two things:

1. `adapters/<your-server>.mjs` — one adapter mapping your tool's vocabulary
   onto the sixteen-method interface (`driver.mjs`). The shipped reference
   adapter is the template; the interface is the whole contract.
2. `results/<your-label>.json` — a scorecard produced by the harness at the
   current bench version, carrying the bench version and the run nonce.

Nothing else. No harness changes, no task changes, no fixture changes in a
submission PR — those are separate, maintainer-driven changes that bump the
bench version.

## Who can submit

Any tool that operates a real browser: an MCP server, a CLI, an agent library,
a framework. Requirements:

- A real Chrome/Chromium your tool drives (headless or headed).
- The fixture pages (127.0.0.1:8791 / :8792) must load in that browser — run
  your browser with loopback excluded from any system proxy.
- Your tool must expose the sixteen capabilities the adapter interface covers.
  Missing capabilities are fine — their tasks fail honestly on the scorecard.

## Steps

1. **Fork + clone**, `npm install`.
2. **Write the adapter.** Read the reference adapter first — it is the entire
   contract in ~100 lines. Implement the sixteen methods against your tool.
3. **Selftest** (no browser needed): `npm run selftest`. This validates the
   harness plumbing and your adapter's presence.
4. **Run the bench:**

   ```bash
   npm run bench -- \
     --server "npx your-mcp-server" \
     --adapter your-server \
     --label your-server
   ```

   Debug a single task with `--filter t08-iframe-same-origin`; emit a Markdown
   table with `--report-md results/RESULTS.md`.
5. **Commit the scorecard** — `results/your-server.json` as the harness wrote
   it. Never hand-edit a scorecard; the nonce must match a reproducible run.
6. **Open the PR** with the adapter + scorecard. CI runs the selftest. Review
   checks for task-special-casing and endpoint shortcuts — see the rules below.

## The three rules

1. **No task-special-casing.** The adapter maps your tool's vocabulary onto the
   interface — nothing in it may know task ids, fixture paths, or expected
   values. Adapters are reviewed line by line.
2. **Harness-produced scorecards only.** Never quote a number that didn't fall
   out of `results/`. Hand-edited scorecards are rejected and, if resubmitted,
   earn a permanent `untrusted` tag.
3. **Implausible scorecards get rejected.** Interaction tasks passing with
   near-zero turns means the fixture endpoints were hit directly instead of
   through the page. `evaluate()` is for reading state, never for delivering
   the payload a task checks.

## Review criteria (what a maintainer looks at)

- The adapter: does every method map honestly to your tool's capability?
- The scorecard: does the nonce + benchVersion exist and match the harness?
- Reproducibility: could a third party re-run your command from the README's
  preconditions and land in the same neighborhood?
- Turn/output sanity: plausible for the passes claimed?

## Re-running someone else's row

Encouraged. Follow the README's Running section with their server command; if
your re-run disagrees with a published row, open an issue with your
`results/` JSON — discrepancies are treated as harness bugs first.
