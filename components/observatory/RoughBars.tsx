"use client";

/**
 * <RoughBars> — horizontal clean bar chart, one "label · track+fill · value"
 * row per datum. Pure HTML/flex (no SVG), so hover + non-linear scaling are
 * trivial. Per-bar colour is supported (defaults to one hue).
 *
 *  - scale="sqrt" compresses a dominant outlier (e.g. Ethereum's TVS, which is
 *    ~47× the next DA) so the smaller bars stay readable instead of collapsing
 *    to slivers; `minFraction` floors tiny bars so they never vanish. The value
 *    LABELS stay exact — only bar WIDTHS are scaled.
 *  - showPct reveals each row's TRUE share (value ÷ total) in the value slot on
 *    hover — so the compressed bars don't hide the real proportion.
 */

import { useState } from "react";

export type RoughBarDatum = {
  label: string;
  value: number;
  /** right-edge caption; falls back to the raw value */
  valueLabel?: string;
  /** per-bar colour (CSS literal or var()); falls back to `color` */
  color?: string;
};

export function RoughBars({
  bars,
  max,
  color = "var(--cyan)",
  rowHeight = 28,
  barHeight = 15,
  labelWidth = 190,
  valueWidth = 58,
  scale = "linear",
  minFraction = 0,
  showPct = false,
}: {
  bars: RoughBarDatum[];
  max?: number;
  color?: string;
  rowHeight?: number;
  barHeight?: number;
  labelWidth?: number;
  valueWidth?: number;
  /** width scale: linear (true ratio) or sqrt (compress a dominant outlier) */
  scale?: "linear" | "sqrt";
  /** floor for a positive bar's width fraction, so tiny bars stay visible */
  minFraction?: number;
  /** reveal the true share (value ÷ total) in the value slot on hover */
  showPct?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const mx = max ?? Math.max(1, ...bars.map((b) => b.value));
  const sum = bars.reduce((s, b) => s + Math.max(0, b.value), 0) || 1;

  const fraction = (v: number): number => {
    const val = Math.max(0, v);
    let f = scale === "sqrt" ? Math.sqrt(val) / Math.sqrt(mx) : val / mx;
    if (!Number.isFinite(f)) f = 0;
    f = Math.max(0, Math.min(1, f));
    if (val > 0 && minFraction > 0) f = Math.max(minFraction, f);
    return f;
  };

  return (
    <div className="rbars">
      {bars.map((b, i) => {
        const pct = (Math.max(0, b.value) / sum) * 100;
        const showingPct = showPct && hover === i;
        return (
          <div
            key={i}
            className="rbarsRow"
            style={{ height: rowHeight }}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover((h) => (h === i ? null : h))}
          >
            <span className="rbarsLabel" style={{ width: labelWidth }}>
              {b.label}
            </span>
            <div className="rbarsTrack" style={{ height: barHeight }}>
              <div
                className="rbarsFill"
                style={{
                  width: `${fraction(b.value) * 100}%`,
                  height: barHeight,
                  background: b.color ?? color,
                }}
              />
            </div>
            <span
              className="rbarsValue"
              style={{ width: valueWidth, color: showingPct ? (b.color ?? color) : undefined }}
            >
              {showingPct ? `${pct.toFixed(pct < 1 ? 2 : 1)}%` : (b.valueLabel ?? String(b.value))}
            </span>
          </div>
        );
      })}
    </div>
  );
}
