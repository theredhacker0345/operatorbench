import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

/**
 * OperatorBench driver.
 *
 * The harness never talks to page internals directly — everything goes
 * through the MCP tool surface of whatever server is under test, via a
 * small ToolDriver interface. The default adapter speaks the redhand tool
 * vocabulary (browser_snapshot, browser_click, …); other server authors
 * supply an adapter mapping THEIR tools onto the same interface. Tasks are
 * written against the interface only, so the scorecard compares
 * capabilities, not vocabulary.
 *
 * Turn counting is the honest cost metric: every tool round-trip counts,
 * including re-snapshots and retries. Adapters live in adapters/ — one per
 * server under test; the tasks never change.
 */

export class ToolCallError extends Error {
  constructor(message, { code, raw } = {}) {
    super(message);
    this.name = "ToolCallError";
    this.code = code ?? "TOOL_ERROR";
    this.raw = raw;
  }
}

export class McpDriver {
  /**
   * @param command argv array for the server under test, e.g.
   *   ["node", "packages/mcp/dist/bin.js"]
   * @param adapter tool-name mapping (defaults to the redhand vocabulary)
   */
  constructor(command, { label = "server", callTimeoutMs = 150_000, env = {} } = {}) {
    this.command = command;
    this.label = label;
    this.callTimeoutMs = callTimeoutMs;
    this.env = env;
    this.turns = 0;
    this.bytes = 0;
    this.client = null;
    this.transport = null;
  }

  async start() {
    const customEnv = {};
    for (const [k, v] of Object.entries(this.env ?? {})) customEnv[k] = v;
    this.transport = new StdioClientTransport({
      command: this.command[0],
      args: this.command.slice(1),
      stderr: "pipe",
      env: { HOME: process.env["HOME"] ?? process.env["USERPROFILE"] ?? "", PATH: process.env["PATH"] ?? "", ...customEnv },
    });
    this.client = new Client({ name: "operatorbench", version: "0.1.0" }, { capabilities: {} });
    await this.client.connect(this.transport, { timeoutMs: 120_000 });
  }

  async stop() {
    try {
      await this.client?.close();
    } catch {
      /* already dead */
    }
  }

  /** Raw MCP call — the only place turns are counted. */
  async call(name, args = {}) {
    this.turns += 1;
    const started = Date.now();
    let result;
    try {
      result = await this.client.callTool({ name, arguments: args }, undefined, { timeout: this.callTimeoutMs, timeoutMs: this.callTimeoutMs });
    } catch (err) {
      const message = String(err?.message ?? err);
      throw new ToolCallError(`${name} failed: ${message}`, { raw: err });
    }
    const text = (result?.content ?? [])
      .filter((c) => typeof c?.text === "string")
      .map((c) => c.text)
      .join("\n");
    /* Output bytes = the context bill the model pays per round-trip.
       Two servers can pass with equal turns while one floods the context. */
    this.bytes += text.length;
    const images = (result?.content ?? []).filter((c) => c?.type === "image").length;
    this.bytes += images * 1200;
    if (result?.isError) {
      throw new ToolCallError(`${name} returned an error: ${text.slice(0, 500)}`, { code: "TOOL_ERROR", raw: text });
    }
    return { text, result, ms: Date.now() - started };
  }

  imageOnly(result) {
    const image = (result?.content ?? []).find((c) => c?.type === "image");
    return image ?? null;
  }
}
