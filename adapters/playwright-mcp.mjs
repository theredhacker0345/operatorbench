/**
 * Playwright MCP adapter — maps the OperatorBench ToolDriver interface onto
 * microsoft/playwright-mcp (accessibility-tree snapshots with [ref] handles,
 * browser_click / browser_type / browser_select_option / browser_hover /
 * browser_press_key / browser_evaluate / browser_file_upload /
 * browser_navigate / browser_tabs / browser_network_requests).
 *
 * Surface notes — what this adapter bridges, and why (all reads, no acting
 * outside the tool surface):
 * - The a11y snapshot carries roles and accessible names but not HTML tags;
 *   <input type=file> renders as `button "Choose File"`. One
 *   `browser_evaluate` inventory after each snapshot restores the contract's
 *   tag field (input / textarea / select) by matching accessible names.
 * - This version has no scroll tool; scroll maps to window.scrollBy through
 *   browser_evaluate (deterministic px per notch).
 * - browser_network_requests has no timestamps; the adapter keeps a seen-set
 *   and stamps newly observed entries with the observation time, so
 *   network(since) returns requests first observed after `since`. Identical
 *   repeated requests dedupe to their first observation.
 * - waitSettled maps to browser_wait_for(time: 1) — this server exposes no
 *   mutation-quiet primitive.
 * - browser_file_upload requires the chooser modal state: upload() clicks the
 *   input first, then hands the paths to browser_file_upload.
 *
 * Server command used for scoring (fixture files live in the OS temp dir):
 *   node node_modules/@playwright/mcp/cli.js --headless --browser chromium
 *     --allow-unrestricted-file-access --output-dir <dir>
 */

export const metadata = {
  name: "playwright-mcp",
  author: "microsoft",
  url: "https://github.com/microsoft/playwright-mcp",
};

/* Roles that map to interactive elements; everything else (generic, text,
   heading, paragraph, …) is noise for the contract's element list. */
const INTERACTIVE = new Set([
  "button", "link", "textbox", "combobox", "checkbox", "radio", "searchbox",
  "spinbutton", "switch", "slider", "menuitem", "menuitemcheckbox",
  "menuitemradio", "tab", "option", "treeitem",
]);

/** Default tag per a11y role; ambiguous roles get corrected via inventory. */
const ROLE_TAG = {
  button: "button",
  link: "a",
  textbox: "input",
  searchbox: "input",
  spinbutton: "input",
  checkbox: "input",
  radio: "input",
  switch: "input",
  combobox: "select",
  menuitem: "button",
  menuitemcheckbox: "button",
  menuitemradio: "button",
  tab: "button",
  treeitem: "button",
  option: "option",
  slider: "input",
};

const SNAPSHOT_LINE =
  /^\s*-\s+(?:(button|link|textbox|combobox|checkbox|radio|searchbox|spinbutton|switch|slider|menuitem|menuitemcheckbox|menuitemradio|tab|option|treeitem)\s+)?(?:"((?:[^"\\]|\\.)*)"|(img|generic|text|heading|paragraph|code|list|listitem|region|navigation|main|banner|contentinfo|form|figure|table|cell|row|columnheader|status|alert|dialog|tooltip|group|article|complementary|separator|link\b)?)\s*(.*)$/;

const NETWORK_LINE = /^\s*\d+\.\s*\[([A-Z]+)\]\s*(\S+)(?:\s*=>\s*\[(\d+)\])?/;

export default class PlaywrightMcpAdapter {
  constructor(driver) {
    this.driver = driver;
    /** Parallel array to the last snapshot: index-1 → [ref] handle. */
    this.refs = [];
    /** Requests already logged, keyed method|url|status. */
    this.seen = new Set();
    this.log = [];
  }

  /* ---------- observation ---------- */

  async snapshot() {
    const { text } = await this.driver.call("browser_snapshot", {});
    const entries = this.parseSnapshot(text);
    await this.correctTags(entries);
    this.refs = entries.map((e) => e.ref);
    return entries.map((e, i) => ({
      index: i + 1,
      tag: e.tag,
      role: e.role,
      text: e.text,
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    }));
  }

  /** Parse playwright's a11y YAML-ish tree into interactive element records. */
  parseSnapshot(raw) {
    const entries = [];
    for (const line of raw.split("\n")) {
      if (!line.includes("[ref=")) continue;
      const m = SNAPSHOT_LINE.exec(line);
      if (!m) continue;
      const role = m[1] ?? m[3] ?? "";
      if (!INTERACTIVE.has(role)) continue;
      const ref = /\[ref=([^\]]+)\]/.exec(line)?.[1];
      if (!ref) continue;
      entries.push({ role, text: m[2] ?? "", ref, tag: ROLE_TAG[role] ?? role });
    }
    return entries;
  }

  /**
   * The a11y tree cannot express HTML tags: a file input is `button "Choose
   * File"`, a textarea is `textbox`. One evaluate inventory (reads only)
   * corrects the ambiguous roles by accessible-name match.
   */
  async correctTags(entries) {
    const needsTags = entries.some((e) => e.role === "button" || e.role === "textbox");
    if (!needsTags) return;
    const inventory = (await this.evaluate(
      `(() => {
        const nm = (el) => {
          const aria = el.getAttribute('aria-label');
          if (aria) return aria;
          const label = el.labels && el.labels[0] ? el.labels[0].innerText.trim() : '';
          if (label) return label;
          if (el.placeholder) return el.placeholder;
          if (el.tagName === 'INPUT' && el.type === 'file') return 'Choose File';
          return '';
        };
        return [...document.querySelectorAll('input, textarea, select')].map((el) => ({
          tag: el.tagName.toLowerCase(),
          type: el.type ?? '',
          name: nm(el),
        }));
      })()`,
    ));
    const pool = Array.isArray(inventory) ? inventory : [];
    for (const e of entries) {
      if (e.role === "button") {
        const files = pool.filter((x) => x.tag === "input" && x.type === "file" && x.name === e.text);
        if (files.length === 1) e.tag = "input";
      } else if (e.role === "textbox") {
        const areas = pool.filter((x) => x.tag === "textarea" && x.name === e.text);
        if (areas.length === 1) e.tag = "textarea";
      }
    }
  }

  refOf(index) {
    const ref = this.refs[index - 1];
    if (!ref) throw new Error(`no snapshot handle for index ${index} — the snapshot is stale, take a new one`);
    return ref;
  }

  async extract(spec) {
    const limit = Math.min(spec.limit ?? 200, 1000);
    if (typeof spec.selector === "string" && spec.selector.length > 0) {
      const sel = JSON.stringify(spec.selector);
      return this.evaluate(
        `[...document.querySelectorAll(${sel})].slice(0, ${limit}).map((el) => ({ text: el.innerText, tag: el.tagName.toLowerCase() }))`,
      );
    }
    throw new Error("playwright-mcp adapter: extract needs a selector");
  }

  async network(since) {
    const { text } = await this.driver.call("browser_network_requests", {});
    for (const line of text.split("\n")) {
      const m = NETWORK_LINE.exec(line);
      if (!m) continue;
      const key = `${m[1]}|${m[2]}|${m[3] ?? ""}`;
      if (this.seen.has(key)) continue;
      this.seen.add(key);
      this.log.push({ ts: Date.now(), method: m[1], url: m[2], status: m[3] ?? undefined });
    }
    return this.log.filter((e) => since === undefined || e.ts > since);
  }

  /* ---------- acting ---------- */

  async click(index) {
    await this.driver.call("browser_click", { element: `element ${index}`, target: this.refOf(index) });
  }

  async hover(index) {
    await this.driver.call("browser_hover", { element: `element ${index}`, target: this.refOf(index) });
  }

  async type(index, text) {
    await this.driver.call("browser_type", { element: `element ${index}`, target: this.refOf(index), text });
  }

  /** Empty the field: browser_type with an empty string is playwright's fill("")
   *  — a real fill action that clears the value. */
  async clear(index) {
    await this.driver.call("browser_type", { element: `element ${index}`, target: this.refOf(index), text: "" });
  }

  async press(key) {
    await this.driver.call("browser_press_key", { key });
  }

  async scroll(direction, notches = 3) {
    const px = Math.max(1, notches) * 240 * (direction === "up" ? -1 : 1);
    await this.evaluate(`window.scrollBy(0, ${px})`);
  }

  async select(index, value) {
    await this.driver.call("browser_select_option", {
      element: `element ${index}`,
      target: this.refOf(index),
      values: [value],
    });
  }

  /** Click the input to open the chooser modal, then hand over the paths. */
  async upload(index, paths) {
    await this.click(index);
    await this.driver.call("browser_file_upload", { paths });
  }

  /* ---------- waits and navigation ---------- */

  async waitSettled() {
    try {
      await this.driver.call("browser_wait_for", { time: 1 });
    } catch {
      /* navigation mid-wait or timeout — not a task failure */
    }
  }

  async awaitCondition(spec) {
    if (spec !== "page") throw new Error(`playwright-mcp adapter: unsupported awaitCondition ${JSON.stringify(spec)}`);
    const deadline = Date.now() + 15_000;
    for (;;) {
      const ready = await this.evaluate(
        `document.readyState === 'complete' && !!document.body && document.body.children.length > 0`,
      ).catch(() => false);
      if (ready === true) return;
      if (Date.now() >= deadline) throw new Error("page never reached a settled state");
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  async navigate(url) {
    await this.driver.call("browser_navigate", { url });
    this.refs = [];
  }

  async tabs() {
    const { text } = await this.driver.call("browser_tabs", { action: "list" });
    const tabs = [];
    for (const line of text.split("\n")) {
      const m = /^-\s+(\d+):\s*(?:\(current\)\s*)?\[([^\]]*)\]\s*\(([^)]*)\)/.exec(line);
      if (m) tabs.push({ targetId: m[1], title: m[2], url: m[3] });
    }
    return tabs;
  }

  async switchTab(targetId) {
    await this.driver.call("browser_tabs", { action: "select", index: Number(targetId) });
    this.refs = [];
  }

  /* ---------- evaluate ---------- */

  /** Run JS in the page; playwright-mcp wraps the result between markers. */
  async evaluate(expression) {
    const { text } = await this.driver.call("browser_evaluate", { function: `() => (${expression})` });
    const resultBlock = /### Result\n([\s\S]*?)(?:\n### |$)/.exec(text)?.[1];
    const body = (resultBlock ?? text).trim();
    try {
      return JSON.parse(body);
    } catch {
      return body;
    }
  }
}
