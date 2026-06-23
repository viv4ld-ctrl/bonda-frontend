"use client";

import { useMemo, useState } from "react";
import type { CelestiaUptimeSnapshot, CelestiaValidatorUptime } from "@/lib/celestia-staking";

// Bucket tabs matching the L&S panel histogram color tiers, so the user sees
// the same severity vocabulary across both pages.
type BucketKey = "all" | "p99" | "p95" | "p90" | "p50" | "p0";
type Bucket = {
  key: BucketKey;
  label: string;
  shortLabel: string;
  color: string;
  pred: (u: number, jailed: boolean) => boolean;
};

const BUCKETS: Bucket[] = [
  { key: "all", label: "All",                          shortLabel: "All",          color: "var(--ink, #0f172a)", pred: () => true },
  { key: "p99", label: "≥ 99% · healthy",               shortLabel: "≥ 99%",       color: "var(--green, #16803c)", pred: (u) => u >= 99 },
  // Lime moved further yellow-side (#84cc16) so it's visually distinct from
  // the deeper green at ≥99%. Prior #65a30d read as another green to most users.
  { key: "p95", label: "95 – 99% · slight slippage",    shortLabel: "95 – 99%",    color: "#84cc16",                pred: (u) => u >= 95 && u < 99 },
  { key: "p90", label: "90 – 95% · degraded",           shortLabel: "90 – 95%",    color: "#d97706",                pred: (u) => u >= 90 && u < 95 },
  { key: "p50", label: "50 – 90% · op concern",         shortLabel: "50 – 90%",    color: "var(--amber, #b54708)",  pred: (u) => u >= 50 && u < 90 },
  { key: "p0",  label: "< 50% · effectively dead",      shortLabel: "< 50%",       color: "var(--red, #b42318)",    pred: (u) => u < 50 },
];

function rowColor(uptime: number, jailed: boolean): string {
  if (jailed) return "var(--red, #b42318)";
  if (uptime >= 99) return "var(--green, #16803c)";
  if (uptime >= 95) return "#84cc16";
  if (uptime >= 90) return "#d97706";
  if (uptime >= 50) return "var(--amber, #b54708)";
  return "var(--red, #b42318)";
}

// Convert a CSS color expression to a translucent fill for active tab chip
// backgrounds. We don't need precision — a hex code maps to alpha 0.12,
// var(--...) names use a neutral grey-tinted alpha.
function tintFor(color: string): string {
  if (color.startsWith("#")) {
    // #RRGGBB → rgba with alpha 0.12
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, 0.12)`;
  }
  // var(--green, #16803c) → take the fallback hex
  const m = color.match(/#([0-9a-f]{6})/i);
  if (m) {
    const r = parseInt(m[1].slice(0, 2), 16);
    const g = parseInt(m[1].slice(2, 4), 16);
    const b = parseInt(m[1].slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, 0.12)`;
  }
  return "rgba(15, 23, 42, 0.06)";
}

export function CelestiaValidatorUptimeTabs({ snapshot }: { snapshot: CelestiaUptimeSnapshot }) {
  const [active, setActive] = useState<BucketKey>("all");

  // Pre-compute counts + best→worst sorted list once.
  const sorted = useMemo(
    () => [...snapshot.validators].sort((a, b) => b.uptimePct - a.uptimePct),
    [snapshot]
  );
  const counts = useMemo(() => {
    const c: Partial<Record<BucketKey, number>> = {};
    for (const b of BUCKETS) {
      c[b.key] = b.key === "all" ? sorted.length : sorted.filter((v) => b.pred(v.uptimePct, v.jailed)).length;
    }
    return c;
  }, [sorted]);

  const activeBucket = BUCKETS.find((b) => b.key === active) ?? BUCKETS[0];
  const visible: CelestiaValidatorUptime[] =
    active === "all" ? sorted : sorted.filter((v) => activeBucket.pred(v.uptimePct, v.jailed));

  return (
    <div>
      {/* Tab strip — chip/pill style. Active chip gets a tinted background +
          colored border + colored count badge, so the active state is
          unambiguous at a glance. Inactive chips are subtle ghost buttons. */}
      <div
        role="tablist"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
          marginBottom: 14,
        }}
      >
        {BUCKETS.map((b) => {
          const isActive = b.key === active;
          const n = counts[b.key] ?? 0;
          const disabled = n === 0 && b.key !== "all";
          return (
            <button
              key={b.key}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => setActive(b.key)}
              disabled={disabled}
              style={{
                appearance: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                background: isActive ? tintFor(b.color) : "transparent",
                border: isActive ? `1px solid ${b.color}` : "1px solid rgba(15,23,42,0.12)",
                borderRadius: 999,
                padding: "5px 12px",
                color: isActive ? b.color : disabled ? "rgba(15,23,42,0.25)" : "rgba(15,23,42,0.7)",
                fontSize: 12,
                fontWeight: isActive ? 700 : 500,
                cursor: disabled ? "not-allowed" : "pointer",
                letterSpacing: ".01em",
                transition: "background .15s, border-color .15s, color .15s",
              }}
            >
              <span>{b.shortLabel}</span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minWidth: 22,
                  height: 18,
                  padding: "0 6px",
                  borderRadius: 999,
                  fontSize: 10,
                  fontWeight: 700,
                  fontVariantNumeric: "tabular-nums",
                  background: isActive ? b.color : "rgba(15,23,42,0.06)",
                  color: isActive ? "#fff" : "rgba(15,23,42,0.55)",
                  lineHeight: 1,
                }}
              >
                {n}
              </span>
            </button>
          );
        })}
      </div>

      {/* Per-tab subtitle — same maxWidth + centered margin as the bar grid
          below, so the caption left edge aligns with the bar list rather
          than hugging the panel's left edge. */}
      <div
        style={{
          fontSize: 11,
          color: "var(--muted, rgba(15,23,42,0.6))",
          marginBottom: 10,
          maxWidth: 900,
          margin: "0 auto 10px",
        }}
      >
        {active === "all" ? (
          <>Showing all <strong>{visible.length}</strong> bonded validators, sorted by uptime (best → worst).</>
        ) : (
          <>
            <strong>{visible.length}</strong> validator{visible.length === 1 ? "" : "s"} in
            <span style={{ color: activeBucket.color, fontWeight: 600 }}> {activeBucket.label}</span> bucket.
          </>
        )}
      </div>

      {/* Bars — explicit grid template so the track column is constrained and
          doesn't stretch past the panel width. label(220) · track(flex, capped)
          · value(60) · meta(110). All cells stay on one line. */}
      {visible.length === 0 ? (
        <div style={{ padding: "24px 0", textAlign: "center", color: "var(--muted)" }}>
          No validators in this bucket.
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            // Cap the whole grid width so bars don't stretch across the full
            // panel on wide screens. margin: 0 auto centers the list within
            // the panel — left-aligning the prior version felt cramped on
            // the left + wasted on the right.
            gridTemplateColumns: "minmax(140px, 220px) minmax(120px, 1fr) 64px 110px",
            columnGap: 14,
            rowGap: 8,
            alignItems: "center",
            fontSize: 12,
            fontVariantNumeric: "tabular-nums",
            maxWidth: 900,
            margin: "0 auto",
          }}
        >
          {visible.map((v) => {
            const color = rowColor(v.uptimePct, v.jailed);
            const signed = v.signedBlocksWindow - v.missedBlocks;
            const label = v.moniker ?? v.consAddrBech32.slice(0, 16) + "…";
            return (
              <div key={v.consAddrBech32} style={{ display: "contents" }}>
                <span
                  title={v.consAddrBech32}
                  style={{
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    display: "flex",
                    gap: 6,
                    alignItems: "center",
                    fontWeight: 500,
                  }}
                >
                  {label}
                  {v.jailed ? (
                    <span style={{
                      background: "var(--red, #b42318)",
                      color: "#fff",
                      fontSize: 9,
                      padding: "1px 5px",
                      borderRadius: 8,
                      fontWeight: 700,
                      letterSpacing: ".03em",
                    }}>JAILED</span>
                  ) : null}
                </span>
                <div style={{
                  background: "rgba(15,23,42,0.05)",
                  borderRadius: 999,
                  height: 11,
                  position: "relative",
                  overflow: "hidden",
                }}>
                  <div style={{
                    width: `${Math.min(100, Math.max(0, v.uptimePct))}%`,
                    height: "100%",
                    background: color,
                    borderRadius: 999,
                    transition: "width .3s",
                  }} />
                </div>
                <span style={{ textAlign: "right", color, fontWeight: 600 }}>
                  {v.uptimePct.toFixed(2)}%
                </span>
                <span style={{ textAlign: "right", color: "rgba(15,23,42,0.5)", fontSize: 11 }}>
                  {signed.toLocaleString()} / {v.signedBlocksWindow.toLocaleString()}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
