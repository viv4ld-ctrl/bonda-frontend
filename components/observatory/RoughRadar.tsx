/**
 * RoughRadar — the 5-axis pentagon used by the Reality scrollytelling explorer
 * (and, via the same API, compact cards / empty states). Clean geometric SVG:
 * concentric pentagons, soft spokes, a brand-tinted data polygon and
 * band-coloured vertices — matching the shared <Radar>. `activeAxis` enlarges
 * the in-view vertex and bolds its label (the explorer's scroll-driven
 * highlight); axis names link to the `#axis-<id>` drilldown.
 *
 * (Formerly a roughjs hand-drawn variant — now clean, matching the modern chart
 * set. `animate` is accepted for call-site compatibility; the radar is static.)
 */

import type { AxisDef } from "@/lib/observatory/axes";
import { SCALE_MAX } from "@/lib/observatory/axes";
import { AXIS_BAND_COLOR } from "@/lib/observatory/baselines";
import type { AxisScore } from "@/lib/observatory/reality";

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

type Props = {
  axes: readonly AxisDef[];
  scores: readonly AxisScore[] | null;
  /** Brand hex for the data polygon. */
  brand: string;
  size?: number;
  /** Currently in-view axis id (enlarges its vertex + bolds its label). */
  activeAxis?: string | null;
  ariaLabel?: string;
  /** Axis label style: names (default), compact numerals, or none. */
  labels?: "name" | "num" | "none";
  /** Accepted for call-site compatibility; the clean radar is static. */
  animate?: boolean;
  /** Centre text shown when scores are null (unscored DA). */
  emptyLabel?: string;
};

export function RoughRadar({
  axes,
  scores,
  brand,
  size = 356,
  activeAxis = null,
  ariaLabel = "5-axis pentagon radar",
  labels = "name",
  emptyLabel = "not measured",
}: Props) {
  const cx = size / 2;
  const cy = size / 2 + 6;
  const maxR = size * 0.32;
  const n = axes.length;
  const labelGap = 18;
  const empty = !scores || !scores.length;
  const rings = Array.from({ length: SCALE_MAX }, (_, i) => i + 1);

  const ringPts = (lvl: number): string =>
    axes
      .map((_, i) => polar(cx, cy, (lvl / SCALE_MAX) * maxR, i * (360 / n)).join(","))
      .join(" ");

  const dataPts: Array<[number, number]> = !empty
    ? axes.map((ax, i) => {
        const sc = scores!.find((s) => s.axisId === ax.id);
        const r = sc ? sc.radius : 0;
        return polar(cx, cy, r * maxR, i * (360 / n));
      })
    : [];

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ width: "100%", height: "auto", maxWidth: size, overflow: "visible" }}
      role="img"
      aria-label={ariaLabel}
    >
      {/* concentric pentagons */}
      {rings.map((lvl) => (
        <polygon
          key={lvl}
          points={ringPts(lvl)}
          fill="none"
          stroke="var(--line)"
          strokeWidth={lvl === SCALE_MAX ? 1.4 : 1}
        />
      ))}
      {/* spokes */}
      {axes.map((ax, i) => {
        const [ex, ey] = polar(cx, cy, maxR, i * (360 / n));
        return (
          <line key={ax.id} x1={cx} y1={cy} x2={ex} y2={ey} stroke="var(--line-soft)" strokeWidth={1} />
        );
      })}
      {/* data polygon + vertices (truthful — uses real sc.radius) */}
      {!empty && (
        <>
          <polygon
            points={dataPts.map((p) => p.join(",")).join(" ")}
            fill={brand}
            fillOpacity={0.14}
            stroke={brand}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          {dataPts.map((p, i) => {
            const sc = scores!.find((s) => s.axisId === axes[i].id);
            const col = sc && !sc.partial ? AXIS_BAND_COLOR[sc.bandKey] : "var(--risk-none)";
            const isActive = axes[i].id === activeAxis;
            return (
              <circle
                key={axes[i].id}
                cx={p[0]}
                cy={p[1]}
                r={isActive ? 7 : 4}
                fill={col}
                stroke="var(--surface)"
                strokeWidth={1.6}
                style={{ transition: "r .2s ease" }}
              />
            );
          })}
        </>
      )}
      {empty && (
        <text
          x={cx}
          y={cy}
          textAnchor="middle"
          dominantBaseline="middle"
          style={{ fontSize: labels === "num" ? 9.5 : 12, fontWeight: 600, fill: "var(--risk-none)" }}
        >
          {emptyLabel}
        </text>
      )}
      {/* axis labels — compact numerals or names with a drilldown anchor */}
      {labels !== "none" &&
        axes.map((ax, i) => {
          const [lx, ly] = polar(cx, cy, maxR + labelGap, i * (360 / n));
          if (labels === "num") {
            return (
              <text
                key={ax.id}
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 10,
                  fontWeight: 600,
                  fill: "var(--muted)",
                  paintOrder: "stroke",
                  stroke: "var(--surface)",
                  strokeWidth: 3,
                  strokeLinejoin: "round",
                }}
              >
                {ax.num}
              </text>
            );
          }
          const dx = lx - cx;
          const anchor: "start" | "middle" | "end" = dx > 6 ? "start" : dx < -6 ? "end" : "middle";
          const isActive = ax.id === activeAxis;
          return (
            <a key={ax.id} href={`#axis-${ax.id}`} className="rrAxisLink">
              <text
                x={lx}
                y={ly}
                textAnchor={anchor}
                dominantBaseline="middle"
                style={{
                  fontSize: isActive ? 12.5 : 11,
                  fontWeight: isActive ? 700 : 600,
                  fill: isActive ? "var(--ink)" : "var(--muted)",
                  paintOrder: "stroke",
                  stroke: "var(--surface)",
                  strokeWidth: 3.6,
                  strokeLinejoin: "round",
                  cursor: "pointer",
                }}
              >
                {ax.label}
              </text>
            </a>
          );
        })}
    </svg>
  );
}
