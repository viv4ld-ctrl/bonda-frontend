"use client";

import { useEffect, useId, useRef, useState } from "react";
import { resolveColor } from "@/components/observatory/roughColor";
import { drawDonutRing } from "@/components/observatory/roughDonut";
import { RoughBarFill } from "@/components/observatory/RoughBarFill";
import { RoughArea } from "@/components/observatory/RoughArea";

const SVG_NS = "http://www.w3.org/2000/svg";

export type ChartPoint = { x: string; y: number };

export type DonutSegment = {
  key: string;
  label: string;
  value: number;
  color: string;
};

export type HBarItem = {
  key: string;
  label: string;
  value: number;
  total?: number;
  state?: "good" | "warn" | "bad" | "unknown";
  meta?: string;
};

export type MultiSeries = {
  key: string;
  label: string;
  color: string;
  points: ChartPoint[];
};

function hourLabel(iso: string): string {
  try {
    const d = new Date(iso);
    const hh = String(d.getUTCHours()).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    return `${mm}-${dd} ${hh}:00Z`;
  } catch {
    return iso;
  }
}

function nearestIdxFromClientX(
  e: React.MouseEvent<SVGSVGElement>,
  n: number
): number | null {
  if (n === 0) return null;
  const rect = e.currentTarget.getBoundingClientRect();
  const ratio = (e.clientX - rect.left) / rect.width;
  const idx = Math.round(ratio * (n - 1));
  return Math.max(0, Math.min(n - 1, idx));
}

export function TrackedSparkline({
  points,
  color = "var(--blue)",
  height = 64,
  formatValue = (v: number) => v.toLocaleString(),
}: {
  points: ChartPoint[];
  color?: string;
  height?: number;
  formatValue?: (v: number) => string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [w, setW] = useState(0);
  const gid = "sp" + useId().replace(/:/g, "");

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setW(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = points.length;
  const h = height;
  const pad = 6;
  const ys = points.map((p) => p.y);
  const min = n ? Math.min(...ys) : 0;
  const max = n ? Math.max(...ys) : 1;
  // padded scale: stretch range slightly so the line doesn't kiss top/bottom edges.
  const rawSpan = max - min;
  const padSpan = rawSpan === 0 ? Math.max(1, Math.abs(max) * 0.05) : rawSpan * 0.15;
  const yLo = min - padSpan;
  const yHi = max + padSpan;
  const span = yHi - yLo || 1;
  const xToPx = (i: number) => pad + Math.max(0, w - pad * 2) * (i / Math.max(n - 1, 1));
  const yToPx = (v: number) => h - pad - ((v - yLo) / span) * (h - pad * 2);

  // Clean base layer — gridlines + gradient area + line.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || w < 10 || n === 0) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const stroke = resolveColor(color, "#2563eb");
    [min, (min + max) / 2, max].forEach((v) => {
      const gy = yToPx(v);
      const ln = document.createElementNS(SVG_NS, "line");
      ln.setAttribute("x1", String(pad));
      ln.setAttribute("x2", String(w - pad));
      ln.setAttribute("y1", String(gy));
      ln.setAttribute("y2", String(gy));
      ln.setAttribute("stroke", "rgba(15,23,42,0.06)");
      svg.appendChild(ln);
    });
    const pts: [number, number][] = points.map((p, i) => [xToPx(i), yToPx(p.y)]);
    if (pts.length >= 2) {
      const y0 = h - pad;
      const defs = document.createElementNS(SVG_NS, "defs");
      const grad = document.createElementNS(SVG_NS, "linearGradient");
      grad.setAttribute("id", gid);
      grad.setAttribute("x1", "0");
      grad.setAttribute("y1", "0");
      grad.setAttribute("x2", "0");
      grad.setAttribute("y2", "1");
      const s0 = document.createElementNS(SVG_NS, "stop");
      s0.setAttribute("offset", "0");
      s0.setAttribute("stop-color", stroke);
      s0.setAttribute("stop-opacity", "0.16");
      const s1 = document.createElementNS(SVG_NS, "stop");
      s1.setAttribute("offset", "1");
      s1.setAttribute("stop-color", stroke);
      s1.setAttribute("stop-opacity", "0");
      grad.appendChild(s0);
      grad.appendChild(s1);
      defs.appendChild(grad);
      svg.appendChild(defs);
      const area = document.createElementNS(SVG_NS, "polygon");
      const areaPts: [number, number][] = [[pts[0][0], y0], ...pts, [pts[pts.length - 1][0], y0]];
      area.setAttribute("points", areaPts.map((p) => `${p[0]},${p[1]}`).join(" "));
      area.setAttribute("fill", `url(#${gid})`);
      svg.appendChild(area);
      const pl = document.createElementNS(SVG_NS, "polyline");
      pl.setAttribute("points", pts.map((p) => `${p[0]},${p[1]}`).join(" "));
      pl.setAttribute("fill", "none");
      pl.setAttribute("stroke", stroke);
      pl.setAttribute("stroke-width", "1.6");
      pl.setAttribute("stroke-linejoin", "round");
      pl.setAttribute("stroke-linecap", "round");
      svg.appendChild(pl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, points, color, height, gid]);

  if (n === 0) {
    return <div style={{ height, color: "rgba(15,23,42,0.35)", fontSize: 10 }}>no data</div>;
  }

  const active = hoverIdx !== null ? points[hoverIdx] : null;
  const tipLeftPct = hoverIdx !== null ? (hoverIdx / Math.max(n - 1, 1)) * 100 : 0;
  const tipTopPx = active ? yToPx(active.y) : 0;
  const lineColor = resolveColor(color, "#2563eb");

  return (
    <div className="gfa-track" ref={wrapRef} style={{ height: h, position: "relative" }}>
      <svg
        ref={svgRef}
        width={w}
        height={h}
        style={{ position: "absolute", inset: 0, display: "block" }}
        aria-hidden="true"
      />
      <svg
        width={w}
        height={h}
        style={{ position: "absolute", inset: 0 }}
        onMouseMove={(e) => setHoverIdx(nearestIdxFromClientX(e, n))}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {hoverIdx !== null && active ? (
          <>
            <line
              x1={xToPx(hoverIdx)}
              x2={xToPx(hoverIdx)}
              y1={0}
              y2={h}
              stroke={lineColor}
              strokeWidth={1}
              opacity={0.35}
            />
            <circle cx={xToPx(hoverIdx)} cy={yToPx(active.y)} r={3.2} fill="white" stroke={lineColor} strokeWidth={2} />
          </>
        ) : null}
      </svg>
      <div className="gfa-spark-axis">
        <span>{formatValue(max)}</span>
        <span>{formatValue(min)}</span>
      </div>
      {hoverIdx !== null && active ? (
        <div className="gfa-track-tip" style={{ left: `${tipLeftPct}%`, top: tipTopPx }}>
          <span className="t">{hourLabel(active.x)}</span>
          <span className="v" style={{ color: lineColor }}>
            {formatValue(active.y)}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function TrackedSigningChart({
  points,
  threshold,
  badThreshold,
}: {
  points: ChartPoint[];
  threshold?: number;
  badThreshold?: number;
}) {
  if (points.length === 0) {
    return (
      <div className="gfa-chart">
        <div className="gfa-chart-head">
          <span className="label">Signing per hour</span>
          <span className="value" style={{ color: "rgba(15,23,42,0.4)" }}>
            —
          </span>
        </div>
      </div>
    );
  }

  const last = points[points.length - 1].y;
  const hasThreshold = threshold !== undefined && badThreshold !== undefined;
  const lastState = hasThreshold ? stateForSigning(last, threshold, badThreshold) : "good";

  return (
    <div className="gfa-chart">
      <div className="gfa-chart-head">
        <span className="label">Signing per hour</span>
        <span className="value" data-state={lastState}>
          {last.toFixed(2)}%
        </span>
      </div>
      <RoughArea
        data={points.map((p) => ({ label: hourLabel(p.x).slice(0, 5), value: p.y, raw: p }))}
        color="var(--blue)"
        height={150}
        yMin={85}
        yMax={100}
        yTicks={[85, 90, 95, 100]}
        threshold={threshold !== undefined ? { value: threshold, color: "var(--amber)" } : undefined}
        formatY={(v) => String(v)}
        renderTip={(p) => (p ? <span>{p.y.toFixed(2)}%</span> : null)}
      />
    </div>
  );
}

function stateForSigning(v: number, warn: number, bad: number): "good" | "warn" | "bad" {
  if (v >= warn) return "good";
  if (v >= bad) return "warn";
  return "bad";
}

// ===========================================================================
// DonutChart — segments with hover highlight + side legend
// ===========================================================================
export function DonutChart({
  segments,
  caption,
  size = 140,
  thickness = 24,
}: {
  segments: DonutSegment[];
  caption?: string;
  size?: number;
  thickness?: number;
}) {
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const r = size / 2;
  const inner = r - thickness;
  const cx = r;
  const cy = r;

  let acc = 0;
  const arcs = segments.map((seg) => {
    const start = (acc / total) * Math.PI * 2 - Math.PI / 2;
    acc += seg.value;
    const end = (acc / total) * Math.PI * 2 - Math.PI / 2;
    return { ...seg, start, end, pct: (seg.value / total) * 100 };
  });

  function arcPath(start: number, end: number) {
    const large = end - start > Math.PI ? 1 : 0;
    const x1 = cx + r * Math.cos(start);
    const y1 = cy + r * Math.sin(start);
    const x2 = cx + r * Math.cos(end);
    const y2 = cy + r * Math.sin(end);
    const x3 = cx + inner * Math.cos(end);
    const y3 = cy + inner * Math.sin(end);
    const x4 = cx + inner * Math.cos(start);
    const y4 = cy + inner * Math.sin(start);
    return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${inner} ${inner} 0 ${large} 0 ${x4} ${y4} Z`;
  }

  const active = arcs.find((a) => a.key === hoverKey) ?? null;
  const centerLabel = active ?? null;

  const svgRef = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!svgRef.current) return;
    const hi = segments.findIndex((s) => s.key === hoverKey);
    drawDonutRing(
      svgRef.current,
      segments.map((s) => ({ value: s.value, color: s.color })),
      { size, thickness, hovered: hi >= 0 ? hi : null },
    );
  }, [segments, hoverKey, size, thickness]);

  return (
    <div className="gfa-donut">
      <div className="gfa-donut-svg-wrap" style={{ width: size, height: size, position: "relative" }}>
        <svg
          ref={svgRef}
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          style={{ overflow: "visible" }}
        />
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          style={{ position: "absolute", inset: 0 }}
          aria-hidden="true"
        >
          {arcs.map((a) => (
            <path
              key={a.key}
              d={arcPath(a.start, a.end)}
              fill="transparent"
              style={{ cursor: "pointer" }}
              onMouseEnter={() => setHoverKey(a.key)}
              onMouseLeave={() => setHoverKey(null)}
            />
          ))}
        </svg>
        <div className="gfa-donut-center">
          {centerLabel ? (
            <>
              <span className="v" style={{ color: centerLabel.color }}>
                {centerLabel.pct.toFixed(1)}%
              </span>
              <span className="l">{centerLabel.label}</span>
              <span className="n">{centerLabel.value.toLocaleString()}</span>
            </>
          ) : (
            <>
              <span className="v">{total.toLocaleString()}</span>
              <span className="l">{caption ?? "total"}</span>
            </>
          )}
        </div>
      </div>
      <ul className="gfa-donut-legend">
        {arcs.map((a) => (
          <li
            key={a.key}
            className={hoverKey && hoverKey !== a.key ? "dim" : ""}
            onMouseEnter={() => setHoverKey(a.key)}
            onMouseLeave={() => setHoverKey(null)}
          >
            <span className="sw" style={{ background: a.color }} />
            <span className="ll">{a.label}</span>
            <span className="vv">{a.value.toLocaleString()}</span>
            <span className="pp">{a.pct.toFixed(1)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ===========================================================================
// HorizontalBarChart — sorted bars, hover tooltip with details
// ===========================================================================
export function HorizontalBarChart({
  items,
  max = 100,
  unit = "%",
  emptyText = "no data",
}: {
  items: HBarItem[];
  max?: number;
  unit?: string;
  emptyText?: string;
}) {
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  if (items.length === 0) {
    return <div className="gfa-feed-empty">{emptyText}</div>;
  }
  const colorFor = (state: HBarItem["state"]): string => {
    if (state === "good") return "var(--green, #16803c)";
    if (state === "warn") return "var(--amber, #b54708)";
    if (state === "bad") return "var(--red, #b42318)";
    return "rgba(15,23,42,0.4)";
  };

  return (
    <ul className="gfa-hbars">
      {items.map((it) => {
        const pct = Math.max(0, Math.min(100, (it.value / max) * 100));
        return (
          <li
            key={it.key}
            className={hoverKey && hoverKey !== it.key ? "dim" : ""}
            onMouseEnter={() => setHoverKey(it.key)}
            onMouseLeave={() => setHoverKey(null)}
          >
            <span className="lbl mono">{it.label}</span>
            <div className="track">
              <RoughBarFill pct={pct} color={colorFor(it.state)} height={10} />
            </div>
            <span className="val" style={{ color: colorFor(it.state) }}>
              {unit === "%" ? `${it.value.toFixed(2)}%` : `${it.value.toLocaleString()}${unit}`}
            </span>
            {it.meta ? <span className="meta">{it.meta}</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

// ===========================================================================
// MultiLineChart — multiple time series sharing one x-axis with crosshair tooltip
// ===========================================================================
export function MultiLineChart({
  series,
  yMin,
  yMax,
  height = 160,
  unit = "",
  caption,
}: {
  series: MultiSeries[];
  yMin?: number;
  yMax?: number;
  height?: number;
  unit?: string;
  caption?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const w = 720;
  const h = height;
  const pad = { l: 36, r: 12, t: 10, b: 22 };

  const allPoints = series.flatMap((s) => s.points);
  if (allPoints.length === 0) {
    return (
      <div className="gfa-chart">
        <div className="gfa-chart-head">
          <span className="label">{caption ?? "trend"}</span>
          <span className="value" style={{ color: "rgba(15,23,42,0.4)" }}>
            —
          </span>
        </div>
      </div>
    );
  }
  const ys = allPoints.map((p) => p.y);
  const yLo = yMin ?? Math.min(...ys);
  const yHi = yMax ?? Math.max(...ys);
  const ySpan = yHi - yLo || 1;
  const maxLen = Math.max(...series.map((s) => s.points.length));
  const dx = (w - pad.l - pad.r) / Math.max(maxLen - 1, 1);
  const yPx = (v: number) =>
    h - pad.b - ((Math.max(yLo, Math.min(yHi, v)) - yLo) / ySpan) * (h - pad.t - pad.b);
  const xPx = (i: number) => pad.l + i * dx;

  const ticks = 4;
  const tickValues = Array.from({ length: ticks + 1 }, (_, k) => yLo + (ySpan * k) / ticks);

  return (
    <div className="gfa-chart">
      <div className="gfa-chart-head">
        <span className="label">{caption ?? "trend"}</span>
        <span className="value" style={{ display: "flex", gap: 12 }}>
          {series.map((s) => {
            const last = s.points[s.points.length - 1];
            return (
              <span key={s.key} style={{ color: s.color, fontSize: 11 }}>
                <span style={{ display: "inline-block", width: 8, height: 8, background: s.color, borderRadius: 2, marginRight: 4 }} />
                {s.label}{" "}
                <strong>
                  {last ? formatNum(last.y, 0) : "—"}
                  {unit}
                </strong>
              </span>
            );
          })}
        </span>
      </div>
      <div className="gfa-track" style={{ height: h }}>
        <svg
          width="100%"
          height={h}
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const xVbox = ((e.clientX - rect.left) / rect.width) * w;
            const innerX = xVbox - pad.l;
            const idx = Math.round(innerX / dx);
            setHoverIdx(Math.max(0, Math.min(maxLen - 1, idx)));
          }}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {tickValues.map((t, i) => (
            <g key={i}>
              <line
                x1={pad.l}
                x2={w - pad.r}
                y1={yPx(t)}
                y2={yPx(t)}
                stroke="rgba(15,23,42,0.06)"
                strokeWidth={1}
              />
              <text x={4} y={yPx(t) + 3} fontSize={9} fill="rgba(15,23,42,0.4)">
                {formatNum(t, 0)}
              </text>
            </g>
          ))}
          {series.map((s) => {
            const pts = s.points.map((p, i) => `${xPx(i)},${yPx(p.y)}`).join(" ");
            return (
              <g key={s.key}>
                <polyline fill="none" stroke={s.color} strokeWidth={1.6} points={pts} opacity={0.9} />
                {s.points.map((p, i) => (
                  <circle key={i} cx={xPx(i)} cy={yPx(p.y)} r={1.8} fill={s.color} opacity={hoverIdx === i ? 0 : 0.85} />
                ))}
              </g>
            );
          })}
          {hoverIdx !== null ? (
            <>
              <line
                x1={xPx(hoverIdx)}
                x2={xPx(hoverIdx)}
                y1={pad.t}
                y2={h - pad.b}
                stroke="rgba(15,23,42,0.35)"
                strokeWidth={1}
              />
              {series.map((s) => {
                const p = s.points[hoverIdx];
                if (!p) return null;
                return (
                  <circle key={s.key} cx={xPx(hoverIdx)} cy={yPx(p.y)} r={3.5} fill="white" stroke={s.color} strokeWidth={2} />
                );
              })}
            </>
          ) : null}
        </svg>
        {hoverIdx !== null ? (
          <div
            className="gfa-track-tip"
            style={{ left: `${(xPx(hoverIdx) / w) * 100}%`, top: 0 }}
          >
            <span className="t">{shortTime(series[0]?.points[hoverIdx]?.x ?? "")}</span>
            {series.map((s) => {
              const p = s.points[hoverIdx];
              if (!p) return null;
              return (
                <span key={s.key} className="v" style={{ color: s.color, fontSize: 11, display: "block" }}>
                  {s.label}: {formatNum(p.y, 0)}
                  {unit}
                </span>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function shortTime(iso: string): string {
  try {
    const d = new Date(iso);
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const hh = String(d.getUTCHours()).padStart(2, "0");
    return `${mm}-${dd} ${hh}:00Z`;
  } catch {
    return iso;
  }
}

function formatNum(v: number, digits = 0): string {
  if (!Number.isFinite(v)) return "—";
  return v.toLocaleString(undefined, { maximumFractionDigits: digits });
}
