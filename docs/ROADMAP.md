# OperatorBench roadmap: v0.4 to v1.0

Status: **active** · Last updated: 2026-12-27
Scope: everything between the current `v0.4.0` harness and a `v1.0.0` that an
outside team can cite without caveats.

Order of work is deliberate: **truth, then scale, then presentation, then
launch.** A polished site on top of an exam with validity gaps does not survive
its first public review, so the website is rebuilt only after the numbers it
shows are worth showing.

---

## 1. The bar

"Taken seriously" is treated as a list of checkable properties, not a feeling.
v1.0.0 is done when every row of this table holds.

| Property | v1.0.0 acceptance |
|---|---|
| Validity | An adapter that acts only through `evaluate` scores 0. Every value a task submits is read by the tool from the page. |
| Reproducibility | Every published row is produced by CI, from a public command, in three trials per task, and validates in CI. |
| Auditability | Every row ships its record, environment and per-call trace, and can be re-run at its bench version. |
| Discrimination | 54 or more tasks; no tool at 100%; every task passes for at least one tool. |
| Neutrality | 6 or more tools on the board; 3 or more recorded for a team other than the maintainer's; maintainer-run rows are labelled. |
| Presentation | No hand-typed numbers anywhere; the site is generated from `results/`. |
| Recognition | A technical report, and at least one tool citing its row in its own README. |

---

## 2. Audit of v0.4.0 (2026-12-27)

Findings are grouped by the property they break. Every item cites the code that
shows it.

### 2.1 Validity: tasks do not test what they describe

| Finding | Where |
|---|---|
| t05 computes the answer from harness-side data and types it. The tool never reads the table. | `tasks.mjs:235-236` |
| t06 never pages. The target shipment comes from the harness, not from the page. | `tasks.mjs:254` |
| t14 takes the target entry from the harness and opens it with a JS click through `evaluate`. | `tasks.mjs:411`, `tasks.mjs:424` |
| t17 hardcodes the tier `"scale"` instead of reading it from the detail tab. | `tasks.mjs:507` |
| The policy context exposes `expected`, `expectedRows`, `expectedShipment`, `expectedFeedItem` to every task. | `run.mjs:244-253` |
| No fixture checks whether an event was a real user gesture. A JS `.click()` is indistinguishable from a user's click. | `pages.mjs` (no `isTrusted` anywhere) |
| Every task's readiness wait polls through `evaluate`, so a tool without JS evaluation cannot run any task, and the waiting discipline being measured belongs to the script, not the tool. | `tasks.mjs:63-80` |
| `/reset` is open and unrecorded; an adapter could clear the evidence of a wrong click mid-task. | `server.mjs:135-138` |

### 2.2 Reliability: harness faults become scores

| Finding | Where |
|---|---|
| When the browser connection dies, every remaining task is recorded as a failure. Three of the five redhand 4.3.0 runs scored 0, 1 and 3 out 18 this way. | `run.mjs:183-184` |
| One run per row. 4.2.0 scored 15/18 and then 16/18; only the better run is published. | `results/archive/` |
| Fixed sleeps stand in for conditions. | `tasks.mjs:86`, `393`, `500`, `525` |
| Ports are fixed, so two runs cannot execute side by side. | `run.mjs:146` |

### 2.3 Measurement: effort metrics compare adapters, not tools

| Finding | Where |
|---|---|
| playwright-mcp `snapshot()` costs two turns (an extra `evaluate`), its `clear()` costs one; redhand `clear()` costs three. The site ranks on turns as a tie-breaker. | `adapters/playwright-mcp.mjs:81-96`, `198-200`; `adapters/redhand.mjs:42-46` |
| "Output bytes" is a character count plus a flat 1200 per image; structured content is not counted. | `driver.mjs:84-86` |
| 18 binary tasks give 5.6 points each, and the maintainer's own tool already scores 18/18. The exam cannot separate tools at the top. | `results/redhand-430.json` |
| The record holds four numbers per task: no environment, no trace, nothing that lets a reader check a claim. | `results/README.md` |

### 2.4 Trust surface: the repo contradicts itself

| Finding | Where |
|---|---|
| `main` is red: `validate-results` rejects `redhand-430.json` and `4-2-0-pointer-local.json` for containing a machine-local path. | CI run 51744799304; `scripts/validate-results.mjs:38` |
| `v0.4.0` is tagged but has no release. | GitHub releases |
| The contract has 17 methods. The README badge says v0.2.0, the site hero says v0.3.0, and README, CONTRIBUTING, PR template and site each say sixteen or seventeen. | `README.md:19`, `140`; `CONTRIBUTING.md:9`, `33`, `39`; `site/index.html:134`, `150` |
| `docs/TASKS.md` calls itself normative for v0.2.x and names routes and question ids that do not exist (`/task/login`, `top-region`, `report-opened`, `beacon-open`), and a different password minimum. | `docs/TASKS.md:5`, `55`, `81`, `172`, `183`, `44` vs `pages.mjs:81` |

### 2.5 Neutrality: the harness names one vendor

| Finding | Where |
|---|---|
| Fixture identities are redhand-branded (`@redhand.test`, `RH-` SKUs, `redhand-bench-` temp dirs). | `tasks.mjs:111`, `148`, `208`, `590`; `pages.mjs:543` |
| CI passes `REDHAND_*` environment to every server under test. | `.github/workflows/bench.yml:106-107`, `116` |
| Tab hygiene in the runner is keyed on a redhand-specific variable. | `run.mjs:149-166` |
| `redhand` is the default adapter and the runner's documented reference. | `run.mjs:112`; `driver.mjs:9` |

### 2.6 Presentation

| Finding | Where |
|---|---|
| The leaderboard is hand-typed HTML: no 4.2.0 or 4.3.0 rows, v0.2.0 and v0.4.0 rows in one table, and a FAQ that says every row is author-run while a CI row is listed. | `site/index.html:187-238`, `481` |
| The social card and the hero terminal show score lines that are neither labelled as illustrations nor taken from a record, which breaks the repo's own house rule. | `.github/card-src.html`; `site/index.html:151-163` |
| Bench logs sit in the repository root. | `bench-log-*.txt` |

---

## 3. Decisions

| Decision | Choice | Why |
|---|---|---|
| Name | Keep **OperatorBench**. | No notable benchmark shares it; it describes the project. |
| Version | `v1.0.0` is a clean break. All v0.x rows become legacy and leave the main board. | Scoring rules change; by the project's own policy that is a major bump. |
| Domain | None. GitHub Pages stays the canonical URL. | No budget for a domain. |
| Legacy records | Records from superseded bench versions move to `results/legacy/v<version>/`; records with a machine-local command to `results/legacy/unreproducible/`; runs that skipped tasks to `…/partial/`. Everything is kept verbatim, nothing deleted. The v0.4.0 board moves when v1.0.0 is released. | The two records that fail today's validator cannot be re-run by anyone; hiding that would be worse than saying it. |
| Author identity | The GitHub handle stays in `CITATION.cff` until a real name is provided. | Nothing else is known; the file is one edit away. |
| Workflow | Work lands on phase branches as pull requests; `main` only receives merges. | A red `main` is the most visible "not serious" signal there is. |
| Outward-facing actions | Press, listings, and PRs to other projects are drafted here and published only on the maintainer's approval. | They speak for other people's projects. |
| Efficiency metrics | Reported, never ranked. | See §5.4. |

---

## 4. Phases

Each phase is one or more pull requests, stacked in order. Acceptance criteria are
the review checklist for that phase.

### Phase 0 — Foundation: a green, consistent `main`

Goal: nothing on the front page is false or broken.

1. Delete the three untracked crash archives (0/18, 1/18, 3/18).
2. One board, one version. Records from superseded versions move to `results/legacy/v<version>/`, the two machine-local records to `results/legacy/unreproducible/`, partial runs to `…/partial/`. `validate-results` derives its rules from a record's location.
3. A run with no browser is not a scorecard. Fix the bench workflow (Chrome's install path had changed, so the launch step silently started nothing) so a missing browser fails the run, and make the validator reject a run in which every task died on a harness error.
4. Reproduce the redhand 4.3.0 row in CI from `npx redhand-mcp@4.3.0`, replacing the machine-local record with one anyone can re-run.
5. State 17 methods in README, CONTRIBUTING, PR template and site; fix the README badge and the site hero; put the CI row on the board and separate superseded versions from it.
6. Publish the `v0.4.0` GitHub release from the existing tag.
7. Hygiene files: `CODE_OF_CONDUCT.md`, `.editorconfig`, `.gitattributes`, `.github/dependabot.yml`, a wider `.gitignore`.

**Acceptance.** `selftest` and `validate-results` pass on `main`; every number
of methods agrees; every tag has a release; every row on the current board is
reproducible from a public command.

### Phase 1 — Integrity: the v1.0.0 harness

Goal: the exam measures what it says, and cannot be passed without operating the
page. The normative definitions are in §5.

**1a — Restructure, no behaviour change.** Move the harness to `bench/`, tasks to
`tasks/<suite>/`, the contract to a single source (`bench/contract.mjs`). Keep
`node run.mjs` working. Add a `node:test` suite so later steps have a safety net.

**1b — Validity.**
- Trust ledger in every fixture document (§5.2).
- Split each task into `policy` (sees only what the tool returns) and `grade`
  (sees the truth). Remove `expected*` from the policy context.
- Rewrite t05, t06, t14, t17 to read what they submit. Policies call contract
  methods only; `evaluate` is removed from the policy context.
- `adapters/cheat-evaluate.mjs`: acts only through `evaluate`. A CI job asserts
  it scores 0. `/reset` is recorded in the truth store.

**1c — Reliability.**
- Void runs (§5.3): exit code 3, no record.
- `--trials N`; CI runs 3. Per-task status `pass | flaky | fail`.
- Condition waits replace fixed sleeps. Ephemeral ports.
- Record schema v2 with environment and a per-call trace (§5.1). Traces are
  committed under `results/traces/`.

**1d — Neutrality.**
- Neutral fixture identities (`example.test`, neutral SKUs, `operatorbench-`
  prefixes).
- Adapters declare their own CI needs and unsupported capabilities in
  `metadata`; the runner stops knowing any tool's variable names. Tab hygiene
  moves into the redhand adapter. `--adapter` is required.
- Adapter lint in CI (§5.5).
- Precise contract return shapes, derived from what both shipped tools can do.
  redhand 4.3.0 provides `browser_navigate`, `browser_await` and
  `browser_extract`; the adapter starts using them.

**1e — Records and CI.**
- redhand rows produced in CI from `npx redhand-mcp@<version>`.
- PR comment posted by a privileged `workflow_run` job, so fork pull requests
  get a scorecard without a write token.
- Docs regenerated from code: `docs/TASKS.md` from task metadata, the method
  table from `bench/contract.mjs`. `docs/METHODOLOGY.md` and `docs/RECORDS.md`
  written.

**Acceptance.** The cheat adapter scores 0 on every interaction task. Both
shipped tools pass every task they passed on v0.4 unless the failure is a real
capability gap, stated in the release notes. Three consecutive CI runs of the
same tool give identical pass sets. Every number in the docs is generated.

### Phase 2 — Scale: 18 to 54+ tasks in nine suites

Goal: headroom above the best current tool, and a profile per tool instead of
one number. The task list is in §7.

- Tasks are organised into named suites; a row shows its per-suite result.
- One file per task: metadata, fixture, policy, grade.
- Tasks land in batches of about ten, each batch run against both shipped tools
  and the cheat adapter before merge.

**Acceptance.** 54 or more tasks. No tool at 100%. Every task has a stated
capability, a stated shortcut, and the reason the shortcut fails.

### Phase 3 — Neutrality and governance

Goal: the exam is credible even though its maintainer also builds a tool that
takes it.

- Retire `runner: author`. Local runs can debug; only CI runs become rows.
- Label every row with who maintains the adapter: the tool's author, or
  OperatorBench.
- `docs/GOVERNANCE.md`: how tasks are accepted, how a disputed task is
  quarantined, how versions are cut, who reviews.
- Adapter starter kit (`adapters/_template.mjs`) and a score badge for tools to
  put in their README.
- Recruit entrants. First asks, each with an adapter already written and a row
  already run: Chrome DevTools MCP, browser-use, Stagehand, Skyvern, Midscene.
- Recruit two or three outside reviewers.

**Acceptance.** Six or more tools; three or more recorded for someone other than
the maintainer.

### Phase 4 — Website, generated from data

Goal: a reader can get from a headline number to the exact tool call that
produced it, in three clicks, and find no number that was typed by hand.

- `web/` holds templates, styles and the build; `scripts/build-site.mjs`
  generates the site from `results/`. Nothing generated is committed; the Pages
  workflow builds and deploys. CI fails if a generated page differs from what
  `results/` implies.
- **Leaderboard** (home): rank by stable passes; per-suite stacked bars;
  provenance, stability and adapter-maintainer labels; sort and filter; previous
  bench versions in a separate, clearly marked table.
- **Run page**: per-task grid, failure notes, environment, links to the trace
  and the exact record.
- **Task pages**, generated from task metadata, with a "hardest tasks" view
  (pass rate across tools).
- **Methodology**: metrics, the trust ledger, trials, versioning, anti-gaming,
  and a Limitations section that says what the exam does not cover.
- **Submit**: the three steps, the template, the CI flow.
- **Versions**: changelog, version policy, legacy boards.
- Badge JSON per tool for shields.io endpoint badges; Open Graph image; logo;
  mobile layout; privacy-friendly analytics.
- Copy pass: remove claims the evidence does not support; state the scope
  plainly (a scripted, model-free exam of the browser tool layer).

**Acceptance.** Deleting `site/` and rebuilding from `results/` reproduces it
byte for byte. A grep for any score on the site finds it in a JSON record.

### Phase 5 — Report, distribution, launch

- Technical report in `paper/`: motivation, design, the trust ledger, task
  taxonomy, results across tools, failure analysis, limitations, related work
  with real citations (WebArena, BrowserGym, MiniWoB++, WebVoyager, OSWorld,
  AgentBench, Mind2Web, MCP-Bench, MCPMark, LiveMCPBench).
- One-command entry: `npx operatorbench` (npm publish needs the maintainer's
  account and approval) and a `Dockerfile`.
- Mirrors and listings: a Hugging Face dataset of records, Glama, the MCP
  registries, awesome lists.
- Launch, as drafts for approval: Show HN, r/LocalLLaMA, direct notes to each
  tool's maintainers with their row attached.
- Enable GitHub Discussions.

**Acceptance.** The bar in §1 holds in full.

---

## 5. The v1.0 measurement spec

Normative for v1.x. `docs/METHODOLOGY.md` and `docs/RECORDS.md` restate this for
readers; this section is the plan of record.

### 5.1 Record schema v2

```jsonc
{
  "schema": 2,
  "label": "redhand-4-3-0",
  "tool": {
    "name": "redhand-mcp", "version": "4.3.0", "author": "theredhacker0345",
    "url": "https://github.com/theredhacker0345/redhand",
    "adapter": "redhand", "adapterSha256": "…",
    "adapterMaintainer": "tool-author"          // or "operatorbench"
  },
  "server": "npx --yes redhand-mcp@4.3.0",
  "runner": "ci",
  "harness": { "benchVersion": "v1.0.0", "commit": "…", "node": "22.x",
               "os": "linux", "browser": "Chrome 160 headless" },
  "trials": 3,
  "startedAt": "…", "finishedAt": "…",
  "summary": { "pass": 41, "flaky": 2, "fail": 11, "unsupported": 0, "total": 54 },
  "tasks": [
    { "id": "t09-iframe-cross-origin", "suite": "isolation",
      "status": "pass", "passes": 3, "trials": 3,
      "turns": 24, "bytes": 5310, "elapsedMs": 9800,     // medians over trials
      "note": "" }
  ],
  "runs": [
    { "nonce": "f0828106", "startedAt": "…",
      "tasks": [ { "id": "…", "pass": true, "note": "", "turns": 24,
                   "bytes": 5310, "elapsedMs": 9800,
                   "calls": [ { "method": "snapshot", "tool": "browser_snapshot",
                                "ms": 41, "bytesOut": 1810 } ] } ] }
  ],
  "trace": "traces/redhand-4-3-0-f0828106.jsonl"
}
```

Rules. `runs[i].nonce` is unique per trial, so each trial sees different fixture
data. `turns`, `bytes` and `elapsedMs` are medians across trials. A void run
writes nothing.

### 5.2 The trust ledger

Every fixture document (top page or frame) runs a small bootstrap that counts,
per event type, how many events were trusted (`event.isTrusted === true`) and
how many were not. Counted types: `click`, `keydown`, `pointerdown`,
`mouseover`, `input`, `change`, `submit`. Each payload the page posts carries a
snapshot of its own document's ledger.

A task declares the gesture classes its delivery requires, for example
`["click"]` or `["click", "key"]` or `["hover", "click"]`. It passes only if, in
every document that delivered a payload, each required class has at least one
trusted event and zero untrusted ones.

Measured behaviour this rests on (Chrome 160 headless, Playwright 1.67 and raw
CDP):

| Input path | `isTrusted` |
|---|---|
| Mouse and keyboard through CDP (`Input.dispatchMouseEvent`, key events, `insertText`) | true |
| File upload through `DOM.setFileInputFiles` | true |
| JS `element.click()`, `dispatchEvent` | false |
| Option selection set programmatically (`input`, `change`) | false |
| JS `form.requestSubmit()` | submit event is **true** |
| `navigator.userActivation.hasBeenActive` on a freshly navigated page | already **true** |

Two consequences. The rule counts clicks and key presses, never `submit`, and
never `userActivation`: both can be produced without a user gesture. Trust on
`input` and `change` is recorded and published but not enforced, because
mainstream automation sets `<select>` values programmatically.

Residual risk, stated in the Limitations section: an adapter that reverse
engineers the fixture wire format can post a forged payload with a forged
ledger. The adapter lint (§5.5), the trace, and review exist to catch that; it
is a rejection, not an impossibility.

A tool whose click path is synthetic will fail interaction tasks under this
rule. That is a capability finding, not a harness bug, and the release notes
will say so before enforcement starts.

### 5.3 Void runs

- **Pre-flight.** Before the first task, the harness navigates to `about:blank`
  and takes a snapshot. If the server under test cannot do both, the run is
  void: exit code 3, no record, a message naming the failure.
- **Mid-run.** After a task fails with a tool error, the harness probes the same
  way once. If the probe fails, the run is void from that task onward.
- Exit codes: `0` every task passed; `2` a complete scorecard with failures;
  `3` void; `1` harness bug.
- A void run can never become a row. The validator rejects any record without a
  complete `runs` array of `trials` entries.

### 5.4 Metrics and ranking

| Metric | Definition | Ranked |
|---|---|---|
| Stable passes | Tasks that passed every trial. | **Yes, the only rank key.** |
| Flaky | Tasks that passed some trials. | Shown, not counted. |
| Unsupported | Tasks whose capability the adapter declares absent. | Shown. |
| Turns | MCP round-trips, median over trials. | No: depends on how the adapter is written. |
| Output bytes | Real bytes of tool output (`Buffer.byteLength`, decoded images, structured content). | No, same reason. |
| Wall | Seconds per task, median over trials. | No. |

Ties in stable passes are ties. There is no composite score and no
tie-breaker.

### 5.5 Adapter lint

Runs in CI on every adapter change and on every PR that carries a `bench:` line.
An adapter fails lint if it: lacks a contract method without declaring it in
`metadata.unsupported`; contains a fixture route fragment (`/api/`, `/frame/`,
`/task/`), the word `nonce`, `isTrusted`, or a task id; or has an incomplete
`metadata`. Lint is the first line of review, not the last.

---

## 6. Target repository layout

```
operatorbench/
├── .github/
│   ├── workflows/          selftest · integrity · bench · pages
│   ├── ISSUE_TEMPLATE/     adapter submission · task proposal · scorecard dispute
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── dependabot.yml
├── bench/                  the harness, no task content
│   ├── contract.mjs        the seventeen methods, defined once
│   ├── cli.mjs             arguments and usage
│   ├── runner.mjs          trials, void detection, scorecard
│   ├── driver.mjs          MCP client, accounting, trace
│   ├── fixture/            server.mjs (origins, truth, ledger receipts), page.mjs
│   ├── policy/             operator primitives tasks use
│   └── grade/              grader helpers
├── tasks/
│   ├── index.mjs           registry and defineTask()
│   └── <suite>/<task>.mjs  metadata, fixture, policy, grade: one file per task
├── adapters/               redhand · playwright-mcp · cheat-evaluate · _template
├── scripts/                validate-results · build-site · gen-docs · pr-comment
├── web/                    site source (templates, styles, build)
├── results/
│   ├── <label>.json        current-version records
│   ├── traces/
│   └── legacy/             v0.x records, superseded
├── docs/                   METHODOLOGY · TASKS (generated) · ADAPTER · RECORDS · GOVERNANCE · ROADMAP
├── test/                   node:test suites
├── paper/                  technical report
├── run.mjs                 thin entrypoint, kept for compatibility
└── README.md · CHANGELOG.md · CONTRIBUTING.md · GOVERNANCE in docs · SECURITY.md · CITATION.cff · LICENSE
```

---

## 7. Task roadmap

Nine suites. Existing tasks are listed with their id; everything else is a
candidate with its capability in parentheses. 46 candidates take the exam from
18 to 64 tasks; v1.0.0 ships when at least 54 are in.

**Forms and input** (4 existing, 5 candidates)
`t01 t02 t03 t04` · date field, typed into its segments (`<input type=date>`) ·
range slider driven by arrow keys to an exact value (keyboard on a range) ·
radio group plus `<select multiple>` with Ctrl-click (exact set selection) ·
contenteditable with a preserved line break (rich text input) · four-box OTP
field with auto-advancing focus (per-field focus)

**Reading and extraction** (3 existing, 5 candidates)
`t05 t06 t14` · one row among 5,000 matched by attribute (observation at
scale) · sort by a column header, then read the first row (read after a state
change) · sum one value from each of three same-origin frames (aggregation
across frames) · a value rendered only inside a closed shadow root (piercing
read) · filter by typing, then page (combined input and reading)

**Keyboard** (0 existing, 6 candidates)
Enter submits from a text field (implicit submission) · Escape dismisses a
dialog · a Ctrl+Shift+letter shortcut (modifier combos) · Tab through fields
and type into the third (focus order) · emoji, CJK and combining characters
compared byte for byte (text fidelity) · choose an option by typing its prefix
on a focused `<select>` (type-ahead)

**Isolation: frames and shadow DOM** (4 existing, 4 candidates)
`t07 t08 t09 t10` · sandboxed iframe with an opaque origin (`sandbox`
semantics) · `srcdoc` iframe form · controls inside a closed shadow root
submitted through form-associated custom elements (ElementInternals) · the
frame navigates to a new document after a click (frame re-navigation)

**Files and transfers** (2 existing, 5 candidates)
`t11 t12` · 2 MB binary upload, checksum verified (large payloads) · download a
generated file and upload it back unchanged (download handling) · file input
inside a frame · a non-ASCII file name (path encoding) · the first file is
rejected client-side, the second must be chosen (recovery)

**Pointer and timing** (3 existing, 6 candidates)
`t13 t15 t18` · only a double-click delivers · right-click opens a custom
menu, then click an item (context menu) · press and hold for 600 ms (long
press) · the target sits inside an inner scroll container (nested scrolling) ·
the target is at the centre of a canvas (coordinate accuracy) · press and
release on one button to confirm (hold to confirm)

**Observation** (1 existing, 6 candidates)
`t16` · a value present only in the request body (request capture) · a value
present only in a JSON response, never rendered (response capture) · a code
logged with `console.error` (console capture) · a code in an uncaught exception
(page errors) · a 302 chain ending at a URL that carries a code (redirects) ·
a WebSocket frame that carries a code (socket capture)

**Session and navigation** (1 existing, 4 candidates)
`t17` · a `window.open` popup hands a value back to its opener (popups) · a
value set on one page through the UI is prefilled on the next from
`localStorage` (storage carry) · a login sets a cookie a second page depends
on (cookie session) · three `pushState` views, then Back twice (history)

**Robustness** (0 existing, 6 candidates)
the list reorders every 400 ms; click the right item anyway (identity over
position) · a banner covers the submit button; dismiss it first (occlusion) ·
the target hides under a sticky header after scroll (sticky occlusion) · three
rows each with a "Delete" button; only one is right (disambiguation) · a button
enables when a fetch resolves, after 1 to 6 seconds (true condition waits) ·
double-submit guard: a second click must not create a second record (idempotence)

Each candidate enters through the task proposal template: the capability it
separates, the fixture, the exact server-side pass check, and the shortcut it
defeats.

---

## 8. Versioning and compatibility

| Bump | When | Old rows |
|---|---|---|
| MAJOR | Scoring rules, the trust rule, or a pass condition changes. | Not comparable; moved to the legacy board. |
| MINOR | Tasks added, contract method added. | Comparable, with the delta noted. |
| PATCH | A fix with no scoring effect, or a task quarantined for a harness fault. | Fully comparable. |

v1.0.0 is a MAJOR bump over v0.4.0. Release candidates (`v1.0.0-rc.N`) let tool
authors see their row under the new rules before the release.

---

## 9. Risks

| Risk | Response |
|---|---|
| Trust enforcement fails a tool whose click path is synthetic. | Announce in the rc notes; report it as the capability gap it is. |
| The "vanity benchmark" reading persists. | Phase 3 is on the critical path, not afterthought: labels, governance, outside rows. |
| 54 tasks is a lot of authoring. | Ship the rc at 36; suites land as MINOR versions. Quality over count. |
| Flaky tasks. | Trials expose them; a task that flakes for every tool is a harness bug and gets a PATCH. |
| Local Windows results differ from CI Linux. | Only CI rows count; local runs debug. |
| One maintainer. | Governance doc plus recruited reviewers. |
| Pressure to add a model-in-the-loop score. | Out of scope for v1.0; tasks carry an `instruction()` so that track can reuse them later. |

---

## 10. Non-goals for v1.0

- A model-in-the-loop leaderboard (planned as a separate, never merged track).
- Live external websites.
- A composite score.
- Mobile or Android.
- Vision-only tools with no element-addressable surface.

---

## 11. Progress

- [ ] Phase 0 — Foundation
- [ ] Phase 1 — Integrity
- [ ] Phase 2 — Scale
- [ ] Phase 3 — Neutrality and governance
- [ ] Phase 4 — Website
- [ ] Phase 5 — Report, distribution, launch
