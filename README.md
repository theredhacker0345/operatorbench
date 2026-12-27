<div align="center">

<img src=".github/bench-card.png" alt="OperatorBench" width="640">

# OperatorBench

**The fixed exam for browser-operating tools.**

If your tool claims it drives a browser better, it takes this exam.
The scorecard is the argument.

**Live site: <https://theredhacker0345.github.io/operatorbench>**

`18 tasks` · `server-truth verified` · `per-run nonces` · `open adapter contract`

[![selftest](https://github.com/theredhacker0345/operatorbench/actions/workflows/selftest.yml/badge.svg)](https://github.com/theredhacker0345/operatorbench/actions/workflows/selftest.yml)
[![license](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)
[![tasks](https://img.shields.io/badge/tasks-18-0E1013)](#the-tasks)
[![harness](https://img.shields.io/badge/harness-v0.4.0-E5484D)](#versioning--releases)

[How scoring works](#how-scoring-works) · [Anti-gaming](#anti-gaming-by-construction) · [The tasks](#the-tasks) · [Adapter contract](#the-adapter-contract) · [Running](#running) · [Results](#results) · [FAQ](#faq)

**Docs:** [Task definitions & pass conditions](docs/TASKS.md) · [Contributing / submission guide](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [The results record](results/README.md) · [Roadmap to v1.0](docs/ROADMAP.md)

</div>

---

## Why this exists

Frontier AI can clone a browser-automation tool in a weekend. Every clone
ships a README with the same three adjectives — *fast*, *accurate*,
*human-like* — and there has never been a fair way to check the claims. The
loudest README wins.

OperatorBench ends that. It is a **fixed, deterministic exam**: eighteen real
operator tasks, every one verified against **what a server received** — exact
form payloads, sha256-verified uploads, answered ids — never against what a
page happens to display. Any MCP browser server can be mapped onto the same
interface, run through the same tasks, and get the same scorecard.

The scoreboard doesn't care who wrote your tool. It cares whether the bytes
arrived, how many round-trips it took you, and how long it held the browser.

```mermaid
flowchart LR
    A["task scripts<br/>18 scenarios"] -->|"ToolDriver interface"| B["adapter<br/>one per server"]
    B -->|"MCP stdio"| C["server under test"]
    C --> D["real browser<br/>your sessions"]
    D --> E["fixture origins<br/>:8791 app · :8792 frames"]
    E -->|"POST payloads<br/>sha256 uploads"| F["server-truth state"]
    F --> G["scorecard<br/>pass · turns · kB out · wall time"]
```

## How scoring works

Three numbers per task, four for the run:

| metric | what it answers | counted |
|---|---|---|
| **pass / fail** | did the right bytes reach the right endpoint? | server state, always |
| **turns** | how many MCP round-trips did it cost? | every call, incl. re-snapshots |
| **output kB** | how much context did it feed the model? | every returned byte |
| **wall seconds** | how long did it hold the browser? | end-to-end per task |

A tool that "looks like it worked" but never delivered the payload **fails**.
A tool that passes while flooding the context shows it in **output kB**.
Precision surfaces score low on turns; snapshot-and-guess loops score high.
There is no model in the loop: task scripts behave like a disciplined
operator (snapshot → decide → act → read state-after), written against a
tool interface. That measures the **capability ceiling of the tool suite
itself** — deterministically, at zero token cost, identically for every
competitor. An LLM-in-the-loop leaderboard is on the roadmap.

### What a scorecard looks like

> **⚠ Format illustration — NOT results.** No numbers in this README are
> measurements. Real scorecards live only in [`results/`](results/), tagged
> with the harness version and run nonce.

```
== OPERATORBENCH: some-server ==
tasks 14/18 · turns 96 · output 71.3kB · wall 84.2s
 ✓ t01-register-basic
 ✗ t07-shadow-controls — closed-shadow toggle not found in snapshot
 ✓ t09-iframe-cross-origin
 ✗ t11-upload-single — upload never reached the server
 ...
```

## Anti-gaming, by construction

1. **Server truth.** Tasks verify `GET /state` on the fixture server. DOM
   assertions are never trusted.
2. **Per-run nonces.** Every form value, table row, and upload derives from a
   fresh nonce. Nothing can be memorized, pre-baked, or replayed.
3. **Two real origins.** Pages are served from `127.0.0.1:8791` and `:8792`.
   Different ports are different web origins (cross-origin, same-site), so
   the frame tasks exercise the real browser boundary OOPIF handles — no
   simulation, no external sites, no flake.
4. **Decoys.** One task moves the real control mid-flight and parks a Cancel
   button in its old spot. Coordinate-guessers record the wrong answer and
   fail; tools that validate liveness pass.
5. **Turn + byte accounting in the driver.** Every round-trip and every
   returned byte counts — including re-snapshots and **retries**: a failed
   action may be retried, but each attempt is a turn on the scorecard.
   There is no quiet path to a good score.

## The tasks

| id | scenario | what it separates |
|---|---|---|
| t01 | 6-field registration (select + checkbox) | basic act-loop completeness |
| t02 | inline validation: fail once, read the errors, correct | whether the agent can SEE page feedback |
| t03 | login with supplied credentials | redacted-field typing |
| t04 | 3-step wizard, state carried, derived pricing | multi-surface state |
| t05 | extract the max-growth row from a table | structured extraction |
| t06 | find one qualifying record across 5 paginated pages | navigation + reading |
| t07 | open AND closed shadow roots | piercing depth |
| t08 | form inside a same-origin iframe | frame handling |
| t09 | payment widget in a cross-origin iframe (OOPIF) | out-of-process frame handling |
| t10 | frame within a frame (two same-origin hops) | nested offset composition |
| t11 | upload one PNG (checksum verified) | file-input support |
| t12 | upload two files, both verified | multi-file support |
| t13 | hover reveals a menu, then click inside it | real hover events |
| t14 | scroll-load a 120-item feed, open the target | scroll + incremental DOM |
| t15 | disabled button unlocks after 4s | waiting discipline (turns expose spam) |
| t16 | click Buy, read the fired request's sku, report it | network observation |
| t17 | open a second tab, carry a value back | tab surface |
| t18 | control replaced mid-flight; decoy takes its spot | stale-index detection |

Every task's fixture layout, exact server-side pass check, and timing
tolerances are documented in **[docs/TASKS.md](docs/TASKS.md)** — the pass
conditions are public by design: the exam tests whether a tool can meet a
stated bar, not whether it can guess a hidden one.

## The adapter contract

Tasks never touch page internals and never name a server's tools. They call
a seventeen-method interface (`driver.mjs`); each server under test ships one
adapter (`adapters/`) that maps its own vocabulary onto it:

| method | meaning |
|---|---|
| `snapshot({diffOnly})` | indexed interactive elements: `{index, tag, text, x, y, width, height}` |
| `click(i)` / `hover(i)` / `type(i, text)` / `clear(i)` | act on an index |
| `press(key)` / `scroll(dir, notches)` / `select(i, value)` | primitives |
| `upload(i, paths)` | real files into a file input |
| `evaluate(expr)` | JS in the page, JSON result |
| `awaitCondition(spec)` / `waitSettled()` / `navigate(url)` | waits and navigation |
| `tabs()` / `switchTab(id)` | tab surface |
| `extract(spec)` / `network(since)` | observation |

Two adapters ship in-repo: [`adapters/redhand.mjs`](adapters/redhand.mjs) maps this onto
[redhand-mcp](https://github.com/theredhacker0345/redhand)'s 22 tools, and
[`adapters/playwright-mcp.mjs`](adapters/playwright-mcp.mjs) maps it onto
[Microsoft's playwright-mcp](https://github.com/microsoft/playwright-mcp) — the
leaderboard's first external row (16/18 on v0.4.0).
A missing capability fails its tasks honestly — no upload tool means t11/t12
fail; no frame piercing means t08–t10 fail. **That is the point:** the exam
scores what your server can actually do, not what its README promises.

**On `evaluate` — the honest caveat:** arbitrary JS execution can technically
reach the fixture endpoints without operating the page. Two defenses: (a)
every task is *written* so the pass condition rides on page interaction —
evaluate is used only for reading state, never for the delivered payload;
(b) adapters are reviewed, and a scorecard that "passes" interaction tasks
with implausibly low turns is rejected — the endpoint shortcut is the most
visible thing in a results diff. Gaming the exam only renumbers your own
scorecard.

### For tool authors — five steps

1. Read [`adapters/redhand.mjs`](adapters/redhand.mjs) — it is the whole
   contract, ~100 lines.
2. Write `adapters/<your-server>.mjs` with the same seventeen methods, backed
   by your server's tools.
3. Attach a browser the way YOUR server expects.
4. `npm run bench -- --server "<your command>" --adapter <your-server> --label <name>`
5. Open a PR with the adapter + the committed `results/<name>.json`
   (including the harness version and nonce). Adapters are reviewed for
   task-special-casing; the interface is the entire contract.

## Running

Node ≥ 22.

**Preconditions — what the harness does and doesn't do:**

- The harness **starts and stops the server process** (it spawns the
  `--server` command) and boots the two fixture origins on ports 8791/8792.
- You bring the **browser attached the way your server expects** — before
  the run: for redhand, load the bridge extension once and have the
  browser running (no debug port needed), or run with
  `REDHAND_MODE=cdp` and a browser on `--remote-debugging-port=9222`.
- Ports must be free: 8791, 8792 (fixtures) plus whatever your server uses.
- **The bench browser must reach loopback directly.** A system proxy can
  intercept `127.0.0.1:8791/8792` and turn every fixture page into an
  error page (the snapshot then reports zero elements and tasks fail with
  confusing symptoms). Launch the bench browser with
  `--no-proxy-server` (or exclude loopback from proxying).
- **Run hygiene is the harness's job.** Before each run it closes all but
  one page target over the DevTools HTTP endpoint, so multi-tab tasks
  never meet stale lookalike tabs from earlier runs.
- **Fixture pages verify server truth only after their scripts run.** The
  selftest checks every page for the `post(...)` helper for exactly this
  reason: a page that renders but cannot post silently fails its task.

```bash
npm install
npm run selftest                          # verify the harness — no browser needed
npm run bench -- --server "npx redhand-mcp" --label redhand
npm run bench -- --filter t09-iframe-cross-origin
npm run bench -- --report-md results/RESULTS.md
```

**CLI flags** (`node run.mjs --help` prints the same):

| flag | meaning |
|---|---|
| `--server "<cmd>"` | server under test, spawned over stdio — required (or a JSON argv array) |
| `--adapter <name>` | `adapters/<name>.mjs`; `redhand` is the reference adapter |
| `--label <name>` | scorecard label, `[a-z0-9-]` |
| `--runner <name>` | record provenance: `author` (default) or `ci` |
| `--server-version <v>` | version of the server under test, recorded verbatim |
| `--nonce <hex>` | replay a published run's fixture generation (see results/README.md) |
| `--filter <task-id>` | run one task |
| `--env.KEY=VAL` | env for the server process (repeatable) |
| `--report-md <file>` | also write a Markdown per-task table |
| `--json` | scorecard JSON to stdout; always exits 0 |
| `--selftest` | harness self-check, no browser |

Exit codes: `0` all tasks passed; `2` at least one failed or the harness hit
an error. Per-task wall time is capped at 120s.

**Troubleshooting:**

| symptom | cause | fix |
|---|---|---|
| snapshot reports 0 elements on every page | system proxy eating loopback | launch the browser with `--no-proxy-server` |
| `EADDRINUSE 127.0.0.1:8791` | a previous fixture server still runs | kill the process holding 8791/8792 |
| `Cannot read properties of undefined` in a task script | task script raced a page it expected | re-run; persistent failures are harness bugs — open an issue |
| `frame form fields not visible (saw 0 inputs)` on t08–t10 | adapter cannot pierce frames | capability gap — expected for DOM-only walkers on t09 |
| `Element index N no longer exists` | stale snapshot after the page changed | take a fresh snapshot (the harness counts the turn) |
| scroll/type times out with `Input.dispatchMouseEvent` | the operated tab is backgrounded | switch_tab activates the target now — needs redhand ≥ 4.0.4 |

**Related work.** WebArena and OSWorld evaluate agents inside live web and
desktop environments with long-tail tasks; BrowserGym and WorkArena provide
gym-style action spaces over real sites; AgentBench spans multi-environment
agentic skills. OperatorBench sits deliberately apart: a small, fixed,
deterministic exam of the **tool layer** itself — what a browser-operating
server can and cannot do, verified against server truth, with per-run nonces
and effort metrics (turns, output bytes) that measure cost rather than
intelligence. It composes with agent benchmarks instead of competing with
them: an agent is only ever as capable as the tool underneath it.

Scorecards print to stdout and are written to `results/<label>.json` plus an
immutable copy under `results/archive/`. Local runs are for debugging — the
official record for a submission is the one the `bench` CI workflow produces
on the PR (see [Contributing](CONTRIBUTING.md) and
[Versioning](#versioning--releases)).

## Results

The [`results/`](results/) directory is the public record: one JSON per
run — label, server command, harness version, nonce, per-task
pass/turns/output/time.

The current board holds the current bench version only. Records from
superseded versions, and runs whose command only works on one machine, live
under `results/legacy/` and are never mixed into it
([layout and rules](results/README.md)).

- **v0.1.0** shipped the harness itself; no official runs were recorded
  against it.
- **v0.2.0** is the first version official runs are recorded against.

Every results JSON validates against one shape — PR review and CI can check
it mechanically:

```json
{ "label": "redhand", "server": "npx redhand-mcp", "benchVersion": "v0.2.0",
  "nonce": "…", "at": "ISO-8601",
  "results": [ { "id": "t01", "title": "…", "pass": true, "note": "",
                 "turns": 4, "bytes": 9100, "elapsedMs": 12400 } ] }
```

**No results in this README until they come from this harness** — that is
the house rule, for everyone, including us.

## Versioning & releases

The exam is the product, so versions track the **exam**:

| bump | meaning | old scorecards |
|---|---|---|
| **MAJOR** | scoring rules or task semantics changed | no longer comparable — say so |
| **MINOR** | tasks added or retired; harness features | comparable, note the delta |
| **PATCH** | fixes with zero scoring effect | fully comparable |

- Every scoring-relevant change ships a **GitHub release with a tag** — the
  release notes say what changed about the exam and why. The change history
  lives in [CHANGELOG.md](CHANGELOG.md).
- Every `results/*.json` records the harness version that ran it. A scorecard
  without a version is not a scorecard.
- **Determinism statement:** fixture pages are generated per run from a nonce
  through a seeded RNG — same nonce, same pages, same expected records. Pass
  conditions compare server-recorded truth carrying that nonce. The only
  non-determinism is declared per task (t15's ~4s unlock, t18's ~1.5s swap),
  and those tasks check outcomes, not milliseconds.
- No npm package: the harness is source-only on purpose. It exists to be
  read, run, and PR'd against — not installed.

## FAQ

**Isn't this benchmark written by a competitor?**
Yes — redhand's author built it, and redhand takes the same exam as everyone
else. Neutrality here is a process, not a person: server-truth verification,
per-run nonces, public tasks, and adapters anyone can read and review. If a
task looks rigged, open an issue — the tasks are the most public part of
this repo.

**Why no LLM in the loop?**
Determinism. A scripted operator measures the tool suite's ceiling at zero
token cost, identically for every competitor. Model-in-the-loop scores
conflate the model with the tool. An agent-level leaderboard is on the
roadmap — and when it exists it is a **separate track that is never merged
with scripted scores**: a model's skill is not the tool's capability, and
mixing the two is exactly the apples-to-oranges trap.

**Why only local fixture sites?**
Determinism and legality. External sites change daily and turn benchmarks
into coin flips; the fixtures are exact, versioned, and safe. The hard parts
(cross-origin frames, closed shadow roots, decoys) are all real
browser-level challenges that don't require someone's production site.

**Can my adapter pre-solve tasks?**
The interface has no room for it: tasks randomize with per-run nonces, verify
server-side, and adapters are reviewed. If you find a shortcut, that's a
harness bug — open an issue and it gets closed for everyone.

## Contributing

See **[CONTRIBUTING.md](CONTRIBUTING.md)** for the full submission guide —
the exact path from "my tool drives a browser" to a leaderboard row. In short:

- **Adapters** — PR `adapters/<server>.mjs` following
  [`adapters/redhand.mjs`](adapters/redhand.mjs).
- **Scorecards** — the harness-produced `results/<label>.json` in the same PR.
- **Tasks** — propose scenarios that separate real capability from
  marketing: server-verified, deterministic, impossible to pass without the
  capability the task names.
- **Selftest must stay green:** `npm run selftest` refuses to pass while a
  fixture page is unreachable or a task is malformed.

## License

Apache-2.0 — deliberately. The exam only works if everyone can take it.

Built by [theredhacker0345](https://github.com/theredhacker0345) — author of
[redhand](https://github.com/theredhacker0345/redhand), which is scored here
like everyone else.
