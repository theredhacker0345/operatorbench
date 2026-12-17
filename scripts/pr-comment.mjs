#!/usr/bin/env node
/**
 * Render a results JSON as the PR-comment scorecard: full per-task table with
 * every failure's reason. stdout-only; the bench workflow posts it with gh.
 */
import fs from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("usage: node scripts/pr-comment.mjs results/<label>.json");
  process.exit(2);
}
const rec = JSON.parse(fs.readFileSync(file, "utf8"));
const passed = rec.results.filter((r) => r.pass).length;
const kb = (b) => `${(b / 1000).toFixed(1)} kB`;
const secs = (ms) => `${(ms / 1000).toFixed(1)}s`;
const totalMs = rec.results.reduce((s, r) => s + r.elapsedMs, 0);
const totalBytes = rec.results.reduce((s, r) => s + r.bytes, 0);
const totalTurns = rec.results.reduce((s, r) => s + r.turns, 0);

const lines = [];
lines.push(`## OperatorBench — ${rec.label}: **${passed}/18**`);
lines.push("");
lines.push(`server \`${rec.server}\`${rec.serverVersion ? ` (v${rec.serverVersion.replace(/^v/, "")})` : ""} · adapter \`${rec.adapter}\`${rec.author ? ` · author @${rec.author}` : ""} · runner: **${rec.runner}**`);
lines.push("");
lines.push(`bench ${rec.benchVersion} · nonce \`${rec.nonce}\` · ${totalTurns} turns · ${kb(totalBytes)} output · ${(totalMs / 1000).toFixed(0)}s wall`);
lines.push("");
lines.push("| task | result | turns | output | time |");
lines.push("|---|---|---|---|---|");
for (const r of rec.results) {
  const mark = r.pass ? "✅ pass" : "❌ fail";
  const note = r.pass ? "" : ` — ${r.note ?? "no note"}`;
  lines.push(`| ${r.id} | ${mark}${note} | ${r.turns} | ${kb(r.bytes)} | ${secs(r.elapsedMs)} |`);
}
lines.push("");
lines.push(`<details><summary>What happens next</summary>`);
lines.push("");
lines.push(`- This record was produced by CI on the base repo's harness — only the PR's adapter was overlaid; the exam itself cannot be modified by a PR.`);
lines.push(`- The full log is attached to this workflow run as an artifact.`);
lines.push(`- On review + merge, this scorecard lands in results/ and the leaderboard row follows.`);
lines.push(`</details>`);
console.log(lines.join("\n"));
