#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { startFixtureServer } from "./server.mjs";
import { expectedData, makePngBytes, sleep, tasks, waitUntil, writeTmpFile } from "./tasks.mjs";
import { McpDriver } from "./driver.mjs";
import { parseSnapshotLines } from "./adapters/parse.mjs";

/**
 * OperatorBench runner.
 *
 *   node run.mjs --server "<command>" --adapter <name> --label <name> [flags]
 *
 * Boots the fixture origins, connects to the server under test over stdio,
 * runs every task in a fresh page state, verifies each against server
 * truth, and prints a scorecard. Results are written to
 * results/<label>.json plus an immutable copy under results/archive/.
 *
 *   node run.mjs --selftest
 * verifies the harness itself without any browser: fixture pages render,
 * the state endpoints record and reset, the snapshot parser handles the
 * rendered format, and every task is registered with a goal.
 *
 * Flags:
 *   --server "<cmd>"        command to spawn (or a JSON argv array)
 *   --adapter <name>        adapters/<name>.mjs (default: redhand, the reference)
 *   --label <name>          scorecard label ([a-z0-9-])
 *   --runner <name>         who produced this record: "author" | "ci" (default author)
 *   --server-version <v>    version string of the server under test (recommended)
 *   --nonce <hex>           replay a published run's fixture generation
 *   --bench-version <v>     override the derived bench version
 *   --filter <task-id>      run a single task
 *   --env.KEY=VAL           env vars for the server process (repeatable)
 *   --report-md <file>      also write a Markdown per-task table
 *   --json                  machine-readable scorecard to stdout, exit 0 always
 *   --selftest              harness self-check, no browser
 */

const here = path.dirname(fileURLToPath(import.meta.url));
const SELFTEST = process.argv.includes("--selftest");
const JSON_OUT = process.argv.includes("--json");
const PKG = JSON.parse(fs.readFileSync(path.join(here, "package.json"), "utf8"));
const BENCH_VERSION = `v${PKG.version}`;

function usage() {
  console.log(`usage: node run.mjs --server "<command>" --adapter <name> --label <name> [flags]

  --server "<cmd>"       server under test, spawned over stdio (or a JSON argv array)
  --adapter <name>       adapters/<name>.mjs; "redhand" is the reference adapter
  --label <name>         scorecard label: [a-z0-9-] (e.g. my-server)
  --runner <name>        record provenance: author | ci
  --server-version <v>   version of the server under test
  --nonce <hex>          replay a published run's fixture generation
  --filter <task-id>     run one task (e.g. t08-iframe-same-origin)
  --env.KEY=VAL          env for the server process (repeatable)
  --report-md <file>     also write a Markdown per-task table
  --json                 scorecard JSON to stdout, always exit 0
  --selftest             harness self-check (no browser)`);
}

function argOf(flag) {
  const i = process.argv.indexOf(flag);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : undefined;
}

/** Best-effort short commit of the harness itself — provenance for the record. */
function gitShortSha() {
  try {
    return execSync("git rev-parse --short HEAD", { cwd: here }).toString().trim();
  } catch {
    return null;
  }
}

async function main() {
  if (SELFTEST) {
    const ok = await selftest();
    process.exit(ok ? 0 : 1);
  }

  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    usage();
    process.exit(0);
  }

  const serverRaw = argOf("--server");
  if (!serverRaw) {
    usage();
    console.error("\nerror: --server is required (the command to spawn for the server under test)");
    process.exit(2);
  }
  let serverCmd;
  try {
    serverCmd = serverRaw.trimStart().startsWith("[") ? JSON.parse(serverRaw) : serverRaw.split(" ").filter(Boolean);
  } catch {
    console.error("error: --server JSON argv must be a valid JSON array of strings");
    process.exit(2);
  }
  if (!Array.isArray(serverCmd) || serverCmd.some((p) => typeof p !== "string") || serverCmd.length === 0) {
    console.error("error: --server must be a command string or a JSON array of strings");
    process.exit(2);
  }
  const label = argOf("--label") ?? path.basename(serverCmd.at(-1) ?? "server", ".js");
  if (!/^[a-z0-9][a-z0-9-]*$/.test(label)) {
    console.error(`error: --label "${label}" must match [a-z0-9-] (it names the results file)`);
    process.exit(2);
  }
  const filter = argOf("--filter");
  const adapterName = argOf("--adapter") ?? "redhand";
  if (!/^[a-z0-9][a-z0-9-]*$/.test(adapterName)) {
    console.error(`error: --adapter "${adapterName}" must match [a-z0-9-]`);
    process.exit(2);
  }
  const adapterMod = await import(`./adapters/${adapterName}.mjs`);
  const AdapterClass = adapterMod.default;
  if (typeof AdapterClass !== "function") {
    throw new Error(`adapter "${adapterName}" must default-export an adapter class`);
  }
  const adapterMeta = adapterMod.metadata ?? null;
  if (adapterMeta !== null && typeof adapterMeta !== "object") {
    throw new Error(`adapter "${adapterName}": metadata must be an object ({ name, author, url, version })`);
  }
  const runner = argOf("--runner") ?? "author";
  if (!["author", "ci"].includes(runner)) {
    console.error(`error: --runner "${runner}" must be "author" or "ci"`);
    process.exit(2);
  }
  const serverVersion = argOf("--server-version") ?? null;
  const env = {};
  for (const raw of process.argv.filter((a) => a.startsWith("--env."))) {
    const pair = raw.slice("--env.".length);
    const eq = pair.indexOf("=");
    if (eq > 0) env[pair.slice(0, eq)] = pair.slice(eq + 1);
  }

  const nonceArg = argOf("--nonce");
  if (nonceArg !== undefined && !/^[0-9a-f]{6,16}$/.test(nonceArg)) {
    console.error(`error: --nonce "${nonceArg}" must be 6-16 hex chars`);
    process.exit(2);
  }
  const nonce = nonceArg ?? crypto.randomBytes(4).toString("hex");
  const benchVersion = argOf("--bench-version") ?? BENCH_VERSION;
  const fixture = await startFixtureServer({ nonce, port: 8791, framePort: 8792 });
  const driver = new McpDriver(serverCmd, { label, env });

  /* Tab hygiene: the bench browser is long-lived, so tabs from earlier runs
   * would pollute multi-tab tasks (stale lookalike tabs). Keep exactly one
     page target via the DevTools HTTP endpoint before the run starts. */
  if (env.REDHAND_CDP_PORT) {
    try {
      const base = `http://127.0.0.1:${env.REDHAND_CDP_PORT}`;
      const pages = async () => (await fetch(`${base}/json/list`).then((r) => r.json())).filter((t) => t.type === "page");
      for (const t of (await pages()).slice(1)) {
        await fetch(`${base}/json/close/${t.id}`).catch(() => undefined);
      }
      /* wait until the closes settled: attaching to a target that is mid-close
         is the kind of race that flakes the first task of a run */
      for (let i = 0; i < 20 && (await pages()).length !== 1; i++) await sleep(150);
      await sleep(400);
    } catch {
      /* no CDP browser reachable — bridge mode or browser not up yet */
    }
  }

  const selected = tasks.filter((t) => !filter || t.id === filter);
  const results = [];

  try {
    await driver.start();
    for (const task of selected) {
      await fetch(`${fixture.urls.main}/reset`, { method: "POST" });
      const adapter = new AdapterClass(driver);
      const started = Date.now();
      const baseTurns = driver.turns;
      const baseBytes = driver.bytes;
      let outcome;
      try {
        const ctx = buildContext(adapter, fixture, nonce);
        outcome = await withTimeout(task.run(ctx), 120_000, "task exceeded 120s");
      } catch (err) {
        outcome = { pass: false, note: `harness/task error: ${truncate(String(err?.message ?? err), 300)}` };
      }
      results.push({
        id: task.id,
        title: task.title,
        goal: task.goal,
        pass: outcome.pass === true,
        note: outcome.note ?? "",
        turns: driver.turns - baseTurns,
        bytes: driver.bytes - baseBytes,
        elapsedMs: Date.now() - started,
      });
      const mark = outcome.pass === true ? "PASS" : "FAIL";
      console.log(`[${mark}] ${task.id} — ${task.title} (${driver.turns - baseTurns} turns, ${((driver.bytes - baseBytes) / 1000).toFixed(1)}kB out, ${((Date.now() - started) / 1000).toFixed(1)}s)${outcome.note ? `\n       ${outcome.note}` : ""}`);
    }
  } finally {
    await driver.stop().catch(() => undefined);
    await fixture.close().catch(() => undefined);
  }

  printScorecard(label, results);
  const outDir = path.join(here, "results");
  fs.mkdirSync(path.join(outDir, "archive"), { recursive: true });
  const summary = {
    label,
    server: serverCmd.join(" "),
    serverVersion,
    adapter: adapterName,
    author: adapterMeta?.author ?? null,
    adapterUrl: adapterMeta?.url ?? null,
    runner,
    harnessCommit: gitShortSha(),
    env,
    benchVersion,
    nonce,
    at: new Date().toISOString(),
    results,
  };
  const file = path.join(outDir, `${label}.json`);
  fs.writeFileSync(file, JSON.stringify(summary, null, 2));
  const day = new Date().toISOString().slice(0, 10);
  const archive = path.join(outDir, "archive", `${label}-${benchVersion}-${day}-${nonce}.json`);
  fs.writeFileSync(archive, JSON.stringify(summary, null, 2));
  console.log(`\nresults written to ${path.relative(process.cwd(), file)}`);
  console.log(`archived as ${path.relative(process.cwd(), archive)}`);
  const reportTo = argOf("--report-md");
  if (reportTo) {
    fs.writeFileSync(reportTo, markdownReport(label, results));
    console.log(`markdown table written to ${reportTo}`);
  }
  if (!JSON_OUT) process.exit(results.every((r) => r.pass) ? 0 : 2);
}

function buildContext(adapter, fixture, nonce) {
  const tmpFiles = [];
  return {
    adapter,
    urls: fixture.urls,
    nonce,
    state: () => fixture.state.truth(),
    expected: expectedData(nonce),
    get expectedRows() {
      return expectedData(nonce).rows;
    },
    get expectedShipment() {
      return expectedData(nonce).shipment;
    },
    get expectedFeedItem() {
      return expectedData(nonce).feedItem;
    },
    tmpFile(prefix, bytes) {
      const file = writeTmpFile(prefix, bytes);
      tmpFiles.push(file);
      return file;
    },
    pngBytes: makePngBytes(nonce),
    async goto(url) {
      await adapter.navigate(url);
      /* wait for THIS page — the previous task's page is also complete and
         quiet, which is exactly how a cross-task race looks from here */
      const marker = new URL(url).pathname;
      await waitUntil(adapter, `location.pathname === ${JSON.stringify(marker)} && document.readyState === 'complete' && !!document.body && document.body.children.length > 1`, 20_000);
    },
  };
}

/** Markdown table for results/RESULTS.md — paste-ready, no spin. */
function markdownReport(label, results) {
  const passed = results.filter((r) => r.pass).length;
  const head = [
    `## ${label}`,
    "",
    "| task | result | turns | output | time |",
    "|---|---|---|---|---|",
  ];
  const rows = results.map((r) =>
    `| ${r.id} | ${r.pass ? "pass" : `fail${r.note ? ` — ${r.note.replace(/\|/g, "/")}` : ""}`} | ${r.turns} | ${(r.bytes / 1000).toFixed(1)}kB | ${(r.elapsedMs / 1000).toFixed(1)}s |`);
  const tail = ["", `**${passed}/${results.length} passed**`];
  return [...head, ...rows, ...tail].join("\n") + "\n";
}

function withTimeout(promise, ms, message) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(message)), ms)),
  ]);
}

function truncate(s, n) {
  return s.length > n ? `${s.slice(0, n)}…` : s;
}

function printScorecard(label, results) {
  const passed = results.filter((r) => r.pass);
  const turns = results.reduce((s, r) => s + r.turns, 0);
  const secs = results.reduce((s, r) => s + r.elapsedMs, 0) / 1000;
  const bytes = results.reduce((s, r) => s + r.bytes, 0);
  console.log(`\n== OPERATORBENCH: ${label} ==`);
  console.log(`tasks ${passed.length}/${results.length} · turns ${turns} · output ${(bytes / 1000).toFixed(1)}kB · wall ${secs.toFixed(1)}s`);
  for (const r of results) {
    console.log(`${r.pass ? " ✓" : " ✗"} ${r.id}${r.pass ? "" : ` — ${truncate(r.note, 120)}`}`);
  }
}

/* ------------------------------------------------------------------ */
/* Harness selftest — the bench verifying its own plumbing.            */
/* ------------------------------------------------------------------ */

async function selftest() {
  console.log("== OperatorBench selftest ==");
  let failures = 0;
  const check = (name, ok, note = "") => {
    console.log(`${ok ? " ✓" : " ✗"} ${name}${ok ? "" : ` — ${note}`}`);
    if (!ok) failures += 1;
  };

  /* 1. every task registered properly */
  for (const t of tasks) {
    check(`task ${t.id} registered`, typeof t.id === "string" && typeof t.goal === "string" && t.goal.length > 20 && typeof t.run === "function");
  }

  /* 2. snapshot parser against the documented render format */
  const parsed = parseSnapshotLines(
    '1 <button [role=button]> "Sign in" rect=(10.00,20.00,90.00,30.00)\n' +
      '2 <input> "you@example.com" rect=(10.00,70.00,220.00,28.00) (frame)\n' +
      '3 <select>  rect=(0.00,0.00,10.00,10.00)',
  );
  check("parser: count", parsed.length === 3, JSON.stringify(parsed));
  check("parser: index/tag", parsed[0]?.index === 1 && parsed[0]?.tag === "button");
  check("parser: text", parsed[1]?.text === "you@example.com");
  check("parser: bare line (no text)", parsed[2]?.tag === "select");

  /* 3. fixture server: pages render, state records, reset clears */
  const nonce = crypto.randomBytes(4).toString("hex");
  const fixture = await startFixtureServer({ nonce });
  try {
    for (const id of Object.keys((await import("./pages.mjs")).pages)) {
      const onFrameOrigin = id === "frame-form" || id === "cross-frame-form" || id === "nested-frames";
      const url = onFrameOrigin ? `${fixture.urls.frames}/frame/${id}` : `${fixture.urls.main}/task/${id}`;
      const res = await fetch(url);
      const body = await res.text();
      check(`page ${id} renders`, res.status === 200 && body.includes("<!doctype html>") && body.includes("function post"), `status ${res.status} or missing post helper`);
    }
    const post = (url, data) =>
      fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
    await post(`${fixture.urls.main}/api/register`, { name: "selftest", nonce });
    await post(`${fixture.urls.main}/api/answer`, { question: "q", answer: "a" });
    await post(`${fixture.urls.frames}/frame/register`, { partner: "p" });
    let truth = (await (await fetch(`${fixture.urls.main}/state`)).json());
    check("state records across origins", truth.registrations.length === 1 && truth.answers.length === 1 && truth.frameClicks.length === 1);
    await post(`${fixture.urls.main}/reset`, {});
    truth = (await (await fetch(`${fixture.urls.main}/state`)).json());
    check("reset clears state", truth.registrations.length === 0 && truth.answers.length === 0);

    /* 4. expected data matches what pages render (same generators) */
    const { expectedData } = await import("./tasks.mjs");
    const data = expectedData(nonce);
    check("expected shipment exists", data.shipment !== undefined && data.shipment.qty > 400);
    check("expected feed item exists", data.feedItem !== undefined && data.feedItem.title.startsWith("beacon-"));
    const lisbonHeavy = (await import("./pages.mjs")).warehouseFor(nonce).filter((d) => d.city === "Lisbon" && d.qty > 400);
    check("exactly one qualifying Lisbon row", lisbonHeavy.length === 1, JSON.stringify(lisbonHeavy));
  } finally {
    await fixture.close();
  }

  console.log(failures === 0 ? "\nselftest: all green" : `\nselftest: ${failures} failure(s)`);
  return failures === 0;
}

main().catch((err) => {
  console.error(`operatorbench: ${err?.stack ?? err}`);
  process.exit(1);
});
