// Export EIGENDA_DFD (lib/eigenda-dfd-data.ts) → .drawio multi-page file.
// Each diagram becomes one drawio page; nodes / trust boundaries / edges
// become individually movable mxCells whose IDs encode their origin so the
// reverse importer can patch them back into the TS source.
//
// Run:  npx -y tsx scripts/dfd-to-drawio.ts
// Out:  ./eigenda_dfd.drawio
import { EIGENDA_DFD } from "../lib/eigenda-dfd-data";
import { writeFileSync } from "node:fs";

const OUT = "./eigenda_dfd.drawio";
const xml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function nodeStyle(n: { type: string; fillColor?: string; strokeColor?: string }) {
  const fill = n.fillColor ?? "#ffffff";
  const stroke = n.strokeColor ?? "#444444";
  if (n.type === "datastore") {
    return `shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;fillColor=${fill};strokeColor=${stroke};fontSize=11;`;
  }
  if (n.type === "external_entity") {
    return `rounded=0;whiteSpace=wrap;html=1;fillColor=${fill};strokeColor=${stroke};fontSize=11;`;
  }
  // process
  return `ellipse;whiteSpace=wrap;html=1;fillColor=${fill};strokeColor=${stroke};fontSize=11;`;
}

function tbStyle(color: string) {
  return `rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=${color};strokeWidth=2;dashed=1;fontColor=${color};fontSize=10;verticalAlign=top;align=left;spacing=4;`;
}

function edgeStyle(e: { strokeColor?: string; strokeWidth?: number; dashed?: boolean }) {
  const c = e.strokeColor ?? "#444";
  const w = e.strokeWidth ?? 1.5;
  const d = e.dashed ? "dashed=1;" : "";
  return `endArrow=block;html=1;rounded=0;strokeWidth=${w};strokeColor=${c};fontColor=#1f2937;fontSize=10;${d}`;
}

const pages: string[] = [];

for (const d of EIGENDA_DFD.diagrams) {
  const cells: string[] = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>'];

  for (const tb of d.trustBoundaries ?? []) {
    const id = `${d.id}::tb::${tb.id}`;
    const label = xml(tb.label);
    cells.push(
      `<mxCell id="${id}" value="${label}" style="${tbStyle(tb.color)}" vertex="1" parent="1">` +
        `<mxGeometry x="${tb.position.x}" y="${tb.position.y}" width="${tb.width}" height="${tb.height}" as="geometry"/></mxCell>`
    );
  }

  for (const n of d.nodes) {
    const id = `${d.id}::n::${n.id}`;
    const label = xml([n.label, n.sublabel].filter(Boolean).join("\n"));
    cells.push(
      `<mxCell id="${id}" value="${label}" style="${nodeStyle(n)}" vertex="1" parent="1">` +
        `<mxGeometry x="${n.position.x}" y="${n.position.y}" width="${n.width}" height="${n.height}" as="geometry"/></mxCell>`
    );
  }

  for (const e of d.edges) {
    const id = `${d.id}::e::${e.id}`;
    const label = xml([e.label, e.sublabel].filter(Boolean).join("\n"));
    const src = `${d.id}::n::${e.source}`;
    const tgt = `${d.id}::n::${e.target}`;
    cells.push(
      `<mxCell id="${id}" value="${label}" style="${edgeStyle(e)}" edge="1" parent="1" source="${src}" target="${tgt}">` +
        `<mxGeometry relative="1" as="geometry"/></mxCell>`
    );
  }

  const W = Math.max(2000, ...d.nodes.map((n) => n.position.x + n.width)) + 80;
  const H = Math.max(1400, ...d.nodes.map((n) => n.position.y + n.height)) + 80;

  pages.push(
    `<diagram id="${xml(d.id)}" name="${xml(`${d.level} · ${d.title}`)}">` +
      `<mxGraphModel dx="1422" dy="794" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${W}" pageHeight="${H}" math="0" shadow="0">` +
      `<root>${cells.join("")}</root></mxGraphModel></diagram>`
  );
}

const out =
  `<mxfile host="app.diagrams.net" agent="bonda-dfd-export" version="24.7.17" type="device">` +
  pages.join("") +
  `</mxfile>`;

writeFileSync(OUT, out);
console.log("wrote", OUT, "(diagrams:", EIGENDA_DFD.diagrams.length, ")");
