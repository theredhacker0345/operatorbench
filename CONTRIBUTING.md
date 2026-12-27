# Contributing to OperatorBench

The exam is only as good as the servers that take it. This is the exact path
from "my tool drives a browser" to "my row is on the leaderboard".

## What counts as a submission

A submission is a **pull request containing your adapter** — one file mapping
your tool's vocabulary onto the seventeen-method interface (`driver.mjs`). The
shipped reference adapter is the template; the interface is the whole contract.

**You do not bring a scorecard. The record makes itself:** when the PR opens, a
GitHub Action runs the full exam in CI — on GitHub's infrastructure, from the
**base repo's harness**, with only your adapter file overlaid. Tasks, fixtures
and scoring cannot be altered by a PR, and no laptop's word needs to be
trusted. CI posts the complete per-task scorecard on the PR — pass or fail,
with every failure's reason — and on merge the CI-produced scorecard lands in
`results/` with `runner: "ci"`.

Nothing else belongs in a submission PR: no harness changes, no task changes,
no fixture changes — those are maintainer-driven changes that bump the bench
version, and CI strips them out anyway.

## Who can submit

Any tool that operates a real browser: an MCP server, a CLI, an agent library,
a framework. Requirements:

- A real Chrome/Chromium your tool drives (headless or headed).
- The fixture pages (127.0.0.1:8791 / :8792) must load in that browser — run
  your browser with loopback excluded from any system proxy.
- Your tool must expose the seventeen capabilities the adapter interface covers.
  Missing capabilities are fine — their tasks fail honestly on the scorecard.

## Steps

1. **Fork + clone**, `npm install`.
2. **Write the adapter.** Read the reference adapter first — it is the entire
   contract in ~100 lines. Implement the seventeen methods against your tool.
   Export `metadata = { name, author, url }` beside the class.
3. **Selftest** (no browser needed): `npm run selftest`.
4. **Run the bench locally to debug** (your local scorecard is never the record):

   ```bash
   npm run bench -- \
     --server "npx your-mcp-server" \
     --adapter your-server \
     --label your-server
   ```

   Debug a single task with `--filter t08-iframe-same-origin`; emit a Markdown
   table with `--report-md results/RESULTS.md`. Replay a published run's exact
   fixtures with `--nonce <hex>`.
5. **Open the PR** with the adapter + this one line in the PR body:

   ```
   bench: {"server": "npx your-mcp-server", "label": "your-server", "serverVersion": "1.0.0"}
   ```

   CI runs the exam and posts the full per-task scorecard on the PR — pass or
   fail, with every failure's reason. Iterate until the run reflects your tool
   honestly, then the maintainer merges and the CI-produced scorecard lands in
   `results/` with `runner: "ci"`.

## The three rules

1. **No task-special-casing.** The adapter maps your tool's vocabulary onto the
   interface — nothing in it may know task ids, fixture paths, or expected
   values. Adapters are reviewed line by line.
2. **Harness-produced scorecards only.** Never quote a number that didn't fall
   out of `results/`. Since the CI flow, the official record is the one the
   `bench` workflow produced on the PR; local runs corroborate but never
   become rows. Hand-edited scorecards are rejected and, if resubmitted, earn
   a permanent `untrusted` tag.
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
