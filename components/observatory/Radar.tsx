/**
 * Pentagon radar — the 5-axis signature.
 *
 * Direct TSX translation of design_handoff/prototype/components.jsx::Radar.
 * Pure SVG, no recharts (recharts is reserved for time-series cards; radar
 * geometry is small + bespoke enough that hand-rolled SVG reads cleaner).
 *
 * Empty state (`scores == null`) is a first-class case (handoff Q1 / AP1):
 * we render the empty pentagon and a "Not yet measured" label, never a 0.
 *
 * `labels` controls how axis names render around the polygon:
 *   - "full" : name + per-axis ★ tally (used on Detail Reality tab)
 *   - "name" : name only (Overview comparison cards in PR #2)
 *   - "num"  : "01".."05" numerals (compact thumbnail)
 *   - "none" : geometry only
 */

import type { AxisDef } from "@/lib/observatory/axes";
import { SCALE_MAX } from "@/lib/observatory/axes";
import { AXIS_BAND_COLOR } from "@/lib/observatory/baselines";
import type { AxisScore } from "@/lib/observatory/reality";

type RadarProps = {
  axes: readonly AxisDef[];
  scores: readonly AxisScore[] | null;
  /** Brand color used for the data polygon (fill 14% / stroke 100%). */
  brand: string;
  size?: number;
  labels?: "full" | "name" | "num" | "none";
  /** When true, axis labels link to `#axis-<id>` (the detail-page drilldown). */
  anchorAxes?: boolean;
  /**
   * When provided, axis labels become clickable selectors (calls back with the
   * axis id) instead of anchors — used by the interactive Reality explorer.
   * Takes precedence over `anchorAxes`.
   */
  onAxisSelect?: (id: string) => void;
  /** Currently-selected axis id (highlights its label) when interactive. */
  selectedAxis?: string | null;
  /**
   * Optional pre-translated labels — Radar stays server-safe (no
   * useTranslations) so each caller passes the i18n strings explicitly.
   * Defaults are the English copy, so legacy / un-migrated callers
   * keep working.
   */
  ariaFilledLabel?: string;
  ariaEmptyLabel?: string;
  emptyLabelFull?: string;
  emptyLabelShort?: string;
};

function polar(cx: number, cy: number, r: number, angleDeg: number): [number, number] {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

export function Radar({
  axes,
  scores,
  brand,
  size = 320,
  labels = "full",
  anchorAxes = false,
  onAxisSelect,
  selectedAxis = null,
  ariaFilledLabel = "5-axis pentagon radar",
  ariaEmptyLabel = "Pentagon radar, not yet measured",
  emptyLabelFull = "Not yet measured",
  emptyLabelShort = "not measured",
}: RadarProps) {
  const compact = labels !== "full";
  // The polygon needs room outside maxR for the axis labels; tighter when
  // labels are compact.
  const maxR = size * (labels === "full" ? 0.32 : labels === "name" ? 0.27 : 0.3);
  const cx = size / 2;
  const cy = size / 2 + (compact ? 2 : 6);
  const n = axes.length;
  const rings = Array.from({ length: SCALE_MAX }, (_, i) => i + 1);
  const empty = !scores;
  const labelGap = labels === "full" ? 18 : 11;

  const ringPath = (lvl: number): string =>
    axes
      .map((_, i) => polar(cx, cy, (lvl / SCALE_MAX) * maxR, i * (360 / n)).join(","))
      .join(" ");

  const dataPts: Array<[number, number]> = !empty
    ? axes.map((ax, i) => {
        const sc = scores.find((s) => s.axisId === ax.id);
        const r = sc ? sc.radius : 0; // 0–1 normalized (= sum/9 for a full axis)
        return polar(cx, cy, r * maxR, i * (360 / n));
      })
    : [];

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ width: "100%", height: "auto", maxWidth: size, overflow: "visible" }}
      className={empty ? "radarEmpty" : undefined}
      role="img"
      aria-label={empty ? ariaEmptyLabel : ariaFilledLabel}
    >
      {/* concentric pentagons (1..SCALE_MAX) */}
      {rings.map((lvl) => (
        <polygon
          key={lvl}
          points={ringPath(lvl)}
          fill="none"
          stroke="var(--line)"
          strokeWidth={lvl === SCALE_MAX ? 1.4 : 1}
        />
      ))}
      {/* spokes + axis labels */}
      {axes.map((ax, i) => {
        const [ex, ey] = polar(cx, cy, maxR, i * (360 / n));
        const [lx, ly] = polar(cx, cy, maxR + labelGap, i * (360 / n));
        const nx = lx - cx;
        const ny = ly - cy;
        const anchor: "start" | "middle" | "end" =
          nx > 6 ? "start" : nx < -6 ? "end" : "middle";
        const vAdj = ny < -6 ? -8 : 0;
        const sc = !empty ? scores.find((s) => s.axisId === ax.id) : undefined;
        // Stars at the vertex (band+1 of 4) — no raw score number. Partial
        // axes (a null sub-property) have no band, so they show a dash.
        const filled = sc && sc.band != null ? sc.band + 1 : 0;
        const starText = sc
          ? sc.band != null
            ? "★".repeat(filled) + "☆".repeat(4 - filled)
            : "—"
          : "—";
        const starFill = sc ? AXIS_BAND_COLOR[sc.bandKey] : "var(--subtle)";
        return (
          <g key={ax.id}>
            <line
              x1={cx}
              y1={cy}
              x2={ex}
              y2={ey}
              stroke="var(--line-soft)"
              strokeWidth={1}
            />
            {labels === "num" && (
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                style={{
                  fontFamily: "var(--mono)",
                  fontSize: 10,
                  fontWeight: 600,
                  fill: "var(--subtle)",
                }}
              >
                {ax.num}
              </text>
            )}
            {labels === "name" && (
              <text
                x={lx}
                y={ly}
                textAnchor={anchor}
                dominantBaseline="middle"
                style={{
                  fontSize: 8.5,
                  fontWeight: 600,
                  // Faded label color when there are no scores (Cel/Avail
                  // empty pentagon) matches the prototype — the labels
                  // shouldn't compete for attention with the "not measured"
                  // centerpiece. Scored cards keep the regular muted color.
                  fill: empty ? "var(--subtle)" : "var(--muted)",
                  opacity: empty ? 0.65 : 1,
                  paintOrder: "stroke",
                  stroke: "var(--surface)",
                  strokeWidth: 3.4,
                  strokeLinejoin: "round",
                }}
              >
                {ax.label}
              </text>
            )}
            {labels === "full" &&
              (() => {
                const lbl = (
              <>
                <text
                  x={lx}
                  y={ly + vAdj}
                  textAnchor={anchor}
                  dominantBaseline="middle"
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    fill: "var(--muted)",
                    paintOrder: "stroke",
                    stroke: "var(--surface)",
                    strokeWidth: 3.6,
                    strokeLinejoin: "round",
                  }}
                >
                  {ax.label}
                </text>
                <text
                  x={lx}
                  y={ly + 13 + vAdj}
                  textAnchor={anchor}
                  dominantBaseline="middle"
                  style={{
                    fontSize: 10,
                    letterSpacing: "0.5px",
                    fill: starFill,
                    paintOrder: "stroke",
                    stroke: "var(--surface)",
                    strokeWidth: 3.6,
                    strokeLinejoin: "round",
                  }}
                >
                  {starText}
                </text>
              </>
                );
                return onAxisSelect ? (
                  <g
                    role="button"
                    tabIndex={0}
                    onClick={() => onAxisSelect(ax.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onAxisSelect(ax.id);
                      }
                    }}
                    className={`radarAxisLink${selectedAxis === ax.id ? " radarAxisSel" : ""}`}
                    style={{ cursor: "pointer" }}
                  >
                    {lbl}
                  </g>
                ) : anchorAxes ? (
                  <a href={`#axis-${ax.id}`} className="radarAxisLink" style={{ cursor: "pointer" }}>
                    {lbl}
                  </a>
                ) : (
                  lbl
                );
              })()}
          </g>
        );
      })}
      {/* data polygon */}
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
            const sc = scores.find((s) => s.axisId === axes[i].id);
            const bandColor = sc && !sc.partial ? AXIS_BAND_COLOR[sc.bandKey] : "var(--risk-none)";
            return (
              <circle
                key={axes[i].id}
                cx={p[0]}
                cy={p[1]}
                r={compact ? 3 : 4}
                fill={bandColor}
                stroke="#fff"
                strokeWidth={1.5}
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
          style={{
            fontSize: compact ? 9.5 : 12,
            fontWeight: 600,
            fill: "var(--risk-none)",
          }}
        >
          {compact ? emptyLabelShort : emptyLabelFull}
        </text>
      )}
    </svg>
  );
}
