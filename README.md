<div align="center">

# OperatorBench

**The fixed exam for browser-operating tools.**

If your tool claims it drives a browser better, it takes this exam.
The scorecard is the argument.

`18 tasks · server-truth verified · per-run nonces · adapter contract`

[How scoring works](#how-scoring-works) · [The tasks](#the-tasks) · [Adapter contract](#the-adapter-contract) · [Running](#running) · [Results](#results)

</div>

---

## Why this exists

Frontier AI can clone a browser-automation tool in a weekend. Every clone
ships a README with the same three adjectives. Nobody can check the claims,
so the loudest README wins.

OperatorBench ends that. It is a **fixed, deterministic exam**: eighteen real
operator tasks, every one verified against **what a server received** — not
what a page displays. Any MCP browser server can be mapped onto the same
interface, run through the same tasks, and get the same scorecard. The
numbers are produced by this harness, not by anyone's marketing.

The scoreboard doesn't care who wrote your tool. It cares whether the bytes
arrived, how many round-trips it took you, and how long it held the browser.

```mermaid
flowchart LR
    A["task scripts<br/>(18 scenarios)"] -->|"ToolDriver interface"| B["adapter<br/>(one per server)"]
    B -->|"MCP stdio"| C["server under test"]
    C --> D["real browser"]
    D --> E["fixture origins<br/>:8791 app · :8792 frames"]
    E -->|"POST payloads<br/>sha256 uploads"| F["server-truth state"]
    F --> G["scorecard<br/>pass · turns · wall time"]
```

## How scoring works

Three numbers per task:

- **pass / fail** — the right bytes must reach the right endpoint: exact form
  payloads, sha256-verified uploads, answered ids. A tool that "looks like it
  worked" but never delivered the payload **fails**.
- **turns** — MCP tool round-trips consumed, counted inside the driver.
  Precision surfaces score low; snapshot-and-guess loops score high. Fewer
  turns at the same success rate is strictly better.
- **wall seconds** — end-to-end, per task.

There is no model in the loop. Task scripts behave like a disciplined
operator (snapshot → decide → act → read state-after), written against a
tool interface. That measures the **capability ceiling of the tool suite
itself** — deterministically, at zero token cost, identically for every
competitor. An LLM-in-the-loop leaderboard is on the roadmap.

## Anti-gaming, by construction

1. **Server truth.** Tasks verify `GET /state` on the fixture server. DOM
   assertions are never trusted.
2. **Per-run nonces.** Every form value, table row, and upload derives from a
   fresh nonce. Nothing can be memorized, pre-baked, or replayed.
3. **Two real origins.** Pages are served from `127.0.0.1:8791` and `:8792`.
   Different ports are different web origins, so the cross-origin frame
   tasks exercise a genuine browser boundary — no simulation.
4. **Decoys.** One task moves the real control mid-flight and parks a Cancel
   button in its old spot. Coordinate-guessers record the wrong answer and
   fail; tools that validate liveness pass.
5. **Turn accounting in the driver.** Every round-trip counts, including
   re-snapshots. There is no quiet path to a good score.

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
| t09 | payment widget in a genuinely cross-origin iframe | OOPIF piercing |
| t10 | frame within a frame (two origin crossings) | nested offset composition |
| t11 | upload one PNG (checksum verified) | file-input support |
| t12 | upload two files, both verified | multi-file support |
| t13 | hover reveals a menu, then click inside it | real hover events |
| t14 | scroll-load a 120-item feed, open the target | scroll + incremental DOM |
| t15 | disabled button unlocks after 4s | waiting discipline (turns expose spam) |
| t16 | click Buy, read the fired request's sku, report it | network observation |
| t17 | open a second tab, carry a value back | tab surface |
| t18 | control replaced mid-flight; decoy takes its spot | stale-index detection |

## The adapter contract

Tasks never touch page internals and never name a server's tools. They call
this interface (`driver.mjs`); each server under test ships one adapter
(`adapters/`) that maps its own vocabulary onto it:

| method | meaning |
|---|---|
| `snapshot({diffOnly})` | indexed interactive elements: `{index, tag, text, x, y, width, height}` |
| `click(i)` / `hover(i)` / `type(i, text)` | act on an index |
| `press(key)` / `scroll(dir, notches)` / `select(i, value)` | primitives |
| `upload(i, paths)` | real files into a file input |
| `evaluate(expr)` | JS in the page, JSON result |
| `awaitCondition(spec)` / `waitSettled()` | waits |
| `tabs()` / `switchTab(id)` | tab surface |
| `extract(spec)` / `network(since)` | observation |

[`adapters/redhand.mjs`](adapters/redhand.mjs) maps this onto
[redhand-mcp](https://github.com/theredhacker0345/redhand)'s 20 tools.
A missing capability fails its tasks honestly — no upload tool means t11/t12
fail; no frame piercing means t08–t10 fail. That is the point.

**Submit your server:** open a PR adding `adapters/<your-server>.mjs` plus a
run note. Adapters must not special-case tasks — the interface is the whole
contract, and review enforces it.

## Running

Node ≥ 22. The server under test needs a browser attached the way IT expects
(for redhand: the bridge extension, or a debug port).

```bash
npm install
npm run selftest                          # verify the harness — no browser needed
npm run bench -- --server "npx redhand-mcp" --label redhand
npm run bench -- --filter t09-iframe-cross-origin
```

Scorecards print to stdout and are written to `results/<label>.json`.
Commit yours with the harness version that produced it (see
[Versioning](#versioning--releases)).

## Results

The `results/` directory is the public record: one JSON per run — label,
server command, harness version, nonce, per-task pass/turns/time. First
official runs land with v0.1.0. No results in this README until they come
from this harness — that is the house rule, for everyone, including us.

## Versioning & releases

The exam is the product, so versions track the **exam**:

| bump | meaning | old scorecards |
|---|---|---|
| **MAJOR** | scoring rules or task semantics changed | no longer comparable — say so |
| **MINOR** | tasks added or retired; harness features | comparable, note the delta |
| **PATCH** | fixes with zero scoring effect | fully comparable |

- Every scoring-relevant change ships a **GitHub release with a tag** — the
  release notes say what changed about the exam and why.
- Every `results/*.json` records the harness version that ran it. A scorecard
  without a version is not a scorecard.
- No npm package: the harness is source-only on purpose. It exists to be
  read, run, and PR'd against — not installed.

## Contributing

- **Adapters** — PR `adapters/<server>.mjs` following
  [`adapters/redhand.mjs`](adapters/redhand.mjs). Reviewed for
  task-special-casing; the interface is the entire contract.
- **Tasks** — propose scenarios that separate real capability from marketing.
  A good task is verified server-side, deterministic, and impossible to pass
  without the capability it names.
- **Selftest must stay green:** `npm run selftest` refuses to pass while a
  fixture page is unreachable or a task is malformed.

## License

Apache-2.0 — deliberately. The exam only works if everyone can take it.

Built by [theredhacker0345](https://github.com/theredhacker0345) — the
author of [redhand](https://github.com/theredhacker0345/redhand), which is
scored here like everyone else. Neutrality is the process, not the person:
server truth, per-run nonces, public tasks, and adapters anyone can read.
