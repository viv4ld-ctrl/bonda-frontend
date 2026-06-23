// Render a .excalidraw scene to a standalone hand-drawn SVG (no browser).
// Uses rough.js — the same sketchy engine Excalidraw uses — via its DOM-free
// generator. Generic: works for any scene built by gen-excalidraw-dfd.mjs.
//
// Run:  node scripts/excalidraw-to-svg.mjs dfd/eigenda-master.excalidraw public/dfd/eigenda-master.svg
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import rough from "roughjs";

const IN = process.argv[2] ?? "dfd/eigenda-master.excalidraw";
const OUT = process.argv[3] ?? "public/dfd/eigenda-master.svg";

const scene = JSON.parse(readFileSync(IN, "utf8"));
const els = scene.elements.filter((e) => !e.isDeleted);
const g = rough.generator();
const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// deterministic seed per element so re-runs are stable
let si = 1;
const ropts = (e, over = {}) => ({
  roughness: 1.2,
  seed: si++,
  stroke: e.strokeColor ?? "#1e1e1e",
  strokeWidth: e.strokeWidth ?? 2,
  ...(e.backgroundColor && e.backgroundColor !== "transparent"
    ? { fill: e.backgroundColor, fillStyle: "solid" }
    : {}),
  ...(e.strokeStyle === "dashed" ? { strokeLineDash: [8, 8] } : {}),
  ...over,
});

const drawableToSvg = (drawable) =>
  g
    .toPaths(drawable)
    .map(
      (p) =>
        `<path d="${p.d}" stroke="${p.stroke}" stroke-width="${p.strokeWidth}" fill="${p.fill || "none"}" ${
          p.fill && p.fill !== "none" ? `fill-style="solid"` : ""
        }/>`,
    )
    .join("");

const byId = Object.fromEntries(els.map((e) => [e.id, e]));

// ── bounds → viewBox ──
let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
for (const e of els) {
  const w = e.width ?? 0;
  const h = e.height ?? 0;
  minX = Math.min(minX, e.x);
  minY = Math.min(minY, e.y);
  maxX = Math.max(maxX, e.x + w);
  maxY = Math.max(maxY, e.y + h);
}
const PAD = 28;
const vbX = minX - PAD;
const vbY = minY - PAD;
const vbW = maxX - minX + PAD * 2;
const vbH = maxY - minY + PAD * 2;

// ── pass 1: shapes + arrows ──
const shapes = [];
for (const e of els) {
  if (e.type === "rectangle") {
    shapes.push(drawableToSvg(g.rectangle(e.x, e.y, e.width, e.height, ropts(e))));
  } else if (e.type === "ellipse") {
    shapes.push(
      drawableToSvg(
        g.ellipse(e.x + e.width / 2, e.y + e.height / 2, e.width, e.height, ropts(e)),
      ),
    );
  } else if (e.type === "diamond") {
    const cx = e.x + e.width / 2;
    const cy = e.y + e.height / 2;
    shapes.push(
      drawableToSvg(
        g.polygon(
          [
            [cx, e.y],
            [e.x + e.width, cy],
            [cx, e.y + e.height],
            [e.x, cy],
          ],
          ropts(e),
        ),
      ),
    );
  } else if (e.type === "arrow") {
    const pts = e.points.map(([dx, dy]) => [e.x + dx, e.y + dy]);
    shapes.push(drawableToSvg(g.linearPath(pts, ropts(e))));
    // arrowhead at the last point
    const n = pts.length;
    const [ax, ay] = pts[n - 1];
    const [bx, by] = pts[n - 2];
    const ang = Math.atan2(ay - by, ax - bx);
    const L = 14;
    const a1 = ang + (Math.PI * 25) / 180;
    const a2 = ang - (Math.PI * 25) / 180;
    const head = g.linearPath(
      [
        [ax - L * Math.cos(a1), ay - L * Math.sin(a1)],
        [ax, ay],
        [ax - L * Math.cos(a2), ay - L * Math.sin(a2)],
      ],
      ropts(e, { strokeLineDash: undefined }),
    );
    shapes.push(drawableToSvg(head));
  }
}

// ── pass 2: text (on top), with white halo for arrow labels ──
const texts = [];
for (const e of els) {
  if (e.type !== "text") continue;
  const lines = String(e.text).split("\n");
  const fs = e.fontSize ?? 16;
  const lh = fs * 1.25;
  const container = e.containerId ? byId[e.containerId] : null;
  let cx, topBaseline, anchor;
  if (container) {
    cx = container.x + container.width / 2;
    const cy = container.y + container.height / 2;
    topBaseline = cy - (lines.length * lh) / 2 + fs * 0.85;
    anchor = "middle";
  } else if (e.textAlign === "left") {
    cx = e.x;
    topBaseline = e.y + fs * 0.95;
    anchor = "start";
  } else {
    cx = e.x + (e.width ?? 0) / 2;
    const cy = e.y + (e.height ?? fs) / 2;
    topBaseline = cy - (lines.length * lh) / 2 + fs * 0.85;
    anchor = "middle";
  }
  // white halo behind floating labels (glyph / edge labels on arrows)
  if (e.backgroundColor === "#ffffff") {
    const maxLineLen = Math.max(...lines.map((l) => l.length));
    const w = maxLineLen * fs * 0.62 + 6;
    const h = lines.length * lh - 2;
    texts.push(
      `<rect x="${cx - w / 2}" y="${topBaseline - fs * 0.7}" width="${w}" height="${h}" fill="#ffffff" fill-opacity="0.82" rx="3"/>`,
    );
  }
  // Title (big text): casual but UPRIGHT/static sans (not a cursive script).
  // Labels (small): keep the handwritten Kalam look the user liked.
  const family =
    fs >= 22
      ? "'Quicksand', 'Trebuchet MS', sans-serif"
      : "Kalam, 'Comic Sans MS', cursive";
  const weight = fs >= 22 ? "700" : "400";
  const tspans = lines
    .map(
      (ln, i) =>
        `<tspan x="${cx}" y="${topBaseline + i * lh}">${esc(ln)}</tspan>`,
    )
    .join("");
  texts.push(
    `<text text-anchor="${anchor}" font-family="${family}" font-weight="${weight}" font-size="${fs}" fill="${e.strokeColor ?? "#1e1e1e"}">${tspans}</text>`,
  );
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${Math.round(vbW)}" height="${Math.round(vbH)}" font-family="Kalam, cursive">
<defs><style>@import url('https://fonts.googleapis.com/css2?family=Quicksand:wght@600;700&amp;family=Kalam:wght@400;700&amp;display=swap');</style></defs>
<rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="#ffffff"/>
${shapes.join("\n")}
${texts.join("\n")}
</svg>`;

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, svg);
console.log(`wrote ${OUT}  (${(svg.length / 1024).toFixed(1)} KB, viewBox ${Math.round(vbW)}×${Math.round(vbH)})`);
