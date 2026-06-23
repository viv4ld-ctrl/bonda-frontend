// Re-import positions from drawio file back into lib/eigenda-dfd-data.ts.
// ONLY touches `position`, `width`, `height` of nodes and trust boundaries
// (edges have no positional data in our schema). Everything else in the
// TS file — labels, threats, ordering, comments — is preserved exactly.
//
// Run:  npx -y tsx scripts/drawio-to-dfd-positions.ts [path/to/eigenda_dfd.drawio]
//       defaults to ./eigenda_dfd.drawio
import { readFileSync, writeFileSync } from "node:fs";

const DRAWIO = process.argv[2] ?? "./eigenda_dfd.drawio";
const TS = `${import.meta.dirname}/../lib/eigenda-dfd-data.ts`;

const drawio = readFileSync(DRAWIO, "utf8");

// Parse each mxCell with our id pattern: "<diagramId>::n::<nodeId>" or "::tb::"
type Geom = { x: number; y: number; w: number; h: number };
const nodePos = new Map<string, Geom>(); // diagramId+nodeId -> geom
const tbPos = new Map<string, Geom>();

const cellRe = /<mxCell\s+id="([^"]+)"[^>]*>\s*<mxGeometry\s+x="([-\d.]+)"\s+y="([-\d.]+)"\s+width="([\d.]+)"\s+height="([\d.]+)"/g;
let m: RegExpExecArray | null;
while ((m = cellRe.exec(drawio))) {
  const [, id, x, y, w, h] = m;
  const parts = id.split("::");
  if (parts.length !== 3) continue;
  const [diagId, kind, innerId] = parts;
  const key = `${diagId}::${innerId}`;
  const geom = { x: Math.round(+x), y: Math.round(+y), w: Math.round(+w), h: Math.round(+h) };
  if (kind === "n") nodePos.set(key, geom);
  else if (kind === "tb") tbPos.set(key, geom);
}

console.log(`parsed ${nodePos.size} nodes, ${tbPos.size} trust boundaries from drawio`);

// Walk TS file diagram-by-diagram. Track current diagram id via `id: "..."`.
let ts = readFileSync(TS, "utf8");
const diagIdRe = /^\s+id:\s*"([^"]+)",\s*$/gm;
const diagSpans: { id: string; start: number; end: number }[] = [];
const diagMatches: { id: string; idx: number }[] = [];
{
  let mm: RegExpExecArray | null;
  while ((mm = diagIdRe.exec(ts))) diagMatches.push({ id: mm[1], idx: mm.index });
}
// Map only known DFD diagram ids
const dfdIds = new Set<string>();
for (const k of nodePos.keys()) dfdIds.add(k.split("::")[0]);
for (const k of tbPos.keys()) dfdIds.add(k.split("::")[0]);
const sorted = diagMatches.filter((d) => dfdIds.has(d.id)).sort((a, b) => a.idx - b.idx);
for (let i = 0; i < sorted.length; i++) {
  diagSpans.push({
    id: sorted[i].id,
    start: sorted[i].idx,
    end: i + 1 < sorted.length ? sorted[i + 1].idx : ts.length,
  });
}

function rewriteSpan(span: string, diagId: string): { out: string; changed: number } {
  let out = span;
  let changed = 0;
  // node line:  { id: "P3", type: "process", label: ..., position: { x: NN, y: NN }, width: NN, height: NN, ...
  const nodeLineRe = /(\{\s*id:\s*")([^"]+)("[^}]*?position:\s*\{\s*x:\s*)(-?\d+(?:\.\d+)?)(,\s*y:\s*)(-?\d+(?:\.\d+)?)(\s*\}\s*,\s*width:\s*)(\d+(?:\.\d+)?)(\s*,\s*height:\s*)(\d+(?:\.\d+)?)/g;
  out = out.replace(nodeLineRe, (full, p1, nid, p3, _x, p5, _y, p7, _w, p9, _h) => {
    const key = `${diagId}::${nid}`;
    const g = nodePos.get(key);
    if (!g) return full;
    changed++;
    return `${p1}${nid}${p3}${g.x}${p5}${g.y}${p7}${g.w}${p9}${g.h}`;
  });
  // trust boundary line: { id: "TB0", label: "...", color: "#...", position: { x: NN, y: NN }, width: NN, height: NN
  const tbLineRe = /(\{\s*id:\s*")([^"]+)("[^}]*?position:\s*\{\s*x:\s*)(-?\d+(?:\.\d+)?)(,\s*y:\s*)(-?\d+(?:\.\d+)?)(\s*\}\s*,\s*width:\s*)(\d+(?:\.\d+)?)(\s*,\s*height:\s*)(\d+(?:\.\d+)?)/g;
  // (same regex catches TBs too; we already updated nodes — TB ids start with "TB"
  // so this is fine because the second pass for the same key returns the same string)
  out = out.replace(tbLineRe, (full, p1, nid, p3, _x, p5, _y, p7, _w, p9, _h) => {
    const key = `${diagId}::${nid}`;
    const g = tbPos.get(key);
    if (!g) return full;
    changed++;
    return `${p1}${nid}${p3}${g.x}${p5}${g.y}${p7}${g.w}${p9}${g.h}`;
  });
  return { out, changed };
}

let totalChanged = 0;
// Apply spans from end → start so indices stay valid.
diagSpans.sort((a, b) => b.start - a.start);
for (const s of diagSpans) {
  const before = ts.slice(0, s.start);
  const middle = ts.slice(s.start, s.end);
  const after = ts.slice(s.end);
  const r = rewriteSpan(middle, s.id);
  totalChanged += r.changed;
  ts = before + r.out + after;
  console.log(`  ${s.id}: ${r.changed} cell(s) updated`);
}

writeFileSync(TS, ts);
console.log(`patched ${TS} — total ${totalChanged} cell(s) updated`);
