"use client";

import { useEffect, useRef, useState } from "react";
import { drawDonutRing } from "@/components/observatory/roughDonut";

type Segment = {
  label: string;
  value: number;
  valueLabel: string;
  color: string;
};

type Props = {
  title: string;
  subtitle?: string;
  segments: Segment[];
  total: string;
  totalLabel: string;
  /**
   * Whether to render the per-segment % column on the legend. Prototype Overview
   * doesn't show it (the absolute value carries the read at a glance, and the
   * percent crowds the row). Default true so existing call-sites are untouched.
   */
  showPercent?: boolean;
};

const SIZE = 168;
const STROKE = 15;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUM = 2 * Math.PI * RADIUS;

export function DonutChart({
  title,
  subtitle,
  segments,
  total,
  totalLabel,
  showPercent = true,
}: Props) {
  const sum = segments.reduce((s, seg) => s + seg.value, 0);
  const [hovered, setHovered] = useState<number | null>(null);
  const hoveredSeg = hovered !== null ? segments[hovered] : null;
  const hoveredPct = hoveredSeg && sum > 0 ? (hoveredSeg.value / sum) * 100 : null;

  const svgRef = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!svgRef.current) return;
    drawDonutRing(
      svgRef.current,
      segments.map((s) => ({ value: s.value, color: s.color })),
      { size: SIZE, thickness: STROKE, hovered },
    );
  }, [segments, hovered]);

  let offset = 0;

  return (
    <article className="donutCard" onMouseLeave={() => setHovered(null)}>
      <header className="donutHeader">
        <p className="eyebrow">{title}</p>
        {subtitle ? <p className="donutSubtitle">{subtitle}</p> : null}
      </header>

      <div className="donutBody">
        <div className="donutSvgWrap">
          <svg
            ref={svgRef}
            className="donutSvg"
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            style={{ overflow: "visible" }}
            role="img"
            aria-label={`${title} breakdown`}
          />
          {/* transparent overlay preserves per-segment hover hit-testing */}
          <svg
            className="donutSvg"
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            style={{ position: "absolute", inset: 0 }}
            aria-hidden="true"
          >
            {segments.map((seg, i) => {
              const portion = sum > 0 ? seg.value / sum : 0;
              const length = portion * CIRCUM;
              const dasharray = `${length} ${CIRCUM - length}`;
              const el = (
                <circle
                  key={seg.label}
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={RADIUS}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={STROKE}
                  strokeDasharray={dasharray}
                  strokeDashoffset={-offset}
                  transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
                  onMouseEnter={() => setHovered(i)}
                  style={{ cursor: "pointer" }}
                />
              );
              offset += length;
              return el;
            })}
          </svg>
          <div className="donutCenter">
            {hoveredSeg ? (
              <>
                <strong style={{ color: hoveredSeg.color }}>{hoveredSeg.valueLabel}</strong>
                <span>{hoveredSeg.label}</span>
                {hoveredPct !== null ? (
                  <span className="donutCenterPct">{hoveredPct.toFixed(1)}%</span>
                ) : null}
              </>
            ) : (
              <>
                <strong>{total}</strong>
                <span>{totalLabel}</span>
              </>
            )}
          </div>
        </div>

        <ul className="donutLegend">
          {segments.map((seg, i) => {
            const pct = sum > 0 ? (seg.value / sum) * 100 : 0;
            const isActive = hovered === i;
            const rowClass = [
              "donutLegendRow",
              isActive ? "active" : "",
              showPercent ? "" : "noPercent",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <li
                key={seg.label}
                onMouseEnter={() => setHovered(i)}
                className={rowClass}
              >
                <span className="donutSwatch" style={{ background: seg.color }} aria-hidden="true" />
                <span className="donutLegendLabel">{seg.label}</span>
                <span className="donutLegendValue">{seg.valueLabel}</span>
                {showPercent ? (
                  <span className="donutLegendPct">{pct.toFixed(1)}%</span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </article>
  );
}
