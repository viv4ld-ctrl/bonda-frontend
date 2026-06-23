"use client";

import type {
  AvailLiveness,
  AvailNetworkStats,
  HourPoint,
  ObservatorySourceSummary,
} from "@/lib/api";
import type { AvailDasConfidence } from "@/app/da/[da]/page";
import { TrackedSparkline, type ChartPoint } from "@/components/EigendaCharts";
import { compactNumber, relativeTime } from "@/lib/format";
import {
  daAvailability,
  organicThroughput,
  formatBytes,
  formatBytesPerSec,
} from "@/lib/observatory/honestMetrics";

type State = "good" | "warn" | "bad" | "unknown";

type Props = {
  summary: ObservatorySourceSummary | null;
  liveness: AvailLiveness | null;
  dasConfidence: AvailDasConfidence | null;
  networkStats: AvailNetworkStats | null;
  trends: HourPoint[];
};

// ============================================================================
// AvailKpiTiles — EigenDA/Celestia-style KPI tile row for the Liveness section.
//
// Replaces the verbose multi-card layout (BlockProductionCard + BlockTimeCard +
// Settlement time card + Block size histogram) with 4 compact tiles that match
// the cross-DA visual vocabulary.
//
// Sparkline data:
//   - Posted   ← getDaTrends("avail").hourly.blobs (24h hourly)
//   - DAS conf ← getDaTrends("avail").hourly.avg_confidence
//   - Retrieve ← (no hourly source, value only)
//   - Settled  ← (no hourly source, value only)
// ============================================================================

export function AvailKpiTiles({ summary, liveness, dasConfidence, networkStats, trends }: Props) {
  // Posted — organic throughput in BYTES (the comparable unit); blob count is
  // kept secondary (organic blob size spans ~476× across DAs, so count alone
  // is not cross-DA comparable). Sparkline = hourly blob count (trend shape).
  const tp = organicThroughput(summary);
  // FIX (2026-06-05): trends.blobs is NULL in EVERY hour — it sums the dead
  // avail_appid_observations.blob_count (0 forever). Use blocks-per-hour
  // (populated) as the activity-trend proxy, same as the Retrieve/DAS tiles.
  const blobsSpark: ChartPoint[] = trendsToPoints(trends, "blocks");
  const postedState: State =
    tp.count24h == null ? "unknown" : tp.count24h >= 50 ? "good" : "warn";

  // Retrieve — DA-SIDE availability: our probe's own transport failures
  // (timeout / HTTP 5xx / RST / 429) are excluded; genuine + ambiguous
  // unavailability is kept. Falls back to the legacy rate pre-deploy.
  const av = daAvailability(summary);
  const retrievePct = av.rate;
  const retrieveState: State =
    retrievePct === null
      ? "unknown"
      : retrievePct >= 99
        ? "good"
        : retrievePct >= 95
          ? "warn"
          : "bad";

  // DAS available (avg confidence 24h + sparkline from hourly avg_confidence).
  // dasConfidence.avg_24h comes from block-availability fact rows (panel page);
  // sparkline source is the network-wide trends endpoint (DAS samples per hour
  // averaged) — may show empty if no hourly samples yet.
  const dasAvg = dasConfidence?.avg_24h ?? null;
  // Trends avg_confidence: the underlying avail_block_availability_samples.
  // confidence column has mixed-unit history — older rows fractional (0..1),
  // newer rows percent (0..100). Normalize the same way the panel page.tsx
  // does for dasConfidence.bins: `v > 1 ? v : v * 100`. Without this, recent
  // percent-stored values render as 99.9 × 100 = 9990.2% in the sparkline.
  const dasSpark: ChartPoint[] = trends
    .map((h) => {
      const raw = h.avg_confidence;
      const v = typeof raw === "number" ? raw : raw != null ? Number(raw) : NaN;
      const pct = Number.isFinite(v) ? (v > 1 ? v : v * 100) : NaN;
      return { x: String(h.hour ?? ""), y: pct };
    })
    .filter((p) => Number.isFinite(p.y));
  const dasState: State =
    dasAvg === null
      ? "unknown"
      : dasAvg >= 99
        ? "good"
        : dasAvg >= 95
          ? "warn"
          : "bad";

  // Settlement (avg time block published → availability settled).
  const settleAvg = liveness?.settlement_time?.avg_seconds ?? null;
  const settleP95 = liveness?.settlement_time?.p95_seconds ?? null;
  // Spec target: settled within a couple of block times (~60s = 3 blocks).
  // Tunable. Note: extras.liveness.settlement_time is BONDA LC-derived but
  // protocol-general (any LC sees similar settlement under normal conditions).
  const settleState: State =
    settleAvg === null
      ? "unknown"
      : settleAvg <= 60
        ? "good"
        : settleAvg <= 180
          ? "warn"
          : "bad";

  // Submit latency (WRITE side) — median of self-probe submit_latency_ms.
  // Pairs with settlement so the tile tells the full Write→Settle story
  // (was settle-only). Data already in liveness.self_probe_cadence.
  const submitLatMs = (liveness?.self_probe_cadence ?? [])
    .map((r) => r.submit_latency_ms)
    .filter((v): v is number => v != null && Number.isFinite(v))
    .sort((a, b) => a - b);
  const submitP50s = submitLatMs.length ? submitLatMs[Math.floor(submitLatMs.length / 2)] / 1000 : null;

  // Finality lag — GRANDPA finality health. head − finalized in blocks.
  // For Avail this is normally ~3 (GRANDPA partial-sync BFT). >30 means
  // validators can't agree on finality = real chain problem. Distinct from
  // LC sync_lag (= BONDA's LC ↔ head, self-health), this measures chain ↔
  // chain itself (head ↔ finalized).
  const head = networkStats?.latest_block ?? null;
  const finalized = networkStats?.finalized_block ?? null;
  const finalityLag = head !== null && finalized !== null ? Math.max(0, head - finalized) : null;
  const finalityState: State =
    finalityLag === null
      ? "unknown"
      : finalityLag <= 5
        ? "good"
        : finalityLag <= 30
          ? "warn"
          : "bad";

  return (
    <div className="gfa-grid" data-cols="5">
      <Stat
        label="Posted"
        meaning="data volume posted (24h)"
        value={
          tp.bytes24h != null
            ? formatBytes(tp.bytes24h)
            : tp.count24h != null
              ? compactNumber(tp.count24h, 0)
              : "—"
        }
        sub={
          tp.bytesPerSec != null
            ? `${formatBytesPerSec(tp.bytesPerSec)} · ${compactNumber(tp.count24h ?? 0, 0)} blobs`
            : summary?.last_posted_at
              ? `last ${relativeTime(summary.last_posted_at)}`
              : "last 24h"
        }
        state={postedState}
        spark={blobsSpark}
        sparkColor="var(--green)"
        sparkFormat={(v) => compactNumber(v, 0)}
        tip={
          <>
            <Row k="throughput 24h" v={formatBytes(tp.bytes24h)} />
            <Row k="rate" v={formatBytesPerSec(tp.bytesPerSec)} />
            <Row k="blobs 24h (organic)" v={(tp.count24h ?? 0).toLocaleString()} />
            <Row k="self-dispersed" v={`${tp.selfCount24h.toLocaleString()} (our probe)`} />
            <Row k="last posted" v={relativeTime(summary?.last_posted_at)} />
          </>
        }
      />
      <Stat
        label="Retrieve"
        meaning="probes that fetched data back"
        value={retrievePct !== null ? `${retrievePct.toFixed(2)}%` : "—"}
        sub={
          av.isHonest && av.probeFailures > 0
            ? `${compactNumber(av.attempts, 0)} probes · ${av.probeFailures} probe-side excl`
            : `${compactNumber(av.attempts, 0)} probes`
        }
        state={retrieveState}
        // Sparkline: blocks per hour (chain-liveness proxy, same pattern as
        // Celestia's Retrieve tile). Hourly per-bucket retrieval rate isn't
        // bucketed BE-side, so blocks-per-hour gives a usable "is the chain
        // moving?" trend signal next to the rate value.
        spark={trendsToPoints(trends, "blocks")}
        sparkColor="var(--blue)"
        sparkFormat={(v) => compactNumber(v, 0)}
        tip={
          <>
            <Row k="DA-side rate" v={retrievePct !== null ? `${retrievePct.toFixed(2)}%` : "—"} />
            <Row k="attempts (in-horizon)" v={av.attempts.toLocaleString()} />
            <Row k="DA-side failures" v={av.daFailures.toLocaleString()} />
            <Row k="probe-side excluded" v={av.isHonest ? `${av.probeFailures.toLocaleString()} (our infra)` : "n/a"} />
            <Row k="retention cliff" v="excluded from rate" />
          </>
        }
      />
      <Stat
        label="DAS available"
        meaning="available via light-client sampling"
        value={dasAvg !== null ? `${dasAvg.toFixed(2)}%` : "—"}
        sub={
          dasConfidence
            ? `avg of ${dasConfidence.bins.reduce((s, b) => s + b.count, 0).toLocaleString()} samples`
            : undefined
        }
        state={dasState}
        spark={dasSpark}
        sparkColor="var(--blue)"
        sparkFormat={(v) => `${v.toFixed(1)}%`}
        tip={
          dasConfidence ? (
            <>
              <Row k="samples 24h" v={dasConfidence.bins.reduce((s, b) => s + b.count, 0).toLocaleString()} />
              <Row k="failed blocks" v={dasConfidence.failed_blocks.length.toLocaleString()} />
              <Row k="avg confidence" v={`${dasConfidence.avg_24h.toFixed(2)}%`} />
            </>
          ) : null
        }
      />
      <Stat
        label="Settlement"
        meaning="submit → settle time"
        value={settleAvg !== null ? `${settleAvg.toFixed(1)}s` : "—"}
        sub={
          submitP50s != null
            ? `submit ${submitP50s.toFixed(1)}s → settle${settleP95 !== null ? ` · p95 ${settleP95.toFixed(1)}s` : ""}`
            : settleP95 !== null
              ? `p95 ${settleP95.toFixed(1)}s`
              : "avg block→settled"
        }
        state={settleState}
        tip={
          liveness?.settlement_time ? (
            <>
              <Row k="submit p50 (write)" v={submitP50s != null ? `${submitP50s.toFixed(1)}s` : "—"} />
              <Row k="samples" v={liveness.settlement_time.samples.toLocaleString()} />
              <Row k="avg" v={`${liveness.settlement_time.avg_seconds?.toFixed(1) ?? "—"}s`} />
              <Row k="p50" v={`${liveness.settlement_time.p50_seconds?.toFixed(1) ?? "—"}s`} />
              <Row k="p95" v={`${liveness.settlement_time.p95_seconds?.toFixed(1) ?? "—"}s`} />
              <Row k="max" v={`${liveness.settlement_time.max_seconds?.toFixed(1) ?? "—"}s`} />
            </>
          ) : null
        }
      />
      <Stat
        label="Finality"
        meaning="blocks until finalized"
        value={finalityLag !== null ? `${finalityLag} blk` : "—"}
        sub={finalized !== null ? `final ${finalized.toLocaleString()}` : "head ↔ finalized"}
        state={finalityState}
        tip={
          <>
            <Row k="head" v={head !== null ? head.toLocaleString() : "—"} />
            <Row k="finalized" v={finalized !== null ? finalized.toLocaleString() : "—"} />
            <Row k="lag" v={finalityLag !== null ? `${finalityLag} blocks` : "—"} />
            <Row k="model" v="GRANDPA partial-sync BFT (~3 lag normal)" />
          </>
        }
      />
    </div>
  );
}

// Re-uses the Eigenda Stat tile pattern (gfa-stat + gfa-tip CSS, shared with
// Celestia panel).
function Stat({
  label,
  value,
  sub,
  meaning,
  state,
  spark,
  sparkColor,
  sparkFormat,
  tip,
}: {
  label: string;
  value: string;
  sub?: string;
  meaning?: string;
  state: State;
  spark?: ChartPoint[];
  sparkColor?: string;
  sparkFormat?: (v: number) => string;
  tip?: React.ReactNode;
}) {
  return (
    <div className="gfa-stat" data-state={state}>
      <span className="gfa-stat-label">{label}</span>
      <span className="gfa-stat-value">{value}</span>
      {meaning ? <span className="gfa-stat-meaning">{meaning}</span> : null}
      {sub ? <span className="gfa-stat-sub">{sub}</span> : null}
      {spark && spark.length > 0 ? (
        <TrackedSparkline points={spark} color={sparkColor ?? "var(--blue)"} formatValue={sparkFormat} height={36} />
      ) : null}
      {tip ? <div className="gfa-tip">{tip}</div> : null}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="gfa-tip-row">
      <span>{k}</span>
      <span>{v}</span>
    </div>
  );
}

function trendsToPoints(hourly: HourPoint[], key: string): ChartPoint[] {
  return hourly
    .map((h) => {
      const raw = h[key];
      const v = typeof raw === "number" ? raw : raw != null ? Number(raw) : NaN;
      return { x: String(h.hour ?? ""), y: v };
    })
    .filter((p) => Number.isFinite(p.y));
}
