"use client";
// Reusable inline-SVG mini charts. No Recharts dep.
// All scale to container width via viewBox + preserveAspectRatio.

import { CSSProperties, useState } from "react";

type HourPoint = Record<string, number | string | null>;

// ---------------------------------------------------------------------------
// Sparkline — small inline trend line for KPI cards
// ---------------------------------------------------------------------------

export function Sparkline({
  values,
  width = 120,
  height = 32,
  stroke = "currentColor",
  fill = "none",
}: {
  values: (number | null)[];
  width?: number;
  height?: number;
  stroke?: string;
  fill?: string;
}) {
  const valid = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (valid.length < 2) {
    return (
      <span style={{ color: "var(--subtle, #777)", fontSize: 10 }}>—</span>
    );
  }
  const minY = Math.min(...valid, 0);
  const maxY = Math.max(...valid, 1);
  const padY = 2;
  const span = maxY - minY || 1;
  const stepX = values.length > 1 ? width / (values.length - 1) : width;
  const sy = (v: number) => height - padY - ((v - minY) / span) * (height - padY * 2);
  const sx = (i: number) => i * stepX;
  let d = "";
  let drewFirst = false;
  values.forEach((v, i) => {
    if (typeof v !== "number" || !Number.isFinite(v)) return;
    d += `${drewFirst ? "L" : "M"}${sx(i).toFixed(1)} ${sy(v).toFixed(1)} `;
    drewFirst = true;
  });
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <path d={d.trim()} stroke={stroke} strokeWidth={1.6} fill={fill} />
      {valid.length > 0 ? (
        <circle
          cx={sx(values.length - 1)}
          cy={sy(valid[valid.length - 1])}
          r={2}
          fill={stroke}
        />
      ) : null}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// HourlyBars — 24 bars, each one hour of a metric. Hover shows raw value.
// ---------------------------------------------------------------------------

export function HourlyBars({
  hours,
  metric,
  label,
  color = "var(--accent, #0ea5e9)",
  height = 80,
  format,
}: {
  hours: HourPoint[];
  metric: string;
  label?: string;
  color?: string;
  height?: number;
  format?: (v: number) => string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const values = hours.map((h) => {
    const v = h[metric];
    return typeof v === "number" && Number.isFinite(v) ? v : 0;
  });
  const maxV = Math.max(...values, 1);
  const totalBars = values.length;
  const barW = totalBars > 0 ? 100 / totalBars : 100;
  const fmt = format ?? ((v: number) => v.toLocaleString());

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const idx = Math.floor((x / rect.width) * totalBars);
    if (idx >= 0 && idx < totalBars) setHovered(idx);
  };

  return (
    <div style={{ width: "100%", position: "relative" }}>
      {label ? (
        <p
          style={{
            margin: "0 0 4px 0",
            fontSize: 11,
            color: "var(--muted, #4c4c4c)",
            textTransform: "uppercase",
            fontWeight: 700,
            letterSpacing: 0.04,
          }}
        >
          {label}
        </p>
      ) : null}
      {/* Chart + hover overlay */}
      <div
        style={{ position: "relative", cursor: "crosshair" }}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHovered(null)}
      >
        {/* Hover tooltip */}
        {hovered !== null && (
          <div
            style={{
              position: "absolute",
              top: -4,
              left: `${((hovered + 0.5) / totalBars) * 100}%`,
              transform: "translate(-50%, -100%)",
              background: "#ffffff",
              color: "#475569",
              border: "1px solid #e5e7eb",
              padding: "6px 9px",
              borderRadius: 8,
              fontSize: 11.5,
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              fontWeight: 600,
              whiteSpace: "nowrap",
              pointerEvents: "none",
              zIndex: 10,
              boxShadow: "0 12px 28px rgba(15,23,42,0.16)",
            }}
          >
            {String(hours[hovered].hour).slice(11, 16)} · {fmt(values[hovered])}
          </div>
        )}
        <svg
          width="100%"
          height={height}
          viewBox={`0 0 100 ${height}`}
          preserveAspectRatio="none"
          aria-label={label ?? metric}
        >
          {values.map((v, i) => {
            const h = (v / maxV) * (height - 8);
            const x = i * barW;
            const isActive = hovered === i;
            return (
              <rect
                key={i}
                x={x + barW * 0.1}
                y={height - h}
                width={barW * 0.8}
                height={h}
                fill={color}
                opacity={isActive ? 1 : v > 0 ? 0.65 : 0.1}
                style={{ transition: "opacity .08s" }}
              />
            );
          })}
          {/* Hover highlight line */}
          {hovered !== null && (
            <line
              x1={(hovered + 0.5) * barW}
              x2={(hovered + 0.5) * barW}
              y1={0}
              y2={height}
              stroke="var(--ink, #17191c)"
              strokeWidth={0.3}
              opacity={0.3}
            />
          )}
          <line
            x1={0}
            x2={100}
            y1={height - 0.5}
            y2={height - 0.5}
            stroke="var(--line-soft, #f0f1f3)"
            strokeWidth={0.3}
          />
        </svg>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--subtle, #777)", marginTop: 2 }}>
        <span>-24h</span>
        <span>now</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Donut — categorical breakdown (e.g. blob_status)
// ---------------------------------------------------------------------------

export function Donut({
  slices,
  size = 110,
  thickness = 16,
  centerLabel,
  centerSubLabel,
}: {
  slices: { label: string; value: number; color: string }[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerSubLabel?: string;
}) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const r = (size - thickness) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="var(--line-soft, #f0f1f3)"
          strokeWidth={thickness}
        />
        {total > 0
          ? slices.map((s, i) => {
              const len = (s.value / total) * circ;
              const off = circ - acc;
              acc += len;
              return (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={thickness}
                  strokeDasharray={`${len} ${circ - len}`}
                  strokeDashoffset={off}
                  transform={`rotate(-90 ${cx} ${cy})`}
                />
              );
            })
          : null}
        {centerLabel ? (
          <text
            x={cx}
            y={cy - 2}
            textAnchor="middle"
            fontSize={size > 100 ? 16 : 12}
            fontWeight={800}
            fill="var(--ink, #17191c)"
          >
            {centerLabel}
          </text>
        ) : null}
        {centerSubLabel ? (
          <text
            x={cx}
            y={cy + 12}
            textAnchor="middle"
            fontSize={9}
            fill="var(--muted, #4c4c4c)"
          >
            {centerSubLabel}
          </text>
        ) : null}
      </svg>
      <ul
        style={{
          listStyle: "none",
          margin: 0,
          padding: 0,
          fontSize: 11,
          display: "flex",
          flexDirection: "column",
          gap: 4,
        }}
      >
        {slices.map((s, i) => {
          const pct = total > 0 ? (s.value / total) * 100 : 0;
          return (
            <li key={i} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 8, height: 8, background: s.color, borderRadius: 2 }} />
              <span style={{ minWidth: 110 }}>{s.label}</span>
              <strong>{pct.toFixed(1)}%</strong>
              <span style={{ color: "var(--subtle)" }}>({s.value.toLocaleString()})</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Gauge — horizontal bar with threshold marker (e.g. signing stake vs 67%)
// ---------------------------------------------------------------------------

export function Gauge({
  value,
  max = 100,
  thresholds = [{ at: 33, color: "var(--red, #b42318)" }, { at: 67, color: "var(--amber, #b54708)" }],
  label,
  unit = "%",
  height = 12,
  fillColor = "var(--accent, #0ea5e9)",
  style,
}: {
  value: number | null;
  max?: number;
  thresholds?: { at: number; color: string }[];
  label?: string;
  unit?: string;
  height?: number;
  fillColor?: string;
  style?: CSSProperties;
}) {
  const v = value === null || !Number.isFinite(value) ? 0 : Math.max(0, Math.min(max, value));
  const pct = (v / max) * 100;
  return (
    <div style={{ width: "100%", ...style }}>
      {label ? (
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--muted)", marginBottom: 4 }}>
          <span>{label}</span>
          <strong style={{ color: "var(--ink)" }}>
            {value === null ? "—" : `${value.toFixed(1)}${unit}`}
          </strong>
        </div>
      ) : null}
      <div style={{ position: "relative", height, background: "var(--surface-fog, #f4f4f5)", borderRadius: 3, overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", background: fillColor }} />
        {thresholds.map((t, i) => (
          <div
            key={i}
            title={`${t.at}${unit}`}
            style={{
              position: "absolute",
              left: `${(t.at / max) * 100}%`,
              top: 0,
              bottom: 0,
              width: 1,
              background: t.color,
            }}
          />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// KpiWithSparkline — KPI block with trend line under value
// ---------------------------------------------------------------------------

export function KpiWithSparkline({
  label,
  value,
  hint,
  state,
  trend,
  trendColor,
}: {
  label: string;
  value: string;
  hint?: string;
  state?: "good" | "warn" | "bad" | "unknown";
  trend?: (number | null)[];
  trendColor?: string;
}) {
  return (
    <div className="daKpi" data-state={state ?? undefined}>
      <p className="daKpiLabel">{label}</p>
      <p className="daKpiValue">{value}</p>
      {trend && trend.length > 1 ? (
        <div style={{ marginTop: 4, color: trendColor ?? "var(--accent, #0ea5e9)" }}>
          <Sparkline values={trend} width={140} height={28} />
        </div>
      ) : null}
      {hint ? <p className="daKpiHint">{hint}</p> : null}
    </div>
  );
}
