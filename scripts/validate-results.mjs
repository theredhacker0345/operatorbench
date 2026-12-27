#!/usr/bin/env node
/**
 * Validate every scorecard under results/ against the record schema and the
 * rules its location implies. CI runs this so a malformed, hand-edited, or
 * misplaced record cannot merge quietly.
 *
 *   results/<label>.json                      the current board: current bench version only
 *   results/archive/                          the immutable copy of every run that reached it
 *   results/legacy/v<version>/                the board of a superseded bench version
 *   results/legacy/unreproducible/            records whose server command is machine-local
 *   results/legacy/unreproducible/partial/    v0.x runs that did not cover every task
 *
 * Layout and schema doc: results/README.md
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { tasks } from "../tasks.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const resultsDir = path.join(here, "..", "results");
const taskIds = new Set(tasks.map((t) => t.id));
const benchVersion = `v${JSON.parse(fs.readFileSync(path.join(here, "..", "package.json"), "utf8")).version}`;

/* A server command nobody else can run makes a record impossible to reproduce. */
const MACHINE_LOCAL = /(?:[A-Za-z]:[\\/]|\/home\/|\/Users\/)/;

/** Relative paths of every JSON file under dir, sorted. */
function jsonFiles(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) jsonFiles(full, base, out);
    else if (entry.name.endsWith(".json")) out.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return out.sort();
}

/** Where a record lives decides which rules apply to it. */
function scopeOf(rel) {
  if (rel.startsWith("legacy/unreproducible/partial/")) return { kind: "partial" };
  if (rel.startsWith("legacy/unreproducible/")) return { kind: "unreproducible" };
  const legacy = /^legacy\/(v\d+\.\d+\.\d+)\//.exec(rel);
  if (legacy) return { kind: "legacy", version: legacy[1] };
  return { kind: "current" };
}

/**
 * A record is `<label>.json`. Its archived copy is
 * `<label>-<benchVersion>-<date>-<nonce>.json`, and the name must state the
 * record's own version and nonce: an archive name that disagrees with its
 * content is a repointed row.
 */
function nameMatches(rel, rec) {
  const stem = rel.slice(rel.lastIndexOf("/") + 1).replace(/\.json$/, "");
  if (stem === rec.label) return true;
  const m = /^(.+)-(v\d+\.\d+\.\d+)-\d{4}-\d{2}-\d{2}-([0-9a-f]{6,16})$/.exec(stem);
  return m !== null && m[1] === rec.label && m[2] === rec.benchVersion && m[3] === rec.nonce;
}

/**
 * A run in which every task died on a harness or tool error (the browser
 * never answered, the server under test crashed) measured nothing. It is void:
 * kept only as v0.x history under `partial/`, rejected anywhere else.
 */
function isVoidRun(rec) {
  return Array.isArray(rec.results) && rec.results.length > 0 &&
    rec.results.every((r) => r.pass === false && /^harness\/task error:/.test(r.note ?? ""));
}

const failures = [];
const counts = { current: 0, legacy: 0, unreproducible: 0, partial: 0 };
const files = jsonFiles(resultsDir);

for (const rel of files) {
  const scope = scopeOf(rel);
  counts[scope.kind] += 1;
  const bad = (msg) => failures.push(`results/${rel}: ${msg}`);
  let rec;
  try {
    rec = JSON.parse(fs.readFileSync(path.join(resultsDir, rel), "utf8"));
  } catch (err) {
    bad(`not valid JSON (${err.message})`);
    continue;
  }

  for (const key of ["label", "server", "benchVersion", "nonce", "at", "results"]) {
    if (rec[key] === undefined) bad(`missing field "${key}"`);
  }
  if (rec.label && !/^[a-z0-9][a-z0-9-]*$/.test(rec.label)) bad(`label "${rec.label}" is not [a-z0-9-]`);
  if (rec.label !== undefined && rec.benchVersion !== undefined && rec.nonce !== undefined && !nameMatches(rel, rec)) {
    bad(`file name "${rel}" does not match label, benchVersion and nonce of the record`);
  }
  if (rec.nonce !== undefined && !/^[0-9a-f]{6,16}$/.test(rec.nonce)) bad(`nonce "${rec.nonce}" is not 6-16 hex chars`);
  if (rec.benchVersion !== undefined && !/^v\d+\.\d+\.\d+$/.test(rec.benchVersion)) bad(`benchVersion "${rec.benchVersion}" is not semver-prefixed`);

  /* bench version against location: one board, one version */
  if (rec.benchVersion !== undefined) {
    if (scope.kind === "current" && rec.benchVersion !== benchVersion) {
      bad(`benchVersion ${rec.benchVersion} is not the current ${benchVersion} — superseded records belong in results/legacy/v${rec.benchVersion.slice(1)}/`);
    }
    if (scope.kind === "legacy" && rec.benchVersion !== scope.version) {
      bad(`benchVersion ${rec.benchVersion} does not match its directory ${scope.version}`);
    }
  }

  /* reproducibility: a machine-local server command is allowed only where it is declared */
  const machineLocal = typeof rec.server === "string" && MACHINE_LOCAL.test(rec.server);
  if (machineLocal && scope.kind !== "unreproducible" && scope.kind !== "partial") {
    bad(`server command contains a machine-local absolute path — records must be reproducible from public commands (or live in results/legacy/unreproducible/)`);
  }
  if (isVoidRun(rec) && scope.kind !== "partial") {
    bad(`every task failed with a harness or tool error — this run is void and belongs in results/legacy/unreproducible/partial/, not on a board`);
  }

  if (rec.adapter !== undefined && !/^[a-z0-9][a-z0-9-]*$/.test(rec.adapter)) bad(`adapter "${rec.adapter}" is not [a-z0-9-]`);
  if (rec.runner !== undefined && !["author", "ci"].includes(rec.runner)) bad(`runner "${rec.runner}" is neither author nor ci`);
  /* a scorecard covers every task; only a v0.x partial run may list fewer */
  if (Array.isArray(rec.results)) {
    if (scope.kind === "partial" ? rec.results.length === 0 : rec.results.length !== tasks.length) {
      bad(`${rec.results.length} task rows, expected ${scope.kind === "partial" ? "at least one" : tasks.length}`);
    }
    for (const r of rec.results) {
      if (!taskIds.has(r.id)) bad(`unknown task id "${r.id}"`);
      if (typeof r.pass !== "boolean") bad(`"${r.id}": pass is not a boolean`);
      if (!Number.isFinite(r.turns) || r.turns < 0) bad(`"${r.id}": turns is not a non-negative number`);
      if (!Number.isFinite(r.bytes) || r.bytes < 0) bad(`"${r.id}": bytes is not a non-negative number`);
      if (!Number.isFinite(r.elapsedMs) || r.elapsedMs < 0) bad(`"${r.id}": elapsedMs is not a non-negative number`);
      if (r.pass === false && typeof r.note !== "string") bad(`"${r.id}": failing rows must carry a note`);
    }
  }
}

console.log(`validated ${files.length} scorecard(s) against bench ${benchVersion} (${counts.current} current, ${counts.legacy} legacy, ${counts.unreproducible} unreproducible, ${counts.partial} partial)`);
if (failures.length) {
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log("all scorecards valid");
