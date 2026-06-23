import type { ObservatorySourceSummary } from "@/lib/api";
import {
  daAvailability,
  organicThroughput,
  formatBytes,
  formatBytesPerSec,
} from "@/lib/observatory/honestMetrics";
import { compactNumber, relativeTime } from "@/lib/format";

type State = "good" | "warn" | "bad" | "unknown";

// ============================================================================
// ActivityCoreTiles — the cross-DA honest CORE every DA's Activity tab leads
// with, so the 4 bespoke panels stop diverging:
//
//   Posted    = organic THROUGHPUT in bytes (blob count is not cross-DA
//               comparable — organic blob size spans ~476×), count secondary,
//               self-probe share explicit.
//   Retrieve  = DA-SIDE availability — our own probe's transport failures
//               (timeout / HTTP 5xx / RST / 429) are excluded; genuine +
//               ambiguous unavailability is kept.
//
// Values come from lib/observatory/honestMetrics (single source of truth), with
// a legacy fallback so it renders before the honest-metrics backend deploy.
// Uses the shared gfa-stat tile vocabulary (same as the per-DA panels).
// ============================================================================

export function ActivityCoreTiles({ summary }: { summary: ObservatorySourceSummary | null }) {
  const tp = organicThroughput(summary);
  const av = daAvailability(summary);

  const postedState: State =
    tp.count24h == null ? "unknown" : tp.count24h >= 50 ? "good" : "warn";
  const retrieveState: State =
    av.rate == null ? "unknown" : av.rate >= 99 ? "good" : av.rate >= 95 ? "warn" : "bad";

  return (
    <div className="gfa-grid" data-cols="2">
      {/* Posted — organic throughput (bytes) */}
      <div className="gfa-stat" data-state={postedState === "unknown" ? undefined : postedState}>
        <span className="gfa-stat-label">Posted</span>
        <span className="gfa-stat-value">
          {tp.bytes24h != null
            ? formatBytes(tp.bytes24h)
            : tp.count24h != null
              ? compactNumber(tp.count24h, 0)
              : "—"}
        </span>
        <span className="gfa-stat-meaning">data volume posted (24h)</span>
        <span className="gfa-stat-sub">
          {tp.bytesPerSec != null
            ? `${formatBytesPerSec(tp.bytesPerSec)} · ${compactNumber(tp.count24h ?? 0, 0)} blobs (organic)`
            : "organic, last 24h"}
        </span>
        <div className="gfa-tip">
          <Row k="throughput 24h" v={formatBytes(tp.bytes24h)} />
          <Row k="rate" v={formatBytesPerSec(tp.bytesPerSec)} />
          <Row k="blobs 24h (organic)" v={(tp.count24h ?? 0).toLocaleString()} />
          <Row k="self-dispersed" v={`${tp.selfCount24h.toLocaleString()} (our probe)`} />
          <Row k="last posted" v={relativeTime(summary?.last_posted_at)} />
        </div>
      </div>
      {/* Retrieve — DA-side availability (probe-side transport noise removed) */}
      <div className="gfa-stat" data-state={retrieveState === "unknown" ? undefined : retrieveState}>
        <span className="gfa-stat-label">Retrieve</span>
        <span className="gfa-stat-value">{av.rate != null ? `${av.rate.toFixed(2)}%` : "—"}</span>
        <span className="gfa-stat-meaning">probes that fetched data back</span>
        <span className="gfa-stat-sub">
          {av.isHonest && av.probeFailures > 0
            ? `${compactNumber(av.attempts, 0)} probes · ${av.probeFailures} probe-side excl`
            : `${compactNumber(av.attempts, 0)} probes · DA-side`}
        </span>
        <div className="gfa-tip">
          <Row k="DA-side rate" v={av.rate != null ? `${av.rate.toFixed(2)}%` : "—"} />
          <Row k="attempts (in-horizon)" v={av.attempts.toLocaleString()} />
          <Row k="DA-side failures" v={av.daFailures.toLocaleString()} />
          <Row k="probe-side excluded" v={av.isHonest ? `${av.probeFailures.toLocaleString()} (our infra)` : "n/a"} />
          <Row k="retention cliff" v="excluded from rate" />
        </div>
      </div>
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
