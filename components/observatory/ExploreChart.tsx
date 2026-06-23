/**
 * ExploreChart — an L2BEAT/Celenium-style explorable time-series. Each chart
 * owns its range (24H/7D/30D — 1Y disabled until >30d of history exists) and a
 * toggleable legend (click a series to show/hide). Data is fetched live from the
 * backend's raw-table range-aggregation endpoints via /api/da/eigenda/series, so
 * the reader explores OUR collected data instead of a single curated snapshot.
 * Hover draws a crosshair and a white tooltip listing every visible series.
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatBytes } from "@/lib/observatory/honestMetrics";

export type ExploreSeries = { key: string; label: string; color: string };

/** Help bubble anchored to the LEFT of the hovered card — or below it if there
 *  isn't room — so it never covers the card content. Reusable for an ⓘ icon
 *  (titled cards) or for hovering the whole card (titleless cards). */
export function useCardHelp(text?: string) {
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const show = (e: React.SyntheticEvent) => {
    if (!text) return;
    const el = ((e.currentTarget as HTMLElement).closest(".qeCard") as HTMLElement | null) ?? (e.currentTarget as HTMLElement);
    const r = el.getBoundingClientRect();
    const w = 264;
    let left = r.left - w - 14;
    let top = r.top + 6;
    if (left < 10) { left = Math.max(10, r.left); top = r.bottom + 8; }
    setPos({ left, top });
  };
  const hide = () => setPos(null);
  const handlers = text ? { onMouseEnter: show, onMouseLeave: hide, onFocus: show, onBlur: hide } : {};
  const node = pos && text ? <div className="qeHelpBox" style={{ left: pos.left, top: pos.top, width: 264 }}>{text}</div> : null;
  return { handlers, node };
}

type Bucket = { x: string } & Record<string, number | null>;

const RANGES = [
  { key: "24h", label: "24H", hours: 24, enabled: true },
  { key: "7d", label: "7D", hours: 168, enabled: true },
  { key: "30d", label: "30D", hours: 720, enabled: true },
  { key: "1y", label: "1Y", hours: 8760, enabled: false },
] as const;
type RangeKey = (typeof RANGES)[number]["key"];

function fmt(v: number | null, unit?: string): string {
  if (v == null || !Number.isFinite(v)) return "—";
  if (unit === "B") return formatBytes(v);
  if (unit === "ms") return v >= 1000 ? `${(v / 1000).toFixed(2)} s` : `${Math.round(v)} ms`;
  if (unit === "%") return `${v.toFixed(2)}%`;
  if (unit === "n") return Math.round(v).toLocaleString();
  // wei: blob base fee lives near the 1-wei floor under low demand, so plain
  // gwei rounds everything to 0. Scale adaptively wei → Kwei → Mwei → gwei.
  if (unit === "wei") return v < 1e3 ? `${Math.round(v)} wei` : v < 1e6 ? `${(v / 1e3).toFixed(1)} Kwei` : v < 1e9 ? `${(v / 1e6).toFixed(1)} Mwei` : `${(v / 1e9).toFixed(3)} gwei`;
  if (unit === "gwei") return v >= 1 ? v.toFixed(2) : v > 0 ? `${(v * 1e3).toFixed(2)} mgwei` : "0";
  return v.toFixed(1);
}
function fmtTime(iso: string, range: RangeKey): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(5, 16);
  const p = (n: number) => String(n).padStart(2, "0");
  return range === "24h" ? `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` : `${p(d.getUTCMonth() + 1)}/${p(d.getUTCDate())}`;
}

export function ExploreChart({
  metric, title, note, unit, series, countLabel = "samples", help, daBase = "eigenda",
}: { metric: string; title: string; note?: string; unit?: string; series: ExploreSeries[]; countLabel?: string; help?: string; daBase?: string }) {
  const [range, setRange] = useState<RangeKey>("24h");
  const [buckets, setBuckets] = useState<Bucket[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [hoverI, setHoverI] = useState<number | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const titleHelp = useCardHelp(help);

  useEffect(() => {
    const hours = RANGES.find((r) => r.key === range)!.hours;
    let alive = true; setLoading(true);
    fetch(`/api/da/${daBase}/series?metric=${metric}&hours=${hours}`)
      .then((r) => (r.ok ? r.json() : { buckets: [] }))
      .then((j) => { if (alive) { setBuckets(Array.isArray(j.buckets) ? j.buckets : []); setLoading(false); } })
      .catch(() => { if (alive) { setBuckets([]); setLoading(false); } });
    return () => { alive = false; };
  }, [metric, range, daBase]);

  const W = 880, H = 190, PADL = 46, PADR = 12, PADB = 24, PADT = 12;
  const data = buckets ?? [];
  // only surface series that actually have data in this range (so a per-L2 chart
  // doesn't show flat-zero lines for posters with no traffic in the window)
  const present = series.filter((s) => data.some((b) => b[s.key] != null && Number.isFinite(b[s.key] as number)));
  const visible = present.filter((s) => !hidden.has(s.key));

  const { sx, sy, mn, mx } = useMemo(() => {
    let lo = Infinity, hi = -Infinity;
    for (const b of data) for (const s of visible) { const v = b[s.key]; if (v != null && Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
    if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
    const pad = (hi - lo) * 0.15 || Math.abs(hi) * 0.1 || 1;
    // a percentage axis caps at 100 — never pad above it (no 107.77% top tick)
    const mxv = unit === "%" ? Math.min(100, hi + pad) : hi + pad;
    const mnv = Math.max(0, lo - pad);
    return {
      mn: mnv, mx: mxv,
      sx: (i: number) => PADL + (i / Math.max(1, data.length - 1)) * (W - PADL - PADR),
      sy: (v: number) => H - PADB - ((v - mnv) / (mxv - mnv || 1)) * (H - PADB - PADT),
    };
  }, [data, visible, unit]);

  const onMove = (e: React.MouseEvent) => {
    const svg = e.currentTarget as SVGSVGElement; const r = svg.getBoundingClientRect();
    const fx = ((e.clientX - r.left) / r.width) * W;
    const i = Math.max(0, Math.min(data.length - 1, Math.round(((fx - PADL) / (W - PADL - PADR)) * (data.length - 1))));
    setHoverI(i); setTip({ x: e.clientX, y: e.clientY });
  };
  const onLeave = () => { setHoverI(null); setTip(null); };

  return (
    <div className="exc" ref={wrapRef}>
      <header className="excHd">
        <div>
          <h3 className={`excTitle${help ? " excTitleHelp" : ""}`} {...titleHelp.handlers}>{title}</h3>
          {note ? <span className="excNote">{note}</span> : null}
        </div>
        <div className="excRange" role="tablist">
          {RANGES.map((r) => (
            <button key={r.key} type="button" disabled={!r.enabled} className={r.key === range ? "on" : ""}
              title={r.enabled ? "" : "only ~30d of history collected so far"} onClick={() => r.enabled && setRange(r.key)}>{r.label}</button>))}
        </div>
      </header>

      <div className="excLegend">
        {present.map((s) => (
          <button key={s.key} type="button" className={`excChip${hidden.has(s.key) ? " off" : ""}`}
            onClick={() => setHidden((p) => { const n = new Set(p); n.has(s.key) ? n.delete(s.key) : n.add(s.key); return n; })}>
            <i style={{ background: s.color }} />{s.label}
          </button>))}
      </div>

      {loading ? (
        <div className="excLoad">loading {range.toUpperCase()}…</div>
      ) : data.length === 0 ? (
        <div className="excLoad">no data in this range.</div>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="excSvg" onMouseMove={onMove} onMouseLeave={onLeave}>
          {[0, 0.5, 1].map((f) => { const v = mn + (mx - mn) * f; return (
            <g key={f}><line x1={PADL} y1={sy(v)} x2={W - PADR} y2={sy(v)} className="excGl" /><text x={PADL - 6} y={sy(v) + 3} className="excAx" textAnchor="end">{fmt(v, unit)}</text></g>); })}
          {data.map((b, i) => (i % Math.ceil(data.length / 7) === 0 ? <text key={i} x={sx(i)} y={H - 7} className="excAx" textAnchor="middle">{fmtTime(b.x, range)}</text> : null))}
          {hoverI != null ? <line x1={sx(hoverI)} y1={PADT} x2={sx(hoverI)} y2={H - PADB} className="excCross" /> : null}
          {visible.map((s) => {
            let d = ""; let started = false;
            data.forEach((b, i) => { const v = b[s.key]; if (v == null || !Number.isFinite(v)) { started = false; return; } d += `${started ? "L" : "M"} ${sx(i).toFixed(1)} ${sy(v).toFixed(1)} `; started = true; });
            return <path key={s.key} d={d} fill="none" stroke={s.color} strokeWidth={1.9} />;
          })}
          {hoverI != null ? visible.map((s) => { const v = data[hoverI]?.[s.key]; return v != null && Number.isFinite(v) ? <circle key={s.key} cx={sx(hoverI)} cy={sy(v)} r={3.4} fill={s.color} /> : null; }) : null}
        </svg>
      )}

      {tip && hoverI != null && data[hoverI] && (() => {
        // Flip the tooltip to the LEFT of the cursor when it would overflow the
        // viewport's right edge (charts near the page edge were clipping it off
        // screen), and clamp top so it never runs off the bottom/top.
        const TIPW = 260;
        const vw = typeof window !== "undefined" ? window.innerWidth : 1920;
        const vh = typeof window !== "undefined" ? window.innerHeight : 1080;
        const left = tip.x + 14 + TIPW > vw ? Math.max(8, tip.x - TIPW - 14) : tip.x + 14;
        const top = Math.min(Math.max(8, tip.y - 12), vh - 120);
        return (
          <div className="excTip" style={{ left, top }}>
            <div className="excTipT">{fmtTime(data[hoverI].x, range)} · {data[hoverI].n != null ? `${Math.round(data[hoverI].n as number).toLocaleString()} ${countLabel}` : ""}</div>
            {visible.map((s) => (<div key={s.key} className="excTipR"><i style={{ background: s.color }} />{s.label}<b>{fmt(data[hoverI][s.key], unit)}</b></div>))}
          </div>
        );
      })()}
      {titleHelp.node}
    </div>
  );
}
