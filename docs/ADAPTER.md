# Writing an adapter

An adapter is one file, `adapters/<your-server>.mjs`, mapping your tool's
surface onto seventeen methods. The tasks call these methods and nothing else —
this document is the exact contract. The reference adapter
(`adapters/redhand.mjs`, ~100 lines) is a complete working example.

```js
export const metadata = {
  name: "your-server",            // displayed on the leaderboard
  author: "your-github-handle",   // lands in the record's Author column
  url: "https://github.com/you/your-server",
};

export default class YourServerAdapter {
  constructor(driver) {
    this.driver = driver;         // the harness's call channel — see below
  }
  /* ...the seventeen methods... */
}
```

## The driver

`driver.call(toolName, args)` performs one raw tool round-trip against your
server (spawned by the harness from `--server`) and returns
`{ text }` — the joined text output of the call. Every call counts as one
turn on the scorecard, including re-snapshots and retries.

## The seventeen methods

Return shapes are normative. Where a method cannot honor its contract, throw
`Error` with a human-readable message — the harness records it as the task's
failure note.

### Observation

```js
async snapshot({ diffOnly = false } = {})
```
Returns an array of visible interactive elements:
`{ index: number, tag: string, text: string, x, y, width, height }`.
- `index` is the handle every acting method takes. Indices are only valid
  until the DOM changes; tasks re-snapshot when they need fresh handles.
- `text` is the element's visible label (button text, link text, input
  placeholder). Empty text is fine.
- Coordinates are viewport-space; the harness uses them for nothing except
  reporting — acting goes through your tool.
- `diffOnly` is an optional efficiency knob (return only what changed since
  the last call). Return the full list when you ignore it.

```js
async extract(spec)   // page-data collection, e.g. tables
async network(since)  // requests observed since a timestamp (ms epoch)
```
`network` returns `[{ ts, method, status, url }]` sorted by time; tasks use it
to correlate UI actions with requests (t16). If your tool cannot observe
network traffic, throw — t16 then fails honestly.

### Acting

```js
async click(index)          // mouse click on the indexed element
async hover(index)          // hover state (must fire real mouseover/out)
async type(index, text)     // focus and type; must fire input events
async clear(index)          // focus and empty the field (select-all + delete
                            //   or the tool's native clear — as a user would)
async press(key)            // a keyboard key ("Enter", "Escape", …)
async scroll(dir, notches)  // "up" | "down"; notches is a rough magnitude
async select(index, value)  // pick an <option> by value on the indexed <select>
```
Clicks must be real interaction (your tool's own trusted path), not JS
`element.click()` on arbitrary elements — hover menus (t13) and decoy swaps
(t18) are built to defeat shortcuts.

### Files and evaluation

```js
async upload(index, paths)  // real files from disk into the indexed file input
async evaluate(expression)  // run JS in the page, return a JSON-able result
```
`upload` must make the browser read the files from disk (the harness verifies
byte-exact sha256 server-side, so synthetic blobs fail). `evaluate` is for
**reading state only** — a task's delivered payload must travel through the
page's own controls. Adapter review treats endpoint-hits via evaluate as
disqualifying.

### Waits and navigation

```js
async waitSettled()              // resolve when the page is quiet
async awaitCondition(spec)       // harness polling primitive
async navigate(url)              // drive the attached tab to a URL
async tabs()                     // [{ targetId, title, url }]
async switchTab(targetId)        // attach the operator to another tab
```
`awaitCondition(spec)` currently means `spec === "page"`: wait until
`document.readyState === "complete"` and the body has content, up to your
practical timeout. Tasks tolerate any sane implementation.

## Optional conveniences

The reference adapter's signatures carry extra knobs — `humanize` on
click/type/hover, `diffOnly` on snapshot. Those belong to that adapter, not
the contract; your adapter may ignore them (the tasks never pass arguments
beyond what the reference adapter's defaults handle).

## Rules

1. No task ids, fixture paths, or expected values anywhere in the file.
2. No hitting fixture endpoints outside the page (the exam checks server
   truth; the only legitimate path to a recorded payload is through the page).
3. The file default-exports the class and exports `metadata`.

## Testing your adapter

```bash
npm run selftest                                    # harness plumbing
npm run bench -- --server "<cmd>" --adapter yours \
  --filter t01-register-basic --label yours-debug   # one task, fast loop
```
