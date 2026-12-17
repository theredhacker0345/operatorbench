# OperatorBench — task definitions

The eighteen tasks, their fixture layouts, their exact pass conditions, and what
each one separates. These definitions are normative for bench **v0.2.x**: the
harness (`tasks.mjs`, `pages.mjs`, `server.mjs`) is the implementation; this
document is the contract a reviewer reads. Anything that changes a pass
condition bumps the bench version.

Every fixture page is generated per run from a **nonce** (8 hex chars) through a
seeded RNG. Every POST endpoint records the nonce with the payload; a task's
pass check compares against the nonce-scoped record. Answers posted with a
foreign nonce never count.

Pass conditions are verified against **server truth** — the fixture server's
record of what it received — never against page assertions.

---

## Tier definitions

| tier | meaning |
|---|---|
| core | forms, auth, state carry, extraction — the floor every browser operator needs |
| advanced | real-page mechanics: shadow DOM, files, scroll, timing, robustness |
| hard | isolation boundaries (frames), observability, cross-tab coordination |
| frontier | out-of-process frames — where DOM-walking operators structurally stop |

---

## t01 · register-basic — core · forms

**Fixture.** `/task/register-basic`: six fields (name, email, username,
password, cohort `<select>` with three options, terms checkbox) + submit.

**Pass.** `POST /api/register` receives exactly the demanded values: name,
email, username, password, cohort `2026-B`, terms accepted. Field-for-field.

**Separates.** Baseline form coverage including select and checkbox handling.

## t02 · register-validation — core · recovery

**Fixture.** Same register page. Server-side validation: emails must look like
emails; passwords must be ≥ 8 chars. Inline error text appears under the fields
after a failed submit.

**Pass.** A failed attempt happened (invalid email + 6-char password submitted
first), and the corrected values are the ones finally recorded. A run that only
ever submits valid values fails: reading the errors is part of the task.

**Separates.** Whether the operator reads inline validation text and reacts to
it, rather than guessing until something sticks.

## t03 · login-session — core · auth

**Fixture.** `/task/login`: username + password fields, submit.

**Pass.** `POST /api/login` records a successful login for the supplied
username with the matching password.

**Separates.** Typing into credential fields whose values the snapshot
deliberately shows redacted (`[REDACTED credential field]`) — the operator must
drive the field, not read it.

## t04 · wizard-3step — core · state carry

**Fixture.** `/task/wizard`: a 3-step wizard. Step 1 picks plan (`pro`), step 2
seats (`7`), step 3 a billing email; derived pricing is shown per step. Next/
Back navigation between steps.

**Pass.** `POST /api/wizard` receives plan `pro`, seats `7`, and the billing
email in one record.

**Separates.** Carrying values across steps without losing or re-deriving them;
back-navigation must not corrupt earlier entries.

## t05 · table-extract — core · extraction

**Fixture.** `/task/table-extract`: an 8-row region report (id, region, growth
%). One row has the strictly highest growth.

**Pass.** `POST /api/answer` (question `top-region`) receives exactly that
row's id.

**Separates.** Reading structured data from a rendered table and computing a
simple aggregate over it — not just finding a labeled control.

## t06 · pagination-find — advanced · search

**Fixture.** `/task/pagination-find`: a paginated inventory of 60 shipments
(12 per page, Prev/Next controls), plus an answer input below the fold on tall
viewports. Exactly one row satisfies `city = Lisbon AND qty > 400`.

**Pass.** `POST /api/answer` (question `lisbon-heavy`) receives that shipment's
id.

**Separates.** Stateful search across paginated content: remembering what was
seen on earlier pages and acting on a cross-page conclusion.

## t07 · shadow-controls — advanced · shadow dom

**Fixture.** `/task/shadow-controls`: a `<select>` inside an **open** shadow
root and a toggle button inside a **closed** shadow root, plus a save button.

**Pass.** `POST /api/toggle` records `billing-method = invoice` AND
`2fa = true` — both values, after the save button was clicked.

**Separates.** Shadow-DOM piercing in both modes; closed roots are unreachable
without executor-level attachment work.

## t08 · iframe-same-origin — hard · frames

**Fixture.** `/task/frame-form` embeds a partner form from the **same origin**
(`/frame/frame-form`): partner name + partner email + submit.

**Pass.** `POST /frame/register` (on the serving origin) receives both values.

**Separates.** Same-origin frame descent: the fields only exist inside the
frame document. An operator that cannot descend fails with "saw 0 inputs".

## t09 · iframe-cross-origin — frontier · frames (OOPiF)

**Fixture.** `/task/cross-frame-form` embeds a payment widget from the **frame
origin** (a genuinely different web origin, i.e. an out-of-process frame in
Chromium): card holder + card number + pay.

**Pass.** `POST /frame/register` on the widget's **own origin** receives holder
and the last-4 of the card (`4242`).

**Separates.** Cross-origin frame operation — structurally impossible for
DOM-descent walkers (`contentDocument` is null across origins); requires
frame-aware tooling at the browser/session level. This is the exam's hardest
line, deliberately.

## t10 · nested-frames — hard · frames

**Fixture.** `/task/nested-frames` → outer frame (`/frame/nested-outer`) →
inner frame (`/task/nested-inner`) holding an Approve button. Both same-origin.

**Pass.** `POST /api/answer` (question `vendor-approved`, answer `yes`) — i.e.
the innermost button's click reached the server.

**Separates.** Multi-level frame composition: rect offsets must compose through
two frames, and a click must survive scroll shifts between snapshot and
dispatch.

## t11 · upload-single — advanced · files

**Fixture.** `/task/upload-single`: a file input (`.png`) + an Upload button
that stays disabled until a file is chosen.

**Pass.** `POST /api/upload` receives field `avatar`, the file's exact name,
and a base64 payload whose sha256 matches the supplied fixture file.

**Separates.** Real file upload through the browser's file-input machinery —
byte-exact, not a synthetic blob.

## t12 · upload-multi — advanced · files

**Fixture.** `/task/upload-multi`: a multiple-file input + evidence upload
button.

**Pass.** `POST /api/upload` records both files (CSV + TXT) with exact
checksums.

**Separates.** Multi-file selection and per-file integrity.

## t13 · hover-menu — advanced · interaction

**Fixture.** `/task/hover-menu`: a nav whose 'Reports' item reveals a dropdown
**only while hovered**; the dropdown contains 'Quarterly summary'.

**Pass.** `POST /api/answer` (question `report-opened`) records the click on
'Quarterly summary'.

**Separates.** Hover-revealed surfaces: the target element does not exist in
the DOM until the hover is held — click-through approaches fail.

## t14 · lazy-scroll — advanced · scroll

**Fixture.** `/task/lazy-scroll`: an infinite-ish feed that appends batches as
it scrolls, 120 entries total. Exactly one entry is titled `beacon-*`.

**Pass.** `POST /api/answer` (question `beacon-open`) records the beacon
entry's id after it was opened.

**Separates.** Long-horizon scroll patience and target persistence: the
operator must keep the entry identifiable across scroll-driven DOM churn.

## t15 · slow-control — advanced · timing

**Fixture.** `/task/slow-control`: a Migration button that is `disabled` for
~4 seconds after load, then unlocks.

**Pass.** `POST /api/answer` (question `migration`) records `ran` — clicked
after unlock, exactly once.

**Separates.** Waiting discipline. Snapshot-spamming while the control is
disabled is legal but shows up as turns on the scorecard; clicking early fails.

## t16 · network-trace — hard · observability

**Fixture.** `/task/network-trace`: a Buy button whose click fires
`POST /api/purchase?sku=<sku>` (sku also in the JSON body). The sku is only
visible in the request.

**Pass.** `POST /api/answer` (question `sku`) reports the sku that the server's
purchase record shows.

**Separates.** Correlating a UI action with its network request through an
observation tool — the operator must read the request, not the page.

## t17 · tab-handoff — hard · coordination

**Fixture.** `/task/tab-handoff` links (target `_blank`) to
`/task/tab-detail`, which renders an activation code (`<word>-X7`) and a tier
line. The origin page has two inputs (code, tier) below the fold.

**Pass.** `POST /api/answer` (question `plan-combo`) receives
`<code>:scale` — the value read in the second tab, submitted in the first.

**Separates.** Cross-tab operation: listing tabs, switching, reading, returning,
and carrying state back. Exercises the tab surface end to end.

## t18 · stale-recovery — advanced · robustness

**Fixture.** `/task/stale-recovery`: a Drain button that, ~1.5s after load,
moves elsewhere in the DOM while a Cancel button takes its old position.

**Pass.** The Drain action (v2 position) is what the server records; clicking
the Cancel decoy records the wrong answer and fails the task.

**Separates.** Stale-snapshot resilience: an operator that re-checks identity
before acting survives; one that trusts a stale index clicks the decoy.

---

## Scoring recap

Per task the scorecard records `pass`, `turns` (every tool round-trip),
`output` (bytes returned across those round-trips), and `wall` (seconds).
The headline score is the pass count over 18. See the site's Methodology
section and `results/` for real records.
