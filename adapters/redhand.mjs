/**
 * Redhand adapter — maps the OperatorBench ToolDriver interface onto
 * redhand-mcp's 20-tool surface (browser_snapshot, browser_click, …).
 *
 * Adapter authors: copy this file's shape. The tasks only ever call the
 * methods below, so this is the entire contract a competitor implements.
 * The metadata export names the tool's author and home — it lands in the
 * scorecard record and the leaderboard's Author column.
 */
import { parseSnapshotLines } from "./parse.mjs";

export const metadata = {
  name: "redhand-mcp",
  author: "theredhacker0345",
  url: "https://github.com/theredhacker0345/redhand",
};


export default class RedhandAdapter {
  constructor(driver) {
    this.driver = driver;
  }

  async snapshot({ diffOnly = false } = {}) {
    const { text } = await this.driver.call("browser_snapshot", diffOnly ? { diffOnly: true } : {});
    return parseSnapshotLines(text);
  }

  async click(index, humanize) {
    const args = { index };
    if (humanize) args.humanize = humanize;
    await this.driver.call("browser_click", args);
  }

  async type(index, text, humanize) {
    const args = { index, text };
    if (humanize) args.humanize = humanize;
    await this.driver.call("browser_type", args);
  }

  /** Empty the field the way a user would: focus, select-all, delete. */
  async clear(index) {
    await this.driver.call("browser_click", { index });
    await this.driver.call("browser_press", { key: "ctrl+a" });
    await this.driver.call("browser_press", { key: "delete" });
  }

  async press(key) {
    await this.driver.call("browser_press", { key });
  }

  async scroll(direction, amount = 3) {
    await this.driver.call("browser_scroll", { direction, amount });
  }

  async select(index, value) {
    await this.driver.call("browser_select", { index, value });
  }

  async hover(index, humanize) {
    const args = { index };
    if (humanize) args.humanize = humanize;
    await this.driver.call("browser_hover", args);
  }

  async upload(index, paths) {
    await this.driver.call("browser_upload", { index, paths });
  }

  async evaluate(expression) {
    const { text } = await this.driver.call("browser_evaluate", { expression });
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  async waitSettled() {
    /* best-effort: a navigation mid-wait surfaces as a tool error — the
       caller's next snapshot reinstalls and proceeds, so swallow it here */
    try {
      await this.driver.call("browser_wait_settled", {});
    } catch {
      /* navigation or timeout — not a task failure */
    }
  }

  async awaitCondition(spec) {
    await this.driver.call("browser_await", spec);
  }

  async navigate(url) {
    /* redhand's navigate is a session-level action reachable via evaluate;
       the harness navigates by calling browser_evaluate with location.href
       through the adapter to stay within the tool surface. */
    await this.driver.call("browser_evaluate", { expression: `location.href = ${JSON.stringify(url)}` });
    await this.driver.call("browser_wait_settled", {});
  }

  async tabs() {
    const { text } = await this.driver.call("browser_tabs", {});
    const tabs = [];
    for (const line of text.split("\n")) {
      const m = /^(\S+) "(.*)" (\S+)$/.exec(line);
      if (m) tabs.push({ targetId: m[1], title: m[2], url: m[3] });
    }
    return tabs;
  }

  async switchTab(targetId) {
    await this.driver.call("browser_switch_tab", { targetId });
  }

  async extract(spec) {
    const { text } = await this.driver.call("browser_extract", spec);
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  async network(since) {
    const { text } = await this.driver.call("browser_network", since === undefined ? {} : { since });
    const entries = [];
    for (const line of text.split("\n")) {
      const m = /^(\d+) (GET|POST|PUT|PATCH|DELETE) (\d+|\.\.\.) (\S+)$/.exec(line);
      if (m) entries.push({ ts: Number(m[1]), method: m[2], status: m[3], url: m[4] });
    }
    return entries;
  }
}
