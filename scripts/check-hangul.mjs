#!/usr/bin/env node
/**
 * check-hangul.mjs — fail if Korean (Hangul) leaks into user-facing render code.
 *
 * Korean belongs in messages/ko.json. Hardcoded Hangul in components renders on
 * the EN locale too (the "시나리오 11건" leak that shipped on the English Threat
 * tab). This gate scans the render layer, strips dev comments (Korean comments
 * are fine — they don't render), and fails on any remaining Hangul so EN users
 * never see Korean again. Run via `npm run check:i18n` (wire into CI).
 *
 * ALLOW lists the large DFD threat-analysis data files, which are authored
 * Korean *content* pending a proper translation pass (tracked separately) —
 * not an accidental leak.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOTS = ["components", "app", "lib"];
const EXTS = [".ts", ".tsx"];
// EN-only: nothing should carry Korean any more, so nothing is allow-listed —
// any Hangul found in render code is now treated as a leak.
const ALLOW = new Set([]);
const HANGUL = /[가-힣]/;

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    if (name === "node_modules" || name === ".next" || name === ".git") continue;
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, out);
    else if (EXTS.some((e) => p.endsWith(e))) out.push(p);
  }
  return out;
}

// Remove block comments (/* */ and the JSX {/* */} form) and line comments so
// Korean *comments* don't trip the gate — only rendered text/strings count.
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

const offenders = [];
for (const root of ROOTS) {
  for (const file of walk(root)) {
    const rel = relative(process.cwd(), file);
    if (ALLOW.has(rel)) continue;
    stripComments(readFileSync(file, "utf8"))
      .split("\n")
      .forEach((line, i) => {
        if (HANGUL.test(line)) {
          offenders.push(`  ${rel}:${i + 1}  ${line.trim().slice(0, 90)}`);
        }
      });
  }
}

if (offenders.length) {
  console.error(
    `✗ Hangul leaked into render code (move it to messages/ko.json):\n${offenders.join("\n")}\n` +
      `\n${offenders.length} line(s). If a file is authored Korean content, add it to ALLOW in scripts/check-hangul.mjs.`,
  );
  process.exit(1);
}
console.log("✓ check:i18n — no Hangul leaks in render code");
