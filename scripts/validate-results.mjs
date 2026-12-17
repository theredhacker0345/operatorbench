#!/usr/bin/env node
/**
 * Validate every results/*.json in the repo against the record schema.
 * CI runs this so a malformed or hand-edited scorecard cannot merge quietly.
 * Schema doc: results/README.md
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { tasks } from "../tasks.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const resultsDir = path.join(here, "..", "results");
const taskIds = new Set(tasks.map((t) => t.id));
const benchVersion = `v${JSON.parse(fs.readFileSync(path.join(here, "..", "package.json"), "utf8")).version}`;

const failures = [];
const files = fs.readdirSync(resultsDir).filter((f) => f.endsWith(".json"));

for (const name of files) {
  const file = path.join(resultsDir, name);
  let rec;
  try {
    rec = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (err) {
    failures.push(`${name}: not valid JSON (${err.message})`);
    continue;
  }
  const bad = (msg) => failures.push(`${name}: ${msg}`);

  for (const key of ["label", "server", "benchVersion", "nonce", "at", "results"]) {
    if (rec[key] === undefined) bad(`missing field "${key}"`);
  }
  if (rec.label && !/^[a-z0-9][a-z0-9-]*$/.test(rec.label)) bad(`label "${rec.label}" is not [a-z0-9-]`);
  if (rec.label && rec.label + ".json" !== name) bad(`label "${rec.label}" does not match file name "${name}"`);
  if (rec.nonce !== undefined && !/^[0-9a-f]{6,16}$/.test(rec.nonce)) bad(`nonce "${rec.nonce}" is not 6-16 hex chars`);
  if (rec.benchVersion !== undefined && !/^v\d+\.\d+\.\d+$/.test(rec.benchVersion)) bad(`benchVersion "${rec.benchVersion}" is not semver-prefixed`);
  if (rec.server && /(?:[A-Za-z]:[\\/]|\/home\/|\/Users\/)/.test(rec.server)) bad(`server command contains a machine-local absolute path — records must be reproducible from public commands`);
  if (rec.adapter && !/^[a-z0-9][a-z0-9-]*$/.test(rec.adapter)) bad(`adapter "${rec.adapter}" is not [a-z0-9-]`);
  if (rec.runner && !["author", "ci"].includes(rec.runner)) bad(`runner "${rec.runner}" is neither author nor ci`);
  if (Array.isArray(rec.results)) {
    if (rec.results.length !== tasks.length) bad(`${rec.results.length} task rows, expected ${tasks.length}`);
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

console.log(`validated ${files.length} scorecard(s) against bench ${benchVersion}`);
if (failures.length) {
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log("all scorecards valid");
