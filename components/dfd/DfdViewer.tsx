"use client";

import { useMemo, useState, useRef, useCallback } from "react";
import type { DfdDiagram, DfdNode, DfdEdge, NodeThreatInfo } from "@/lib/eigenda-dfd-data";
import { EDGE_COLOR_MAP, L1_NODE_THREATS } from "@/lib/eigenda-dfd-data";

type LegendMap = Record<string, { boundary: string; meaning: string }>;

type Props = {
  diagram: DfdDiagram;
  isL1?: boolean;
  /** Edge-color legend. Defaults to EigenDA's EDGE_COLOR_MAP. */
  legend?: LegendMap;
  /** Per-node threat lists for L1 click bubbles. Defaults to EigenDA's L1_NODE_THREATS. */
  nodeThreats?: Record<string, NodeThreatInfo[]>;
  /** Base path for "View threat details" links. Defaults to "/da/eigenda/threat". */
  threatBasePath?: string;
};

const PAD = 84;
const BUBBLE_W = 380;
const BUBBLE_TAIL = 18;

// Monochrome palette — replaces severity color chaos.
//   #242325 ink · #B3B3B3 muted · #C8C8C8 paper · #BBB891 sage · #DC965A copper
const TH = {
  ink: "#242325",
  muted: "#B3B3B3",
  paper: "#C8C8C8",
  sage: "#BBB891",
  copper: "#DC965A",
};

/* ── Display label: strip index, show descriptive text ── */
function displayLabel(node: DfdNode): string[] {
  if (node.type === "process" && node.sublabel) {
    const m = node.sublabel.match(/^(.+?)\s*\((.+)\)$/);
    if (m) return [m[1].trim(), `(${m[2]})`];
    return [node.sublabel];
  }
  if (node.label.includes("\n")) {
    const parts = node.label.split("\n").filter((l) => !/^\d+$/.test(l.trim()));
    if (parts.length > 0) return parts;
  }
  if (node.sublabel) return [node.sublabel];
  return [node.label];
}

/* ── Bounding box ── */
function useLayout(diagram: DfdDiagram) {
  return useMemo(() => {
    const allX: number[] = [];
    const allY: number[] = [];
    for (const n of diagram.nodes) {
      allX.push(n.position.x, n.position.x + n.width);
      allY.push(n.position.y, n.position.y + n.height);
    }
    for (const tb of diagram.trustBoundaries) {
      allX.push(tb.position.x, tb.position.x + tb.width);
      allY.push(tb.position.y, tb.position.y + tb.height);
    }
    const minX = Math.min(...allX) - PAD;
    const minY = Math.min(...allY) - PAD;
    const maxX = Math.max(...allX) + PAD;
    const maxY = Math.max(...allY) + PAD;
    return { minX, minY, w: maxX - minX, h: maxY - minY };
  }, [diagram]);
}

function nodeCenter(n: DfdNode) {
  return { cx: n.position.x + n.width / 2, cy: n.position.y + n.height / 2 };
}

/* ── Proper edge clipping per node shape ── */
function clipToNode(
  cx: number, cy: number, dx: number, dy: number, node: DfdNode,
): { x: number; y: number } {
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len === 0) return { x: cx, y: cy };
  const ux = dx / len;
  const uy = dy / len;

  if (node.type === "process") {
    // Ellipse intersection
    const rx = node.width / 2;
    const ry = node.height / 2;
    const t = 1 / Math.sqrt((ux * ux) / (rx * rx) + (uy * uy) / (ry * ry));
    return { x: cx + ux * t, y: cy + uy * t };
  }
  // Rectangle intersection (external_entity / datastore)
  const hw = node.width / 2 + (node.type === "external_entity" ? 3 : 0);
  const hh = node.height / 2 + (node.type === "external_entity" ? 3 : 0);
  const sx = Math.abs(ux) > 1e-9 ? hw / Math.abs(ux) : Infinity;
  const sy = Math.abs(uy) > 1e-9 ? hh / Math.abs(uy) : Infinity;
  const t = Math.min(sx, sy);
  return { x: cx + ux * t, y: cy + uy * t };
}

function clipEdge(
  srcNode: DfdNode, tgtNode: DfdNode,
): { x1: number; y1: number; x2: number; y2: number } {
  const sc = nodeCenter(srcNode);
  const tc = nodeCenter(tgtNode);
  const dx = tc.cx - sc.cx;
  const dy = tc.cy - sc.cy;
  const p1 = clipToNode(sc.cx, sc.cy, dx, dy, srcNode);
  const p2 = clipToNode(tc.cx, tc.cy, -dx, -dy, tgtNode);
  return { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y };
}

/* ── Smooth quadratic bezier ── */
function edgePath(
  x1: number, y1: number, x2: number, y2: number, offset: number,
): string {
  if (Math.abs(offset) < 1) return `M${x1},${y1}L${x2},${y2}`;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len === 0) return `M${x1},${y1}L${x2},${y2}`;
  const px = (-dy / len) * offset;
  const py = (dx / len) * offset;
  return `M${x1},${y1} Q${mx + px},${my + py} ${x2},${y2}`;
}


/* ── Node renderer ── */
function SvgNode({ node, isSelected, large }: { node: DfdNode; isSelected?: boolean; large?: boolean }) {
  const { x, y } = node.position;
  const { width: w, height: h } = node;
  const lines = displayLabel(node);
  const glow = isSelected ? "url(#selectGlow)" : undefined;
  const sw = isSelected ? 3 : 1.8;

  if (node.type === "process") {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const maxLen = Math.max(...lines.map((l) => l.length));
    const baseFs = Math.min(16, Math.max(12, Math.floor((w * 0.8) / (maxLen * 0.52))));
    const fs = large ? Math.max(baseFs, 16) : baseFs;
    const gap = fs + 5;
    const sy = cy - ((lines.length - 1) * gap) / 2;
    return (
      <g filter={glow}>
        <ellipse cx={cx} cy={cy} rx={w / 2} ry={h / 2}
          fill={node.fillColor || "#d5e8d4"}
          stroke={isSelected ? "#2563eb" : (node.strokeColor || "#82b366")}
          strokeWidth={sw} />
        {lines.map((l, i) => (
          <text key={i} x={cx} y={sy + i * gap}
            textAnchor="middle" dominantBaseline="central"
            fontSize={fs} fontWeight={i === 0 ? 700 : 400}
            fill={i === 0 ? "#1e3a2f" : "#4a6b5a"}>
            {l.length > 32 ? l.slice(0, 30) + "…" : l}
          </text>
        ))}
      </g>
    );
  }

  if (node.type === "datastore") {
    const dsLabel = node.label.replace(/^DS\w*\s*\|\s*/, "");
    const dsLines = dsLabel.split("\n");
    const dsStroke = isSelected ? "#2563eb" : (node.strokeColor || "#d6b656");
    const dsFs = dsLines.length > 1 ? 12 : (large ? 16 : 14);
    const dsGap = dsFs + 3;
    const dsStartY = y + h / 2 - ((dsLines.length - 1) * dsGap) / 2;
    return (
      <g filter={glow}>
        <rect x={x} y={y} width={w} height={h}
          fill={node.fillColor || "#fff2cc"} stroke="none" />
        {/* Top & bottom horizontal lines */}
        <line x1={x} y1={y} x2={x + w} y2={y}
          stroke={dsStroke} strokeWidth={2} />
        <line x1={x} y1={y + h} x2={x + w} y2={y + h}
          stroke={dsStroke} strokeWidth={2} />
        {/* Left & right vertical cap lines */}
        <line x1={x} y1={y} x2={x} y2={y + h}
          stroke={dsStroke} strokeWidth={2} />
        <line x1={x + w} y1={y} x2={x + w} y2={y + h}
          stroke={dsStroke} strokeWidth={2} />
        {dsLines.map((l, i) => (
          <text key={i} x={x + w / 2} y={dsStartY + i * dsGap}
            textAnchor="middle" dominantBaseline="central"
            fontSize={dsFs} fontWeight={600} fill="#5a4b1e">{l}</text>
        ))}
      </g>
    );
  }

  // external_entity
  return (
    <g filter={glow}>
      <rect x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx={4}
        fill="none" stroke={isSelected ? "#2563eb" : (node.strokeColor || "#6c8ebf")}
        strokeWidth={1.2} opacity={0.6} />
      <rect x={x} y={y} width={w} height={h} rx={4}
        fill={node.fillColor || "#dae8fc"}
        stroke={isSelected ? "#2563eb" : (node.strokeColor || "#6c8ebf")}
        strokeWidth={sw} />
      {lines.map((l, i) => (
        <text key={i} x={x + w / 2}
          y={y + h / 2 - ((lines.length - 1) * (large ? 8 : 8)) + i * (large ? 17 : 16)}
          textAnchor="middle" dominantBaseline="central"
          fontSize={large ? 15 : 14} fontWeight={600} fill="#1e3a5f">
          {l.length > 28 ? l.slice(0, 26) + "…" : l}
        </text>
      ))}
    </g>
  );
}

/* ── Edge path renderer (drawn under nodes) ── */
function SvgEdgePath({
  edge, nodeMap, curveOffset,
}: {
  edge: DfdEdge;
  nodeMap: Map<string, DfdNode>;
  curveOffset: number;
}) {
  const src = nodeMap.get(edge.source);
  const tgt = nodeMap.get(edge.target);
  if (!src || !tgt) return null;

  const clipped = clipEdge(src, tgt);
  const d = edgePath(clipped.x1, clipped.y1, clipped.x2, clipped.y2, curveOffset);
  const sw = (edge.strokeWidth ?? 1) * 1.5;
  const mid = `arrow-${edge.strokeColor.replace("#", "")}`;

  return (
    <path d={d} fill="none" stroke={edge.strokeColor}
      strokeWidth={sw}
      strokeDasharray={edge.dashed ? "7 4" : undefined}
      markerEnd={`url(#${mid})`}
      strokeLinecap="round" strokeLinejoin="round" />
  );
}

/* ── Overlap area between a centered box at (cx,cy) and a node's rect ── */
function boxNodeOverlap(cx: number, cy: number, bw: number, bh: number, n: DfdNode): number {
  const ax1 = cx - bw / 2, ay1 = cy - bh / 2, ax2 = cx + bw / 2, ay2 = cy + bh / 2;
  const nx1 = n.position.x, ny1 = n.position.y, nx2 = n.position.x + n.width, ny2 = n.position.y + n.height;
  const ox = Math.min(ax2, nx2) - Math.max(ax1, nx1);
  const oy = Math.min(ay2, ny2) - Math.max(ay1, ny1);
  return ox > 0 && oy > 0 ? ox * oy : 0;
}

/* ── Pick a point along a straight segment whose label box clears other nodes.
   Some edges route straight through a third node; nudge the label off it.
   Returns the first fully-clear candidate, else the least-overlapping one. ── */
function pickClearPoint(
  x1: number, y1: number, x2: number, y2: number,
  bw: number, bh: number, nodes: DfdNode[], srcId: string, tgtId: string,
): { x: number; y: number } {
  const candidates = [0.5, 0.66, 0.34, 0.8, 0.2, 0.9, 0.1];
  let best: { x: number; y: number } | null = null;
  let bestArea = Infinity;
  for (const t of candidates) {
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    let area = 0;
    for (const n of nodes) {
      if (n.id === srcId || n.id === tgtId) continue;
      area += boxNodeOverlap(x, y, bw, bh, n);
    }
    if (area === 0) return { x, y };
    if (area < bestArea) { bestArea = area; best = { x, y }; }
  }
  return best ?? { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
}

/* ── Edge label renderer (drawn on top of nodes so it's never hidden) ── */
function SvgEdgeLabel({
  edge, nodeMap, side, allNodes,
}: {
  edge: DfdEdge;
  nodeMap: Map<string, DfdNode>;
  side: number;
  allNodes: DfdNode[];
}) {
  if (!edge.label) return null;
  const src = nodeMap.get(edge.source);
  const tgt = nodeMap.get(edge.target);
  if (!src || !tgt) return null;

  // Multi-line label support (original diagrams break labels across lines).
  const labelLines = edge.label.split("\n");
  const lineH = 15;
  const maxLen = labelLines.reduce((m, l) => Math.max(m, l.length), 0);
  const boxH = labelLines.length * lineH + 6;
  const boxW = maxLen * 7.2 + 12;

  let lp: { x: number; y: number };
  if (side === 0) {
    // Single edge → midpoint of the clipped segment, nudged off any node it crosses.
    const c = clipEdge(src, tgt);
    lp = pickClearPoint(c.x1, c.y1, c.x2, c.y2, boxW, boxH, allNodes, edge.source, edge.target);
  } else {
    // Bidirectional pair → canonical frame (endpoints ordered by id) so the two
    // labels land on opposite sides and staggered along the line.
    const [a, b] = edge.source < edge.target ? [src, tgt] : [tgt, src];
    const acx = a.position.x + a.width / 2;
    const acy = a.position.y + a.height / 2;
    const dx = b.position.x + b.width / 2 - acx;
    const dy = b.position.y + b.height / 2 - acy;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const t = 0.5 - 0.14 * side;
    const perp = 40 * side;
    lp = {
      x: acx + dx * t + (-dy / len) * perp,
      y: acy + dy * t + (dx / len) * perp,
    };
  }

  const firstY = lp.y - boxH / 2 + 3 + lineH / 2;

  return (
    <g>
      <rect
        x={lp.x - boxW / 2}
        y={lp.y - boxH / 2}
        width={boxW}
        height={boxH} rx={4}
        fill="rgba(255,252,245,0.97)"
        stroke={edge.strokeColor} strokeWidth={0.6} strokeOpacity={0.35}
      />
      {labelLines.map((l, i) => (
        <text key={i} x={lp.x} y={firstY + i * lineH}
          textAnchor="middle" dominantBaseline="central"
          fontSize={13} fontWeight={600} fill={edge.strokeColor}>
          {l}
        </text>
      ))}
    </g>
  );
}

/* ── SVG Bubble (threat popup) ── */
function SvgBubble({
  node, threats, nodeId, viewBox, basePath,
}: {
  node: DfdNode;
  threats: NodeThreatInfo[];
  nodeId: string;
  viewBox: { minX: number; minY: number; w: number; h: number };
  basePath: string;
}) {
  // Single neutral surface — no severity-driven color swap.
  const accent = TH.copper;
  const bg = "rgba(255,255,255,0.98)";
  const border = "rgba(36,35,37,0.18)";
  const shadow = "0 8px 32px rgba(36,35,37,0.08), 0 2px 8px rgba(0,0,0,0.05)";

  const rowH = 38;
  const contentH = 52 + threats.length * rowH + 48 + 24 + 100;

  const nc = nodeCenter(node);
  let bx = node.position.x + node.width + BUBBLE_TAIL + 14;
  const by = nc.cy - contentH / 2;
  const rightMax = viewBox.minX + viewBox.w - PAD;
  const flip = bx + BUBBLE_W > rightMax;
  if (flip) bx = node.position.x - BUBBLE_W - BUBBLE_TAIL - 14;

  // Smooth tail path
  const ty = nc.cy;
  const tailD = flip
    ? `M${bx + BUBBLE_W + 1},${ty - 12} Q${bx + BUBBLE_W + BUBBLE_TAIL},${ty} ${bx + BUBBLE_W + 1},${ty + 12}`
    : `M${bx - 1},${ty - 12} Q${bx - BUBBLE_TAIL},${ty} ${bx - 1},${ty + 12}`;

  const label = node.sublabel
    ? node.sublabel.replace(/\s*\(.+\)$/, "")
    : node.label.replace(/\n/g, " ");

  return (
    <g>
      <path d={tailD} fill={bg} stroke={border} strokeWidth={1.2} />
      <foreignObject x={bx} y={by} width={BUBBLE_W} height={contentH}>
        <div
          // @ts-expect-error xmlns needed for foreignObject
          xmlns="http://www.w3.org/1999/xhtml"
          style={{
            background: bg,
            border: `1.5px solid ${border}`,
            borderRadius: 14,
            padding: "18px 22px",
            boxShadow: shadow,
            fontFamily: "system-ui, -apple-system, sans-serif",
            width: BUBBLE_W - 2,
            boxSizing: "border-box" as const,
          }}
        >
          <div style={{
            fontSize: 14, fontWeight: 700, color: TH.ink,
            marginBottom: 14, lineHeight: 1.4,
            paddingBottom: 12,
            borderBottom: `1px solid ${TH.sage}`,
          }}>
            {label}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {threats.map((t, i) => (
              <div key={i} style={{
                display: "flex", gap: 10, alignItems: "baseline",
                padding: "8px 10px",
                background: "transparent",
                borderRadius: 6,
                borderLeft: `2px solid ${TH.sage}`,
              }}>
                <span style={{
                  color: TH.muted,
                  fontWeight: 600, fontSize: 10,
                  flexShrink: 0, fontFamily: "monospace",
                  letterSpacing: "0.02em",
                }}>
                  {t.id}
                </span>
                <span style={{ fontSize: 12, color: TH.ink, fontWeight: 500, lineHeight: 1.4, flex: 1 }}>
                  {t.oneLiner}
                </span>
              </div>
            ))}
          </div>

          <div style={{
            marginTop: 14, paddingTop: 12,
            borderTop: `1px solid ${TH.sage}`,
            textAlign: "right",
          }}>
            <a
              href={`${basePath}/${nodeId}`}
              onClick={(e) => {
                e.stopPropagation();
              }}
              style={{
                fontSize: 12.5, color: accent, textDecoration: "none",
                fontWeight: 600, cursor: "pointer",
                padding: "6px 12px",
                background: "transparent",
                borderRadius: 6,
                border: `1px solid ${accent}`,
                display: "inline-block",
                fontFamily: "monospace",
                letterSpacing: "0.02em",
              }}
            >
              View threat details →
            </a>
          </div>
        </div>
      </foreignObject>
    </g>
  );
}

/* ── Main component ── */
export function DfdViewer({
  diagram,
  isL1,
  legend = EDGE_COLOR_MAP,
  nodeThreats = L1_NODE_THREATS,
  threatBasePath = "/da/eigenda/threat",
}: Props) {
  const layout = useLayout(diagram);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; text: string } | null>(null);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Node clicks open threat bubbles only on L1 diagrams that actually carry threats.
  const interactive = !!isL1 && Object.keys(nodeThreats).length > 0;

  const handleNodeClick = useCallback((nodeId: string) => {
    if (!interactive) return;
    setSelectedNode((prev) => (prev === nodeId ? null : nodeId));
  }, [interactive]);

  const selectedThreats = useMemo(() => {
    if (!interactive || !selectedNode) return null;
    return nodeThreats[selectedNode] ?? null;
  }, [interactive, selectedNode, nodeThreats]);

  const selectedNodeData = useMemo(() => {
    if (!selectedNode) return null;
    return diagram.nodes.find((n) => n.id === selectedNode) ?? null;
  }, [selectedNode, diagram]);

  const nodeMap = useMemo(() => {
    const m = new Map<string, DfdNode>();
    for (const n of diagram.nodes) m.set(n.id, n);
    return m;
  }, [diagram]);

  // Per-edge geometry: parallel/bidirectional pairs fan apart (offset) and
  // stagger their labels along the path (t) so labels don't overlap.
  const edgeGeom = useMemo(() => {
    const pairCount = new Map<string, number>();
    for (const e of diagram.edges) {
      const key = [e.source, e.target].sort().join("|");
      pairCount.set(key, (pairCount.get(key) ?? 0) + 1);
    }
    const seen = new Map<string, number>();
    const result = new Map<string, { offset: number; side: number }>();
    for (const e of diagram.edges) {
      const key = [e.source, e.target].sort().join("|");
      const total = pairCount.get(key) ?? 1;
      const idx = seen.get(key) ?? 0;
      seen.set(key, idx + 1);
      if (total <= 1) {
        // Single edge: straight curve, label on the line.
        result.set(e.id, { offset: 0, side: 0 });
      } else {
        // Parallel/bidirectional pair. Work in a *canonical* orientation
        // (endpoints ordered by id) so the two edges — which traverse the
        // same line in opposite directions — don't cancel out. `side` places
        // each label/arc on a fixed canonical side; the path offset converts
        // that canonical side into this edge's own travel direction.
        const side = idx === 0 ? 1 : -1;
        const forward = e.source < e.target ? 1 : -1;
        result.set(e.id, { offset: 46 * side * forward, side });
      }
    }
    return result;
  }, [diagram]);

  const markerColors = useMemo(() => {
    const s = new Set<string>();
    for (const e of diagram.edges) s.add(e.strokeColor);
    return [...s];
  }, [diagram]);

  const handleNodeHover = useCallback((n: DfdNode, evt: React.MouseEvent) => {
    if (!n.sublabel) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    setTooltip({
      x: evt.clientX - rect.left,
      y: evt.clientY - rect.top - 10,
      text: n.sublabel,
    });
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{
        position: "relative", width: "100%", overflow: "auto",
        border: "1px solid var(--line, #e5e7eb)", borderRadius: 8,
      }}>
        <svg
          ref={svgRef}
          viewBox={`${layout.minX} ${layout.minY} ${layout.w} ${layout.h}`}
          width="100%"
          style={{ display: "block", minHeight: 480, background: "#fffcf5" }}
          onMouseLeave={() => setTooltip(null)}
        >
          <defs>
            {markerColors.map((c) => (
              <marker key={c}
                id={`arrow-${c.replace("#", "")}`}
                viewBox="0 0 12 8" refX={11} refY={4}
                markerWidth={13} markerHeight={10}
                orient="auto-start-reverse"
              >
                <path d="M0,0.5 L10,4 L0,7.5 L2,4 Z" fill={c} />
              </marker>
            ))}
            <filter id="selectGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="b" />
              <feFlood floodColor="#2563eb" floodOpacity="0.25" result="c" />
              <feComposite in="c" in2="b" operator="in" result="s" />
              <feMerge>
                <feMergeNode in="s" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Trust boundaries */}
          {diagram.trustBoundaries.map((tb) => {
            if (tb.orientation === "vertical") {
              return (
                <g key={tb.id}>
                  <line x1={tb.position.x} y1={tb.position.y}
                    x2={tb.position.x} y2={tb.position.y + tb.height}
                    stroke={tb.color} strokeWidth={2.5} strokeDasharray="12 6" opacity={0.5} />
                  <text x={tb.position.x + 12} y={tb.position.y + 16}
                    fontSize={12} fontWeight={700} fill={tb.color} opacity={0.75}>{tb.label}</text>
                </g>
              );
            }
            if (tb.orientation === "horizontal") {
              return (
                <g key={tb.id}>
                  <line x1={tb.position.x} y1={tb.position.y}
                    x2={tb.position.x + tb.width} y2={tb.position.y}
                    stroke={tb.color} strokeWidth={2.5} strokeDasharray="12 6" opacity={0.5} />
                  <text x={tb.position.x} y={tb.position.y - 8}
                    fontSize={12} fontWeight={700} fill={tb.color} opacity={0.75}>{tb.label}</text>
                </g>
              );
            }
            return (
              <g key={tb.id}>
                <rect x={tb.position.x} y={tb.position.y}
                  width={tb.width} height={tb.height} rx={10}
                  fill={`${tb.color}06`} stroke={tb.color}
                  strokeWidth={1.8} strokeDasharray="12 6" opacity={0.4} />
                <text x={tb.position.x + 12} y={tb.position.y + 18}
                  fontSize={12} fontWeight={700} fill={tb.color} opacity={0.7}>{tb.label}</text>
              </g>
            );
          })}

          {/* Edge paths (under nodes) */}
          {diagram.edges.map((e) => {
            const geom = edgeGeom.get(e.id) ?? { offset: 0, side: 0 };
            return (
              <SvgEdgePath key={e.id} edge={e} nodeMap={nodeMap}
                curveOffset={geom.offset} />
            );
          })}

          {/* Nodes */}
          {diagram.nodes.map((n) => (
            <g key={n.id}
              onMouseMove={(evt) => handleNodeHover(n, evt)}
              onMouseLeave={() => setTooltip(null)}
              onClick={() => handleNodeClick(n.id)}
              style={{ cursor: interactive ? "pointer" : (n.sublabel ? "pointer" : "default") }}
            >
              <SvgNode node={n} isSelected={interactive && selectedNode === n.id} large={isL1} />
            </g>
          ))}

          {/* Edge labels (on top of nodes so they're never hidden) */}
          {diagram.edges.map((e) => {
            const geom = edgeGeom.get(e.id) ?? { offset: 0, side: 0 };
            return (
              <SvgEdgeLabel key={e.id} edge={e} nodeMap={nodeMap}
                side={geom.side} allNodes={diagram.nodes} />
            );
          })}

          {/* Bubble */}
          {selectedNodeData && selectedThreats && selectedThreats.length > 0 && (
            <SvgBubble
              node={selectedNodeData}
              threats={selectedThreats}
              nodeId={selectedNode!}
              viewBox={layout}
              basePath={threatBasePath}
            />
          )}
        </svg>

        {/* Hover tooltip */}
        {tooltip && (
          <div className="dfdHoverTip" style={{ left: tooltip.x, top: tooltip.y }}>
            {tooltip.text}
          </div>
        )}
      </div>

      {/* Legend */}
      <div style={{
        display: "flex", flexWrap: "wrap", gap: 12,
        padding: "10px 14px", fontSize: 11,
        color: "var(--muted, #4c4c4c)",
        borderTop: "1px solid var(--line-soft, #f0f1f3)",
      }}>
        {Object.entries(legend).map(([color, info]) => (
          <span key={color} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <span style={{ width: 14, height: 4, background: color, borderRadius: 2, display: "inline-block" }} />
            <span><strong>{info.boundary}</strong> {info.meaning}</span>
          </span>
        ))}
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 14, height: 0, borderTop: "2px dashed #666", display: "inline-block" }} />
          <span>dashed = response/polling</span>
        </span>
      </div>

      {/* Notes */}
      {diagram.notes && diagram.notes.length > 0 && (
        <details style={{ fontSize: 11, padding: "6px 14px", color: "var(--muted)" }}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>Notes</summary>
          <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
            {diagram.notes.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}
