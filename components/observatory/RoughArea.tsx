"use client";

/**
 * <RoughArea> — a clean SVG area chart (the box-free board's replacement for
 * recharts <AreaChart>): a subtle vertical-gradient fill, a 2px line and clean
 * dots. Colour is per-caller (each DA's brand hue); axes/labels are crisp SVG.
 *
 * A ResizeObserver re-measures width and the draw effect re-runs on every
 * render (incl. the 15s AutoRefresh).
 */

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { resolveColor } from "@/components/observatory/roughColor";

const NS = "http://www.w3.org/2000/svg";

export type RoughAreaPoint<T = unknown> = {
  /** x-axis tick label */
  label: string;
  /** y value in [0, yMax]; null = gap (skipped from line/fill) */
  value: number | null;
  /** original row, handed back to renderTip on hover */
  raw?: T;
};

const PAD_L = 38;
const PAD_R = 12;
const PAD_T = 10;
const PAD_B = 22;

export function RoughArea<T,>({
  data,
  color = "var(--green)",
  height = 180,
  yMin = 0,
  yMax = 100,
  yTicks,
  autoY = false,
  series2,
  threshold,
  formatY = (v: number) => `${v}%`,
  renderTip,
}: {
  data: RoughAreaPoint<T>[];
  color?: string;
  height?: number;
  yMin?: number;
  yMax?: number;
  yTicks?: number[];
  /** derive y-range from the data instead of [yMin, yMax] */
  autoY?: boolean;
  /** optional second line (e.g. p50 vs p95), drawn without a fill */
  series2?: { values: Array<number | null>; color: string };
  /** optional dashed reference line (e.g. a deadline / threshold) */
  threshold?: { value: number; color?: string };
  formatY?: (v: number) => string;
  renderTip?: (raw: T | undefined, index: number) => ReactNode;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [w, setW] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const gid = "ra" + useId().replace(/:/g, "");

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setW(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || w < 24) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    const stroke = resolveColor(color);
    const subtle = resolveColor("var(--subtle)", "#777b86");
    const innerW = w - PAD_L - PAD_R;
    const innerH = height - PAD_T - PAD_B;
    const n = data.length;

    // y-scale: explicit [yMin, yMax], or derived from the data when autoY.
    let yLo = yMin;
    let yHi = yMax;
    if (autoY) {
      const all: number[] = [];
      data.forEach((d) => { if (d.value != null) all.push(d.value); });
      series2?.values.forEach((v) => { if (v != null) all.push(v); });
      if (threshold) all.push(threshold.value);
      const lo = all.length ? Math.min(...all) : 0;
      const hi = all.length ? Math.max(...all) : 1;
      const padv = (hi - lo) * 0.12 || Math.max(1, Math.abs(hi) * 0.05);
      yLo = lo - padv * 0.4;
      yHi = hi + padv;
    }
    const ySpan = yHi - yLo || 1;
    const ticks = yTicks ?? [yLo, (yLo + yHi) / 2, yHi];
    const x = (i: number) => (n <= 1 ? PAD_L + innerW / 2 : PAD_L + (i / (n - 1)) * innerW);
    const y = (v: number) =>
      PAD_T + (1 - (Math.max(yLo, Math.min(yHi, v)) - yLo) / ySpan) * innerH;

    // --- gridlines + Y labels (crisp) ---
    for (const t of ticks) {
      const gy = y(t);
      const ln = document.createElementNS(NS, "line");
      ln.setAttribute("x1", String(PAD_L));
      ln.setAttribute("x2", String(w - PAD_R));
      ln.setAttribute("y1", String(gy));
      ln.setAttribute("y2", String(gy));
      ln.setAttribute("stroke", "rgba(15,23,42,0.08)");
      ln.setAttribute("stroke-dasharray", "2 4");
      svg.appendChild(ln);
      const tx = document.createElementNS(NS, "text");
      tx.setAttribute("x", String(PAD_L - 6));
      tx.setAttribute("y", String(gy + 3));
      tx.setAttribute("text-anchor", "end");
      tx.setAttribute("font-size", "10");
      tx.setAttribute("fill", subtle);
      tx.textContent = formatY(t);
      svg.appendChild(tx);
    }

    // --- threshold reference line (dashed) ---
    if (threshold) {
      const ty = y(threshold.value);
      const tl = document.createElementNS(NS, "line");
      tl.setAttribute("x1", String(PAD_L));
      tl.setAttribute("x2", String(w - PAD_R));
      tl.setAttribute("y1", String(ty));
      tl.setAttribute("y2", String(ty));
      tl.setAttribute("stroke", resolveColor(threshold.color ?? "var(--red)", "#b42318"));
      tl.setAttribute("stroke-dasharray", "4 3");
      tl.setAttribute("opacity", "0.6");
      svg.appendChild(tl);
    }

    // --- X labels (crisp; thinned to ~8 max) ---
    const step = Math.max(1, Math.ceil(n / 8));
    data.forEach((d, i) => {
      if (i % step !== 0 && i !== n - 1) return;
      const tx = document.createElementNS(NS, "text");
      tx.setAttribute("x", String(x(i)));
      tx.setAttribute("y", String(height - 6));
      tx.setAttribute("text-anchor", "middle");
      tx.setAttribute("font-size", "10");
      tx.setAttribute("fill", subtle);
      tx.textContent = d.label;
      svg.appendChild(tx);
    });

    const mkLine = (linePts: [number, number][], col: string, sw: number) => {
      const pl = document.createElementNS(NS, "polyline");
      pl.setAttribute("points", linePts.map((p) => `${p[0]},${p[1]}`).join(" "));
      pl.setAttribute("fill", "none");
      pl.setAttribute("stroke", col);
      pl.setAttribute("stroke-width", String(sw));
      pl.setAttribute("stroke-linejoin", "round");
      pl.setAttribute("stroke-linecap", "round");
      svg.appendChild(pl);
    };

    // --- secondary line (no fill) ---
    if (series2) {
      const p2: [number, number][] = [];
      series2.values.forEach((v, i) => { if (v != null) p2.push([x(i), y(v)]); });
      if (p2.length >= 2) mkLine(p2, resolveColor(series2.color, "#16a34a"), 1.8);
    }

    // --- primary data: clean gradient area + line + dots ---
    const pts: [number, number][] = [];
    data.forEach((d, i) => {
      if (d.value != null) pts.push([x(i), y(d.value)]);
    });
    if (pts.length >= 2) {
      const y0 = y(yLo);
      // subtle vertical gradient (colour → transparent) — modern editorial area
      const defs = document.createElementNS(NS, "defs");
      const grad = document.createElementNS(NS, "linearGradient");
      grad.setAttribute("id", gid);
      grad.setAttribute("x1", "0");
      grad.setAttribute("y1", "0");
      grad.setAttribute("x2", "0");
      grad.setAttribute("y2", "1");
      const s0 = document.createElementNS(NS, "stop");
      s0.setAttribute("offset", "0");
      s0.setAttribute("stop-color", stroke);
      s0.setAttribute("stop-opacity", "0.18");
      const s1 = document.createElementNS(NS, "stop");
      s1.setAttribute("offset", "1");
      s1.setAttribute("stop-color", stroke);
      s1.setAttribute("stop-opacity", "0");
      grad.appendChild(s0);
      grad.appendChild(s1);
      defs.appendChild(grad);
      svg.appendChild(defs);

      const area = document.createElementNS(NS, "polygon");
      const areaPts: [number, number][] = [
        [pts[0][0], y0],
        ...pts,
        [pts[pts.length - 1][0], y0],
      ];
      area.setAttribute("points", areaPts.map((p) => `${p[0]},${p[1]}`).join(" "));
      area.setAttribute("fill", `url(#${gid})`);
      area.setAttribute("stroke", "none");
      svg.appendChild(area);

      mkLine(pts, stroke, 2.2);
    }
    if (pts.length >= 1 && pts.length <= 24) {
      const surface = resolveColor("var(--surface)", "#fff");
      pts.forEach((p) => {
        const c = document.createElementNS(NS, "circle");
        c.setAttribute("cx", String(p[0]));
        c.setAttribute("cy", String(p[1]));
        c.setAttribute("r", "2.6");
        c.setAttribute("fill", stroke);
        c.setAttribute("stroke", surface);
        c.setAttribute("stroke-width", "1.4");
        svg.appendChild(c);
      });
    }
  }, [w, data, color, height, yMin, yMax, yTicks, autoY, series2, threshold, formatY, gid]);

  const n = data.length;
  const tipLeft =
    PAD_L + (hover == null || n <= 1 ? 0 : (hover / (n - 1)) * (w - PAD_L - PAD_R));

  return (
    <div
      className="roughAreaWrap"
      ref={wrapRef}
      style={{ position: "relative", width: "100%", height }}
      onMouseLeave={() => setHover(null)}
    >
      <svg
        ref={svgRef}
        width={w}
        height={height}
        style={{ display: "block", overflow: "visible" }}
        aria-hidden="true"
      />
      <div
        className="roughAreaHover"
        style={{ position: "absolute", top: 0, bottom: 0, left: PAD_L, right: PAD_R, display: "flex" }}
      >
        {data.map((_, i) => (
          <div
            key={i}
            style={{ flex: 1 }}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover((h) => (h === i ? null : h))}
          />
        ))}
      </div>
      {hover != null && renderTip && (
        <div
          className="survCurveTip"
          style={{
            position: "absolute",
            left: `${tipLeft}px`,
            top: 4,
            transform: "translateX(-50%)",
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          {renderTip(data[hover].raw, hover)}
        </div>
      )}
    </div>
  );
}
