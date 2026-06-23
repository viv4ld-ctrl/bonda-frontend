"use client";

import { Fragment, useMemo, useState } from "react";
import { RoughBarFill } from "@/components/observatory/RoughBarFill";
import type {
  AvailChainEventsResponse,
  AvailValidatorParticipation,
  AvailValidatorParticipationRow,
} from "@/lib/api";

// Bucket tabs mirroring AvailValidatorParticipationCard's histogram. Adds an
// "All" tab + an "Events" tab that surfaces validators with recent
// slash/offline/chilled events (useful at the /network/avail showcase level).
type BucketKey = "all" | "p0" | "p1" | "p2_3" | "p4plus" | "events";
type Bucket = {
  key: BucketKey;
  shortLabel: string;
  longLabel: string;
  color: string;
};

const BUCKETS: Bucket[] = [
  { key: "all",     shortLabel: "All",          longLabel: "All active validators",         color: "var(--ink, #0f172a)" },
  { key: "p0",      shortLabel: "0 blocks",     longLabel: "0 blocks · idle this session",   color: "#94a3b8" },
  { key: "p1",      shortLabel: "1 block",      longLabel: "1 block · authored once",        color: "var(--green, #16803c)" },
  { key: "p2_3",    shortLabel: "2 – 3",        longLabel: "2 – 3 blocks · active",          color: "#0ea5e9" },
  { key: "p4plus",  shortLabel: "4+",           longLabel: "4+ blocks · high producer",      color: "var(--amber, #b54708)" },
  { key: "events",  shortLabel: "Events",       longLabel: "Validators with recent slash / offline / chilled events", color: "var(--red, #b42318)" },
];

function tintFor(color: string): string {
  if (color.startsWith("#")) {
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, 0.12)`;
  }
  const m = color.match(/#([0-9a-f]{6})/i);
  if (m) {
    const r = parseInt(m[1].slice(0, 2), 16);
    const g = parseInt(m[1].slice(2, 4), 16);
    const b = parseInt(m[1].slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, 0.12)`;
  }
  return "rgba(15, 23, 42, 0.06)";
}

function colorFor(authored: number): string {
  if (authored === 0) return "#94a3b8";
  if (authored === 1) return "var(--green, #16803c)";
  if (authored <= 3) return "#0ea5e9";
  return "var(--amber, #b54708)";
}

function bucketPred(key: BucketKey): (n: number) => boolean {
  switch (key) {
    case "all":     return () => true;
    case "p0":      return (n) => n === 0;
    case "p1":      return (n) => n === 1;
    case "p2_3":    return (n) => n >= 2 && n <= 3;
    case "p4plus":  return (n) => n >= 4;
    case "events":  return () => true;   // filtered separately by event map
  }
}

type AugmentedValidator = AvailValidatorParticipationRow & {
  events: { offline: number; slashed: number; chilled: number };
};

export function AvailValidatorActivityTabs({
  participation,
  chainEvents,
}: {
  participation: AvailValidatorParticipation;
  chainEvents: AvailChainEventsResponse | null;
}) {
  const [active, setActive] = useState<BucketKey>("all");

  // Pre-build per-validator event tally (last 7d).
  const eventsByValidator = useMemo(() => {
    const m = new Map<string, { offline: number; slashed: number; chilled: number }>();
    if (!chainEvents) return m;
    for (const evt of chainEvents.events) {
      if (!evt.validator_address) continue;
      const cur = m.get(evt.validator_address) ?? { offline: 0, slashed: 0, chilled: 0 };
      if (evt.event === "SomeOffline") cur.offline += 1;
      else if (evt.event === "Slashed") cur.slashed += 1;
      else if (evt.event === "Chilled") cur.chilled += 1;
      m.set(evt.validator_address, cur);
    }
    return m;
  }, [chainEvents]);

  // Sorted best→worst, attach event tallies.
  const augmented: AugmentedValidator[] = useMemo(
    () =>
      [...participation.validators]
        .sort((a, b) => b.authored_blocks_total - a.authored_blocks_total)
        .map((v) => ({
          ...v,
          events: eventsByValidator.get(v.validator_address) ?? { offline: 0, slashed: 0, chilled: 0 },
        })),
    [participation, eventsByValidator]
  );

  const counts = useMemo(() => {
    const c: Record<BucketKey, number> = {
      all: augmented.length,
      p0: 0, p1: 0, p2_3: 0, p4plus: 0, events: 0,
    };
    for (const v of augmented) {
      if (v.authored_blocks_total === 0) c.p0 += 1;
      else if (v.authored_blocks_total === 1) c.p1 += 1;
      else if (v.authored_blocks_total <= 3) c.p2_3 += 1;
      else c.p4plus += 1;
      if (v.events.slashed + v.events.offline + v.events.chilled > 0) c.events += 1;
    }
    return c;
  }, [augmented]);

  const activeBucket = BUCKETS.find((b) => b.key === active) ?? BUCKETS[0];
  const visible: AugmentedValidator[] =
    active === "events"
      ? augmented.filter((v) => v.events.slashed + v.events.offline + v.events.chilled > 0)
      : augmented.filter((v) => bucketPred(active)(v.authored_blocks_total));

  return (
    <div>
      {/* Tab strip — chip/pill style with count badge */}
      <div role="tablist" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
        {BUCKETS.map((b) => {
          const isActive = b.key === active;
          const n = counts[b.key];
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
              }}
            >
              <span>{b.shortLabel}</span>
              <span style={{
                display: "inline-flex", alignItems: "center", justifyContent: "center",
                minWidth: 22, height: 18, padding: "0 6px",
                borderRadius: 999, fontSize: 10, fontWeight: 700,
                fontVariantNumeric: "tabular-nums",
                background: isActive ? b.color : "rgba(15,23,42,0.06)",
                color: isActive ? "#fff" : "rgba(15,23,42,0.55)",
                lineHeight: 1,
              }}>
                {n}
              </span>
            </button>
          );
        })}
      </div>

      {/* Subtitle */}
      <div style={{
        fontSize: 11, color: "var(--muted, rgba(15,23,42,0.6))",
        marginBottom: 10, maxWidth: 900, margin: "0 auto 10px",
      }}>
        <strong style={{ color: "var(--ink)" }}>{visible.length}</strong>
        <span> {activeBucket.longLabel.toLowerCase()}</span>
      </div>

      {/* Bar list */}
      {visible.length === 0 ? (
        <div style={{ padding: "24px 0", textAlign: "center", color: "var(--muted)" }}>
          No validators in this bucket.
        </div>
      ) : (
        <div style={{
          display: "grid",
          gridTemplateColumns: "minmax(200px, 280px) minmax(120px, 1fr) auto auto",
          columnGap: 14, rowGap: 8,
          alignItems: "center",
          fontSize: 12, fontVariantNumeric: "tabular-nums",
          maxWidth: 900, margin: "0 auto",
        }}>
          {visible.map((v) => {
            const labelShort = v.validator_address.length > 22
              ? `${v.validator_address.slice(0, 10)}…${v.validator_address.slice(-6)}`
              : v.validator_address;
            const color = colorFor(v.authored_blocks_total);
            // Bar width as % of max authored across the visible bucket
            const maxAuthored = Math.max(1, ...visible.map((x) => x.authored_blocks_total));
            const pct = (v.authored_blocks_total / maxAuthored) * 100;
            return (
              <Fragment key={v.validator_address}>
                <span title={v.validator_address} style={{
                  fontFamily: "ui-monospace, SFMono-Regular, monospace",
                  fontSize: 11,
                  display: "flex", alignItems: "center", gap: 6,
                  overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                }}>
                  {labelShort}
                  {v.events.slashed > 0 ? (
                    <span style={{
                      background: "var(--red, #b42318)", color: "#fff", fontSize: 9,
                      padding: "1px 5px", borderRadius: 8, fontWeight: 700,
                    }}>SLASHED {v.events.slashed}</span>
                  ) : null}
                  {v.events.offline > 0 ? (
                    <span style={{
                      background: "var(--amber, #b54708)", color: "#fff", fontSize: 9,
                      padding: "1px 5px", borderRadius: 8, fontWeight: 700,
                    }}>OFFLINE {v.events.offline}</span>
                  ) : null}
                </span>
                <div>
                  <RoughBarFill pct={pct} color={color} height={11} />
                </div>
                <span style={{ textAlign: "right", color, fontWeight: 600, minWidth: 70 }}>
                  {v.authored_blocks_total} block{v.authored_blocks_total === 1 ? "" : "s"}
                </span>
                <span style={{ color: "var(--muted)", fontSize: 11, minWidth: 70, textAlign: "right" }}>
                  {v.heartbeat_received_latest === true ? "♥ heartbeat" : v.heartbeat_received_latest === false ? "no heartbeat" : "—"}
                </span>
              </Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
