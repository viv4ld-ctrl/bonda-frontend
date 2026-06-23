// Must run on the client because it passes `sparkFormat` (a function) down to
// <TrackedSparkline>, a client component. Server components cannot serialize
// function props across the RSC boundary — this is the same class of crash
// that took down /da/eigenda after the Observatory PR #1 deploy (DAPageTabs
// moved from client→server, exposing every panel below it that wasn't
// already marked "use client").
"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type {
  EigendaOverview,
  EigendaTrendPoint,
  FactPage,
  ObservatorySourceSummary,
  OperatorSigningRetrievalRow,
  PhantomProbeDetailRow,
  PostedEvent,
  SurvivalRow,
} from "@/lib/api";
import type { EigendaOperatorDecode, IntegrityCoverage, QuorumNakamoto, RelayLatencyRow, SigningBucket, TopOperator } from "@/lib/api";
import { computeEntityNakamoto, lookupOperatorByShortId } from "@/lib/operator-names";
import { classifyEigendaAccount, compactNumber, relativeTime, shortId } from "@/lib/format";
import {
  daAvailability,
  organicThroughput,
  formatBytes,
  formatBytesPerSec,
  ratePoints,
} from "@/lib/observatory/honestMetrics";
import { EIGENDA_THRESHOLDS as T } from "@/lib/thresholds";
import { InfoTooltip } from "@/components/InfoTooltip";
import { SurvivalCurveCard } from "@/components/observatory/SurvivalCurveCard";
import {
  HorizontalBarChart,
  MultiLineChart,
  TrackedSigningChart,
  TrackedSparkline,
  type ChartPoint,
  type HBarItem,
  type MultiSeries,
} from "@/components/EigendaCharts";
import { RoughBarFill } from "@/components/observatory/RoughBarFill";
import { SectionVerdict } from "@/components/observatory/SectionVerdict";

type State = "good" | "warn" | "bad" | "unknown";

const STATE_COLOR: Record<State, string> = {
  good: "var(--green, #16803c)",
  warn: "var(--amber, #b54708)",
  bad: "var(--red, #b42318)",
  unknown: "rgba(15,23,42,0.4)",
};

export type EigendaExtras = {
  overview: EigendaOverview | null;
  trends: { hourly: EigendaTrendPoint[] } | null;
  availability: { survival: SurvivalRow[]; recent_posted: PostedEvent[] } | null;
  quorums: FactPage | null;
  topOps: TopOperator[] | null;
  nakamoto: QuorumNakamoto[] | null;
  signingTimeseries: SigningBucket[] | null;
  relayLatency: RelayLatencyRow[] | null;
  operatorDecode: EigendaOperatorDecode | null;
  signingRetrieval: OperatorSigningRetrievalRow[] | null;
  costSummary: import("@/lib/api").EigendaCostSummary | null;
  /** KZG commitment-verification coverage (relay path). Real cryptographic
   *  data==commitment check, sourced from /api/metrics/integrity. */
  integrity: IntegrityCoverage | null;
};

type Props = {
  summary: ObservatorySourceSummary | null;
  extras: EigendaExtras;
};

export function EigendaLivenessSafety({ summary, extras }: Props) {
  return (
    <div className="gfa" data-source="eigenda">
      <LivenessSection summary={summary} extras={extras} />
      <SafetySection summary={summary} extras={extras} />
      <DrilldownChips />
    </div>
  );
}

function LivenessSection({ summary, extras }: Props) {
  const { trends, availability } = extras;
  const dec = extras.operatorDecode;
  const decodeRate = dec?.decode_success_rate ?? null;
  const decodeState: State =
    decodeRate === null ? "unknown" : decodeRate >= 99 ? "good" : decodeRate >= 95 ? "warn" : "bad";
  // Per-hour decode success RATE (%), so the sparkline visualizes the same
  // quantity as the % headline instead of plotting raw decode_ok counts.
  const decodeSeries = ratePoints(dec?.hourly ?? [], (h) => h.hour, (h) => h.decode_ok, (h) => h.probes);
  const hourly = trends?.hourly ?? [];
  const blobsSeries = toPoints(hourly, "blobs");
  // Per-hour relay retrieval RATE (%) — unit-matched to the % Retrieve headline
  // (was relay_ok counts, which track probe volume, not availability).
  const relaySeries = ratePoints(hourly, (h) => h.hour, (h) => h.relay_ok, (h) => h.relay_probes);

  const tp = organicThroughput(summary);
  const av = daAvailability(summary);
  const retrieve = av.rate;
  const retrieveState: State =
    retrieve === null ? "unknown" : retrieve >= 99 ? "good" : retrieve >= 95 ? "warn" : "bad";
  const postedState: State =
    tp.count24h == null ? "unknown" : tp.count24h >= 50 ? "good" : "warn";

  const verdict = worst([retrieveState]);

  // Cost (on-chain ETH payment) — promoted into Activity from the Reality axis.
  // From cumulative_payment LAG deltas; per-MiB is the cross-DA-comparable unit.
  const cost = extras.costSummary;
  const costMbGwei = cost?.avg_cost_per_mb_wei ? Number(cost.avg_cost_per_mb_wei) / 1e9 : null;
  const costBlobGwei = cost?.avg_cost_per_blob_wei ? Number(cost.avg_cost_per_blob_wei) / 1e9 : null;

  return (
    <section className="gfa-section">
      <SectionHead
        title="Liveness"
        state={verdict}
        refreshedAt={summary?.refreshed_at ?? null}
      />
      <SectionVerdict
        items={[
          { label: "Posted", state: postedState },
          { label: "Retrieve", state: retrieveState },
          { label: "Reconstruct", state: decodeState },
        ]}
      />

      <div className="gfa-grid" data-cols="4">
        <Stat
          label="Posted"
          meaning="data volume posted (24h)"
          value={tp.bytes24h != null ? formatBytes(tp.bytes24h) : tp.count24h != null ? compactNumber(tp.count24h, 0) : "—"}
          sub={tp.bytesPerSec != null ? `${formatBytesPerSec(tp.bytesPerSec)} · ${compactNumber(tp.count24h ?? 0, 0)} blobs` : undefined}
          state={postedState}
          spark={blobsSeries}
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
          value={retrieve !== null ? `${retrieve.toFixed(2)}%` : "—"}
          sub={av.isHonest && av.probeFailures > 0 ? `${compactNumber(av.attempts, 0)} probes · ${av.probeFailures} probe-side excl` : `${compactNumber(av.attempts, 0)} probes · relay path`}
          state={retrieveState}
          spark={relaySeries}
          sparkColor="var(--blue)"
          sparkFormat={(v) => `${v.toFixed(1)}%`}
          tip={
            <>
              <Row k="DA-side rate" v={retrieve !== null ? `${retrieve.toFixed(2)}%` : "—"} />
              <Row k="attempts (in-horizon)" v={av.attempts.toLocaleString()} />
              <Row k="DA-side failures" v={av.daFailures.toLocaleString()} />
              <Row k="probe-side excluded" v={av.isHonest ? `${av.probeFailures.toLocaleString()} (our infra)` : "n/a"} />
            </>
          }
        />
        <Stat
          label="Reconstruct"
          meaning="chunks that rebuild the blob"
          value={decodeRate !== null ? `${decodeRate.toFixed(1)}%` : "—"}
          sub={dec?.chunk_margin ? `${dec.chunk_margin.toFixed(2)}× chunks` : undefined}
          state={decodeState}
          spark={decodeSeries}
          sparkColor="var(--purple)"
          sparkFormat={(v) => `${v.toFixed(1)}%`}
          tip={
            <>
              <Row k="operator decode 24h" v={`${(dec?.decode_ok_24h ?? 0).toLocaleString()} / ${(dec?.probes_24h ?? 0).toLocaleString()}`} />
              <Row k="chunk margin" v={dec?.chunk_margin ? `${dec.chunk_margin.toFixed(2)}×` : "—"} />
              <Row k="operators" v={dec?.avg_operators_total ? `${Math.round(dec.avg_operators_ok ?? 0)} / ${Math.round(dec.avg_operators_total)}` : "—"} />
              <Row k="decode p50" v={dec?.p50_decode_ms ? `${(dec.p50_decode_ms / 1000).toFixed(0)}s` : "—"} />
            </>
          }
        />
        <Stat
          label="Cost"
          meaning="on-chain fee per MiB"
          value={costMbGwei != null ? `${compactNumber(costMbGwei, 1)} Gwei` : "—"}
          sub={cost?.blob_count_24h ? `per MiB · ${compactNumber(cost.blob_count_24h, 0)} paid 24h` : "per MiB"}
          state="unknown"
          tip={
            cost ? (
              <>
                <Row k="per MiB" v={costMbGwei != null ? `${compactNumber(costMbGwei, 1)} Gwei` : "—"} />
                <Row k="per blob" v={costBlobGwei != null ? `${compactNumber(costBlobGwei, 1)} Gwei` : "—"} />
                <Row k="paid blobs 24h" v={cost.blob_count_24h.toLocaleString()} />
                <Row k="source" v="on-chain cumulative_payment deltas" />
              </>
            ) : null
          }
        />
      </div>

      {/* Operator-direct decode survival (honest) — was availability.survival
          (relay, which caches past 14d and overstates). */}
      <SurvivalCurveCard da="eigenda" rows={dec?.survival ?? []} />

      <RelayLatencyPanel rows={extras.relayLatency ?? []} />

      <AccountDemandPanel accounts={extras.overview?.top_accounts ?? null} />

    </section>
  );
}

// Small muted tier divider for the Trust priority grouping
// (verification → decentralization → participation). Shared visual language
// across all 4 DA Trust tabs so the "why is this on top" reads at a glance.
function TierLabel({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        marginTop: 18,
        marginBottom: 2,
        fontSize: 10.5,
        fontWeight: 700,
        letterSpacing: "0.09em",
        textTransform: "uppercase",
        color: "rgba(15,23,42,0.38)",
      }}
    >
      {children}
    </div>
  );
}

// Activity — EigenDA blob demand by account (24h). Who posts to EigenDA and how
// much (by bytes). Synthetic "Performance Testing" + our own probe excluded.
// EigenDA has no rollup-name column, so account → L2 names are resolved from the
// EigenDA blob explorer (blobs-v2.eigenda.xyz/accounts); the rest stay as honest
// shortened addresses. Full addresses below (matched via startsWith = exact) so
// two posters can't collide on a short prefix.
const EIGENDA_ACCOUNT_NAMES: { prefix: string; name: string }[] = [
  { prefix: "0x78d5974216f751eb328018f003067f77e8be2fc4", name: "RISE" },
  { prefix: "0xea0337efc12e98ab118948da570c07691e8e4b37", name: "Fuel" },
  { prefix: "0x42b5ea5238752cc6f70d93fa4249feae480a0b39", name: "MegaETH" },
  { prefix: "0xecf08b0a4f196e06e9aece95d5dd724bc121f09c", name: "Celo" },
  { prefix: "0x30a4af0e89571b6a87cb055d73727c392d1aede5", name: "Ronin" },
  { prefix: "0x420ad2641f22bf6f180c52d0b0566e7ec701c45a", name: "SOON" },
  { prefix: "0x2dc71dbd1cf713e70f939346317bf93a2e62cfee", name: "Aevo" },
  // BONDA's own EigenDA write-prober is 0xcf…65a1 — already excluded upstream by
  // the backend (is_self_dispersed), so it never reaches this panel.
];
function eigendaAccountLabel(addr: string | null): string {
  if (!addr) return "unknown";
  const lower = addr.toLowerCase();
  const hit = EIGENDA_ACCOUNT_NAMES.find((m) => lower.startsWith(m.prefix));
  if (hit) return hit.name;
  return addr.length > 12 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr;
}
function AccountDemandPanel({ accounts }: { accounts: EigendaOverview["top_accounts"] | null }) {
  if (!accounts || accounts.length === 0) return null;
  const rows = [...accounts].filter((a) => a && a.total_bytes > 0).sort((a, b) => b.total_bytes - a.total_bytes);
  if (rows.length === 0) return null;
  const total = rows.reduce((s, a) => s + a.total_bytes, 0);
  const top = rows.slice(0, 8);
  const maxB = top[0]?.total_bytes || 1;
  return (
    <div className="gfa-panel" style={{ marginTop: 12 }}>
      <div className="gfa-panel-label">
        Blob demand by account
        <InfoTooltip text="Which accounts post blobs to EigenDA and how much (24h, by bytes). The synthetic 'Performance Testing' load-test account and our own probe (0xcf…65a1) are excluded. EigenDA has no rollup-name column, so account names are resolved from the EigenDA blob explorer (RISE, Fuel, MegaETH, Celo, Ronin, SOON, Aevo). Unrecognized posters stay as honest shortened addresses." />
        <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
          {formatBytes(total)} · 24h
        </span>
      </div>
      <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
        {top.map((a, i) => {
          const pct = total > 0 ? (a.total_bytes / total) * 100 : 0;
          return (
            <div key={a.account_id ?? i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
              <span style={{ flex: "0 0 130px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{eigendaAccountLabel(a.account_id)}</span>
              <div style={{ flex: 1 }}>
                <RoughBarFill pct={Math.min(100, (a.total_bytes / maxB) * 100)} color="var(--da-eigenda)" height={12} />
              </div>
              <span className="mono" style={{ width: 112, textAlign: "right" }}>{pct.toFixed(1)}% · {formatBytes(a.total_bytes)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SafetySection({ summary, extras }: Props) {
  const { overview, trends, quorums } = extras;
  const hourly = trends?.hourly ?? [];
  const signingPoints = toPoints(hourly, "avg_signing_pct");
  const dense5mPoints: ChartPoint[] = (extras.signingTimeseries ?? [])
    .filter((b) => Number.isFinite(b.avg_signing_pct))
    .map((b) => ({ x: b.bucket, y: b.avg_signing_pct }));

  const signingSeries = hourly
    .map((h) => h.avg_signing_pct)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const avgSigning =
    signingSeries.length > 0 ? signingSeries.reduce((s, v) => s + v, 0) / signingSeries.length : null;
  // Signing threshold removed: no documented EigenDA spec baseline; show neutral value.
  const signingState: State = "unknown";

  const ejections7d = overview?.stats.ejections_7d ?? 0;
  const ejectionsState: State = ejections7d === 0 ? "good" : ejections7d <= 3 ? "warn" : "bad";

  const integ = extras.integrity;
  const kzgState: State =
    !integ || integ.checked_24h === 0
      ? "unknown"
      : integ.failed_24h > 0
        ? "bad"
        : (integ.passed_24h / integ.checked_24h) * 100 >= 99.99
          ? "good"
          : "warn";

  const verdict = worst([ejectionsState, kzgState]);

  const latestQuorums = pickLatestPerQuorum(quorums?.rows ?? []);

  return (
    <section className="gfa-section">
      <SectionHead title="Safety" state={verdict} refreshedAt={null} />
      <SectionVerdict
        items={[
          { label: "Integrity", state: kzgState },
          { label: "Ejections", state: ejectionsState },
        ]}
      />

      {/* Trust priority order (Phase: UI redesign 2026-06-05):
          ① verification & retrievability → ② decentralization → ③ participation.
          The core "is the posted data there and correct?" evidence leads. */}

      {/* ① VERIFICATION & RETRIEVABILITY */}
      <TierLabel>Verification &amp; retrievability</TierLabel>
      <KzgIntegrityPanel integrity={extras.integrity} />
      <SigningRetrievalMatrixPanel rows={extras.signingRetrieval ?? []} />
      <PhantomAttestorPanel rows={extras.signingRetrieval ?? []} />
      <PhantomProbeDetailPanel rows={
        (extras.signingRetrieval ?? [])
          .filter((r) => r.retrieval_pct >= 0 && r.retrieval_pct < 50)
          .map((r) => ({
            operator_id: r.operator_id,
            stake_pct: r.stake_pct,
            quorum_id: r.quorum_id,
            operator_socket: r.operator_socket,
            probe_total: r.retrieval_total,
            probe_ok: r.retrieval_ok,
            probe_pct: r.retrieval_pct,
            errors: r.errors,
            last_probe: r.last_probe,
          }))
      } />

      {/* ② DECENTRALIZATION */}
      <TierLabel>Decentralization</TierLabel>
      <QuorumGrid rows={latestQuorums} />
      <StakeConcentrationPanel
        topOps={extras.topOps ?? []}
        nakamoto={extras.nakamoto ?? []}
      />

      {/* ③ PARTICIPATION & LIVENESS */}
      <TierLabel>Participation &amp; liveness</TierLabel>
      <div className="gfa-grid" data-cols="2">
        <Stat
          label="Avg signing"
          meaning="operators that co-signed the batch"
          value={avgSigning !== null ? `${avgSigning.toFixed(2)}%` : "—"}
          sub={`last 24h · ${signingSeries.length}h sampled`}
          state={signingState}
          spark={signingPoints}
          sparkColor="var(--blue)"
          sparkFormat={(v) => `${v.toFixed(2)}%`}
          tip={
            <>
              <Row k="window" v="24h" />
              <Row k="samples" v={String(signingSeries.length)} />
            </>
          }
        />
        <Stat
          label="Ejections"
          meaning="operators removed (7d)"
          value={ejections7d.toLocaleString()}
          sub="last 7 days"
          state={ejectionsState}
          tip={
            <>
              <Row k="window" v="7d" />
              <Row k="active incidents" v={String(summary?.active_incidents ?? 0)} />
              <Row k="critical" v={String(summary?.active_critical_incidents ?? 0)} />
            </>
          }
        />
      </div>

      <div style={{ marginTop: 12 }}>
        <TrackedSigningChart
          points={dense5mPoints.length > 0 ? dense5mPoints : signingPoints}
        />
      </div>
    </section>
  );
}

// Safety — KZG commitment integrity (relay path). Real cryptographic
// data==commitment recompute (BN254 MSM over the SRS), NOT the dead
// operator-decode kzg column. Shown as a coverage status panel, not a trend:
// genuine relay equivocation is structurally near-zero, so the signal is
// "did we verify, and over how much of posted volume", with failures flagged
// loudly if they ever appear.
function KzgIntegrityPanel({ integrity }: { integrity: IntegrityCoverage | null }) {
  if (!integrity || integrity.checked_24h === 0) {
    return (
      <div className="gfa-panel" style={{ marginTop: 12 }}>
        <div className="gfa-panel-label">KZG commitment integrity · 24h</div>
        <div className="gfa-feed-empty">no commitment checks in window</div>
      </div>
    );
  }
  const { checked_24h, passed_24h, failed_24h, coverage_pct_24h, posted_24h } = integrity;
  const passPct = checked_24h > 0 ? (passed_24h / checked_24h) * 100 : null;
  const state: State = failed_24h > 0 ? "bad" : passPct != null && passPct >= 99.99 ? "good" : "warn";
  return (
    <div className="gfa-panel" style={{ marginTop: 12 }}>
      <div className="gfa-panel-label">
        KZG commitment integrity · 24h
        <InfoTooltip text="Does the data the relay actually served match its on-chain KZG commitment? BONDA recomputes the BN254 commitment over the retrieved bytes (MSM over the trusted-setup SRS) and compares. 'verified' means the bytes hash to the commitment. A FALSE would mean a relay served data that does not match its commitment." />
        <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
          coverage {coverage_pct_24h != null ? `${coverage_pct_24h.toFixed(1)}%` : "—"} of posted blobs
        </span>
      </div>
      <div className="gfa-grid" data-cols="3" style={{ marginTop: 8 }}>
        <div className="gfa-stat" data-state={state}>
          <span className="gfa-stat-label">Pass rate</span>
          <span className="gfa-stat-value">{passPct != null ? `${passPct.toFixed(2)}%` : "—"}</span>
          <span className="gfa-stat-meaning">served bytes match the commitment</span>
          <span className="gfa-stat-sub">{passed_24h.toLocaleString()}/{checked_24h.toLocaleString()} verified</span>
        </div>
        <div className="gfa-stat" data-state={failed_24h > 0 ? "bad" : undefined}>
          <span className="gfa-stat-label">Commitment failures</span>
          <span className="gfa-stat-value">{failed_24h.toLocaleString()}</span>
          <span className="gfa-stat-meaning">times a relay served wrong data</span>
        </div>
        <div className="gfa-stat">
          <span className="gfa-stat-label">Coverage</span>
          <span className="gfa-stat-value">{coverage_pct_24h != null ? `${coverage_pct_24h.toFixed(1)}%` : "—"}</span>
          <span className="gfa-stat-sub">{checked_24h.toLocaleString()} of {posted_24h.toLocaleString()} posted</span>
        </div>
      </div>
      <div style={{ marginTop: 6, fontSize: 11, color: "rgba(15,23,42,0.5)" }}>
        Verified on the subset of posted blobs the prober retrieved &amp; recomputed — not 100% of posts. Commitment failures are structurally near-zero: an honest relay cannot serve bytes that mismatch the commitment undetected.
      </div>
    </div>
  );
}

function SectionHead({
  title,
  state,
  refreshedAt,
  info,
}: {
  title: string;
  state: State;
  refreshedAt: string | null;
  info?: string;
}) {
  return (
    <header className="gfa-head">
      <span className="gfa-dot" data-state={state} />
      <h2>{title}</h2>
      {info ? <InfoTooltip text={info} /> : null}
    </header>
  );
}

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
        <TrackedSparkline points={spark} color={sparkColor ?? STATE_COLOR[state]} formatValue={sparkFormat} height={36} />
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

function toPoints(
  hourly: EigendaTrendPoint[],
  key: "blobs" | "relay_ok" | "terminal" | "avg_signing_pct"
): ChartPoint[] {
  return hourly
    .map((h) => {
      const raw = h[key];
      const v = typeof raw === "number" ? raw : raw != null ? Number(raw) : NaN;
      return { x: h.hour, y: v };
    })
    .filter((p) => Number.isFinite(p.y));
}

function RetrievalByAge({ rows }: { rows: SurvivalRow[] }) {
  const t = useTranslations();
  const BUCKETS: { key: string; label: string; since: string }[] = [
    { key: "15m", label: "15 min", since: "blobs ≤ 15 min old" },
    { key: "1h", label: "1 hour", since: "blobs ≤ 1 hour old" },
    { key: "1d", label: "1 day", since: "blobs ≤ 1 day old" },
    { key: "7d", label: "7 days", since: "blobs ≤ 7 days old" },
    { key: "17d", label: "17 days", since: "blobs ≤ 17 days old" },
  ];
  const present = BUCKETS.flatMap((b) => {
    const row = rows.find((r) => r.bucket === b.key);
    return row ? [{ ...b, row }] : [];
  });

  if (present.length === 0) {
    return (
      <div className="gfa-panel">
        <div className="gfa-panel-label">Retrieval by blob age</div>
        <div className="gfa-feed-empty">no data</div>
      </div>
    );
  }

  return (
    <div className="gfa-panel">
      <div className="gfa-panel-label">
        Retrieval by blob age
        <InfoTooltip text={t("info.blobRetrievalByAgeEigenda")} />
        <span
          style={{
            marginLeft: "auto",
            color: "rgba(15,23,42,0.5)",
            textTransform: "none",
            letterSpacing: 0,
            fontWeight: 400,
          }}
        >
          older blobs must remain retrievable
        </span>
      </div>
      <div
        className="gfa-grid"
        data-cols={String(Math.min(present.length, 5)) as "1" | "2" | "3" | "4"}
      >
        {present.map((b) => {
          const sr = b.row.success_rate ?? 0;
          const state: State =
            b.row.success_rate === null
              ? "unknown"
              : sr >= 99
                ? "good"
                : sr >= 95
                  ? "warn"
                  : "bad";
          return (
            <div key={b.key} className="gfa-age" data-state={state}>
              <div className="gfa-age-head">
                <span className="age">{b.label}</span>
                <span className="since">{b.since}</span>
              </div>
              <span className="gfa-age-pct">
                {b.row.success_rate !== null ? `${b.row.success_rate.toFixed(2)}%` : "—"}
              </span>
              <div className="gfa-age-bar">
                <div style={{ width: `${Math.min(100, Math.max(0, sr))}%` }} />
              </div>
              <div className="gfa-age-row">
                <span className="k">p50</span>
                <span>{b.row.p50_latency_ms !== null ? `${b.row.p50_latency_ms} ms` : "—"}</span>
              </div>
              <div className="gfa-age-row">
                <span className="k">p95</span>
                <span>{b.row.p95_latency_ms !== null ? `${b.row.p95_latency_ms} ms` : "—"}</span>
              </div>
              <div className="gfa-age-meta">
                {compactNumber(b.row.attempts, 0)} attempts · {compactNumber(b.row.successes, 0)} ok
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}



type QuorumRow = {
  quorum_id: number;
  hhi: number | null;
  operator_count: number | null;
  snapshot_time: string;
};

function QuorumGrid({ rows }: { rows: QuorumRow[] }) {
  const t = useTranslations();
  return (
    <div className="gfa-panel">
      <div className="gfa-panel-label">
        Quorum concentration
        <InfoTooltip text={t("info.quorumHHI")} />
      </div>
      {rows.length === 0 ? (
        <div className="gfa-feed-empty">no data</div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${Math.min(rows.length, 3)}, 1fr)`,
            gap: 10,
          }}
        >
          {rows.map((q) => {
            const state: State =
              q.hhi === null ? "unknown" : q.hhi < T.hhi_warn ? "good" : q.hhi < T.hhi_bad ? "warn" : "bad";
            return (
              <div key={q.quorum_id} className="gfa-quorum" data-state={state}>
                <span className="gfa-quorum-label">Quorum {q.quorum_id}</span>
                <span className="gfa-quorum-value">
                  {q.hhi !== null ? Math.round(q.hhi).toLocaleString() : "—"}
                </span>
                <span className="gfa-quorum-sub">
                  {q.operator_count ?? "?"} ops · {relativeTime(q.snapshot_time)}
                </span>
                <div className="gfa-tip gfa-tip-quorum">
                  <div className="gfa-tip-formula">
                    HHI = Σ (s<sub>i</sub>)<sup>2</sup> × 10000
                    <div className="sub">
                      {/* Plain English (no t() — wrapping a <sub> element
                          through an ICU placeholder isn't worth the rich-text
                          ceremony for one tooltip line; KO viewers still see
                          the formula correctly). */}
                      s<sub>i</sub> = operator i&apos;s stake share (0–1)
                    </div>
                  </div>
                  <div className="gfa-tip-divider" />
                  <Row k="HHI" v={q.hhi !== null ? Math.round(q.hhi).toLocaleString() : "—"} />
                  <Row k="operators" v={String(q.operator_count ?? "?")} />
                  <Row k="equal-share HHI" v={q.operator_count ? Math.round(10000 / q.operator_count).toLocaleString() : "—"} />
                  <Row k="snapshot" v={relativeTime(q.snapshot_time)} />
                  <div className="gfa-tip-divider" />
                  <Row k="warn ≥" v={T.hhi_warn.toLocaleString()} />
                  <Row k="bad ≥" v={T.hhi_bad.toLocaleString()} />
                  <div className="gfa-tip-note">
                    {q.operator_count && q.hhi
                      ? q.hhi <= 10000 / q.operator_count * 1.2
                        ? "close to even distribution"
                        : q.hhi >= 10000 / q.operator_count * 2
                          ? "well above even-share baseline"
                          : "moderate concentration"
                      : ""}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function RecentPosted({ rows }: { rows: PostedEvent[] }) {
  const items = rows.slice(0, 10);
  return (
    <div className="gfa-panel" style={{ marginTop: 12 }}>
      <div className="gfa-panel-label">Recently posted</div>
      {items.length === 0 ? (
        <div className="gfa-feed-empty">no data</div>
      ) : (
        <ul className="gfa-feed">
          {items.map((r) => {
            const cls = classifyEigendaAccount(r.account_or_namespace, r.is_self_probe);
            return (
              <li key={`${r.event_time}-${r.source_ref}`}>
                <details>
                  <summary>
                    <div className="gfa-feed-row" data-cols="posted">
                      <span className="age">{relativeTime(r.event_time)}</span>
                      <span className="mono">{shortId(r.source_ref)}</span>
                      <span className="num">
                        {r.payload_size_bytes ? compactNumber(Number(r.payload_size_bytes), 0) + "B" : "—"}
                      </span>
                      <span className="mono">{shortId(r.account_or_namespace ?? null)}</span>
                      <span className={`tag tag-${cls.kind}`}>{cls.label}</span>
                    </div>
                  </summary>
                  <div>
                    <dl className="gfa-raw">
                      <dt>blob_key</dt>
                      <dd className="mono">{r.source_ref}</dd>
                      <dt>account</dt>
                      <dd className="mono">{r.account_or_namespace ?? "—"}</dd>
                      <dt>observed</dt>
                      <dd>
                        <code>{r.event_time}</code>
                      </dd>
                      <dt>size</dt>
                      <dd>{r.payload_size_bytes ? Number(r.payload_size_bytes).toLocaleString() + " bytes" : "—"}</dd>
                      <dt>source</dt>
                      <dd>
                        <span className={`tag tag-${cls.kind}`}>{cls.label}</span>
                      </dd>
                      {r.fee_native ? (
                        <>
                          <dt>fee</dt>
                          <dd>
                            {String(r.fee_native)} {r.fee_unit ?? ""}
                          </dd>
                        </>
                      ) : null}
                    </dl>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ===========================================================================
// Liveness — Relay retrieval latency (24h percentile breakdown per relay)
// ===========================================================================
function RelayLatencyPanel({ rows }: { rows: RelayLatencyRow[] }) {
  const t = useTranslations();
  if (rows.length === 0) {
    return (
      <div className="gfa-panel" style={{ marginTop: 12 }}>
        <div className="gfa-panel-label">Relay retrieval latency · 24h</div>
        <div className="gfa-feed-empty">no data</div>
      </div>
    );
  }
  return (
    <div className="gfa-panel" style={{ marginTop: 12 }}>
      <div className="gfa-panel-label">
        Relay retrieval latency · 24h
        <InfoTooltip text={t("info.relayLatency")} />

        <span
          style={{
            marginLeft: "auto",
            color: "rgba(15,23,42,0.5)",
            textTransform: "none",
            letterSpacing: 0,
            fontWeight: 400,
          }}
        >
          GetBlob() round-trip percentiles, per relay
        </span>
      </div>
      <table className="gfa-table">
        <thead>
          <tr>
            <th>relay</th>
            <th>probes 24h</th>
            <th>success</th>
            <th>p50</th>
            <th>p95</th>
            <th>p99</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.relay_key}>
              <td>relay {r.relay_key}</td>
              <td>{compactNumber(r.probes_24h, 0)}</td>
              <td>{Number.isFinite(r.success_pct) ? `${r.success_pct.toFixed(2)}%` : "—"}</td>
              <td>{r.p50_ms !== null ? `${Math.round(r.p50_ms)} ms` : "—"}</td>
              <td>{r.p95_ms !== null ? `${Math.round(r.p95_ms)} ms` : "—"}</td>
              <td>{r.p99_ms !== null ? `${Math.round(r.p99_ms)} ms` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DrilldownChips() {
  return (
    <nav className="gfa-chips" aria-label="EigenDA drilldowns">
      <Link className="gfa-chip" href="/da/eigenda?tab=threat">Threat model</Link>
    </nav>
  );
}

// ===========================================================================
// Safety — Stake concentration per quorum (top-N operators + Nakamoto)
// ===========================================================================
function StakeConcentrationPanel({
  topOps,
  nakamoto,
}: {
  topOps: TopOperator[];
  nakamoto: QuorumNakamoto[];
}) {
  const t = useTranslations();
  if (topOps.length === 0 && nakamoto.length === 0) {
    return (
      <div className="gfa-panel" style={{ marginTop: 12 }}>
        <div className="gfa-panel-label">Stake concentration · top operators</div>
        <div className="gfa-feed-empty">source DB unreachable (check SSH tunnel on :15434)</div>
      </div>
    );
  }
  const byQuorum = new Map<number, TopOperator[]>();
  for (const op of topOps) {
    const arr = byQuorum.get(op.quorum_id) ?? [];
    arr.push(op);
    byQuorum.set(op.quorum_id, arr);
  }
  const quorumIds = Array.from(byQuorum.keys()).sort((a, b) => a - b);

  const palette = ["#0ea5e9", "#7c3aed", "#f59e0b"];

  return (
    <div className="gfa-panel" style={{ marginTop: 12 }}>
      <div className="gfa-panel-label">
        Stake concentration · top operators
        <InfoTooltip text={t("info.topOperatorConcentration")} />
        <span
          style={{
            marginLeft: "auto",
            color: "rgba(15,23,42,0.5)",
            textTransform: "none",
            letterSpacing: 0,
            fontWeight: 400,
          }}
        >
          Nakamoto = min N controlling ≥ threshold ·{" "}
          <strong style={{ color: "rgba(15,23,42,0.7)" }}>raw</strong> = operator key ·{" "}
          <strong style={{ color: "rgba(15,23,42,0.7)" }}>entity</strong> = LRT/CEX/multi-instance group
        </span>
      </div>
      <div className="gfa-grid" data-cols={String(Math.min(quorumIds.length, 3)) as "1" | "2" | "3"}>
        {quorumIds.map((qid, i) => {
          const ops = byQuorum.get(qid) ?? [];
          const nk = nakamoto.find((n) => n.quorum_id === qid) ?? null;
          const color = palette[i % palette.length];
          const entityNk = computeEntityNakamoto(
            ops.map((o) => ({ name: o.name, operator_id: o.operator_id, stake_pct: o.stake_pct ?? 0 }))
          );
          // entity Nakamoto needs all ops in the quorum; visible bar list trims to top 10.
          const visibleOps = ops.slice(0, 10);
          const items: HBarItem[] = visibleOps.map((o) => {
            const pct = o.stake_pct ?? 0;
            const state: HBarItem["state"] =
              pct >= 25 ? "bad" : pct >= 10 ? "warn" : "good";
            const fallback = o.operator_id.replace(/^0x/, "").slice(0, 12);
            return {
              key: `${qid}-${o.operator_id}`,
              label: o.name ?? fallback,
              value: pct,
              state,
              meta: o.eth_address ? o.eth_address.slice(0, 8) + "…" + o.eth_address.slice(-4) : undefined,
            };
          });
          return (
            <div key={qid} className="gfa-quorum-block">
              <div className="gfa-qb-head">
                <span className="qid" style={{ color }}>
                  Quorum {qid}
                </span>
                <span className="qsub">{nk?.total_operators ?? ops.length} operators</span>
              </div>
              <div className="gfa-nakamoto-row">
                <NakamotoBadge label="≥33% raw" value={nk?.nakamoto_33 ?? null} severity="warn" />
                <NakamotoBadge label="≥33% entity" value={entityNk.nakamoto_33} severity="warn" kind="entity" />
                <NakamotoBadge label="≥67% raw" value={nk?.nakamoto_67 ?? null} severity="bad" />
                <NakamotoBadge label="≥67% entity" value={entityNk.nakamoto_67} severity="bad" kind="entity" />
                <span className="gfa-qb-top">
                  top {nk?.top_stake_pct?.toFixed(1) ?? "—"}%
                </span>
              </div>
              <HorizontalBarChart items={items} max={Math.max(25, items[0]?.value ?? 25)} unit="%" />
              {entityNk.entities.length > 0 ? (
                <div className="gfa-entity-note">
                  top entity:{" "}
                  <strong style={{ color: "rgba(15,23,42,0.85)" }}>
                    {entityNk.entities[0].entity}
                  </strong>{" "}
                  · {entityNk.entities[0].ops} ops · {entityNk.entities[0].stake_pct.toFixed(1)}%
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function NakamotoBadge({
  label,
  value,
  severity,
  kind,
}: {
  label: string;
  value: number | null;
  severity: "warn" | "bad";
  /** 'entity' = grouped (LRT/CEX/...), default 'raw' = per-operator-key */
  kind?: "raw" | "entity";
}) {
  if (value === null) {
    return (
      <span className="gfa-nakamoto" data-severity="unknown" data-kind={kind ?? "raw"}>
        <span className="lbl">{label}</span>
        <span className="val">—</span>
      </span>
    );
  }
  const sev: "warn" | "bad" = value <= 2 ? "bad" : value <= 5 ? severity : "warn";
  return (
    <span className="gfa-nakamoto" data-severity={sev} data-kind={kind ?? "raw"}>
      <span className="lbl">{label}</span>
      <span className="val">{value}</span>
    </span>
  );
}

// ===========================================================================
// Safety — Operator status mix (active / dead / etc, latest snapshot)
// ===========================================================================

// ===========================================================================
// helpers — operator probe aggregation + socket classification
// ===========================================================================
function stateFrom(value: number | null, warn: number, bad: number): State {
  if (value === null || !Number.isFinite(value)) return "unknown";
  if (value >= warn) return "good";
  if (value >= bad) return "warn";
  return "bad";
}

function worst(states: State[]): State {
  if (states.includes("bad")) return "bad";
  if (states.includes("warn")) return "warn";
  if (states.every((s) => s === "unknown")) return "unknown";
  return "good";
}

function pickLatestPerQuorum(rows: Record<string, unknown>[]): QuorumRow[] {
  const byQ = new Map<number, QuorumRow>();
  for (const r of rows) {
    const qid = Number(r.quorum_id);
    if (!Number.isFinite(qid)) continue;
    const snap = String(r.snapshot_time ?? "");
    const cur = byQ.get(qid);
    if (!cur || snap > cur.snapshot_time) {
      byQ.set(qid, {
        quorum_id: qid,
        hhi: typeof r.hhi === "number" ? r.hhi : r.hhi != null ? Number(r.hhi) : null,
        operator_count:
          typeof r.operator_count === "number"
            ? r.operator_count
            : r.operator_count != null
              ? Number(r.operator_count)
              : null,
        snapshot_time: snap,
      });
    }
  }
  return Array.from(byQ.values()).sort((a, b) => a.quorum_id - b.quorum_id);
}

// ===========================================================================
// Safety — Signing × Retrieval matrix (2×2 per quorum)
// ===========================================================================

type Quadrant = "healthy" | "phantom" | "freeride" | "dead";

function classifyOp(row: OperatorSigningRetrievalRow): Quadrant {
  const signs = row.signing_status === "signing" || row.signing_status === "mostly_signing";
  const serves = row.retrieval_pct >= 50;
  if (signs && serves) return "healthy";
  if (signs && !serves) return "phantom";
  if (!signs && serves) return "freeride";
  return "dead";
}

const QUAD_META: Record<Quadrant, { label: string; color: string; desc: string }> = {
  healthy:  { label: "Healthy",      color: "var(--green, #16803c)", desc: "Signs + serves" },
  phantom:  { label: "Phantom",      color: "var(--red, #b42318)",   desc: "Signs but doesn't serve" },
  freeride: { label: "Free-riding",  color: "var(--amber, #b54708)", desc: "Serves but doesn't sign" },
  dead:     { label: "Dead",         color: "rgba(15,23,42,0.35)",   desc: "Neither signs nor serves" },
};

function SigningRetrievalMatrixPanel({ rows }: { rows: OperatorSigningRetrievalRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="gfa-panel" style={{ marginTop: 12 }}>
        <div className="gfa-panel-label">Signing × Retrieval matrix</div>
        <div className="gfa-feed-empty">no data</div>
      </div>
    );
  }

  const byQuorum = new Map<number, OperatorSigningRetrievalRow[]>();
  for (const r of rows) {
    const arr = byQuorum.get(r.quorum_id) ?? [];
    arr.push(r);
    byQuorum.set(r.quorum_id, arr);
  }
  const qids = Array.from(byQuorum.keys()).sort((a, b) => a - b);

  return (
    <div className="gfa-panel" style={{ marginTop: 12 }}>
      <div className="gfa-panel-label">
        Signing × Retrieval matrix
        <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
          per-operator cross-reference · 24h
        </span>
      </div>
      <div className="gfa-grid" data-cols={String(Math.min(qids.length, 3)) as "1" | "2" | "3"}>
        {qids.map((qid) => {
          const qRows = byQuorum.get(qid) ?? [];
          const counts: Record<Quadrant, { n: number; stakePct: number }> = {
            healthy:  { n: 0, stakePct: 0 },
            phantom:  { n: 0, stakePct: 0 },
            freeride: { n: 0, stakePct: 0 },
            dead:     { n: 0, stakePct: 0 },
          };
          for (const r of qRows) {
            const q = classifyOp(r);
            counts[q].n += 1;
            counts[q].stakePct += r.stake_pct;
          }
          return (
            <div key={qid} className="gfa-quorum-block">
              <div className="gfa-qb-head">
                <span className="qid" style={{ color: "var(--blue, #0ea5e9)" }}>Quorum {qid}</span>
                <span className="qsub">{qRows.length} operators</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
                {(["healthy", "phantom", "dead"] as Quadrant[]).map((q) => (
                  <div key={q} style={{ paddingRight: 8 }}>
                    <div style={{ fontSize: 11, color: QUAD_META[q].color, fontWeight: 600, marginBottom: 2 }}>
                      {QUAD_META[q].label}
                    </div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: QUAD_META[q].color }}>{counts[q].n}</div>
                    <div style={{ fontSize: 11, color: "rgba(15,23,42,0.5)" }}>
                      {counts[q].stakePct.toFixed(1)}% stake
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}


// ===========================================================================
// Safety — Phantom attestor panel (signs but doesn't serve, per quorum)
// ===========================================================================
function PhantomAttestorPanel({ rows }: { rows: OperatorSigningRetrievalRow[] }) {
  const phantoms = rows.filter((r) => classifyOp(r) === "phantom");
  if (phantoms.length === 0) {
    return (
      <div className="gfa-panel" style={{ marginTop: 12 }}>
        <div className="gfa-panel-label">Phantom attestors</div>
        <div className="gfa-feed-empty" style={{ color: "var(--green, #16803c)" }}>
          none detected — all signing operators also serve data
        </div>
      </div>
    );
  }

  const byQuorum = new Map<number, OperatorSigningRetrievalRow[]>();
  for (const r of phantoms) {
    const arr = byQuorum.get(r.quorum_id) ?? [];
    arr.push(r);
    byQuorum.set(r.quorum_id, arr);
  }
  const qids = Array.from(byQuorum.keys()).sort((a, b) => a - b);

  return (
    <div className="gfa-panel" style={{ marginTop: 12 }}>
      <div className="gfa-panel-label">
        Phantom attestors
        <span style={{ marginLeft: "auto", color: "var(--red, #b42318)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
          {phantoms.length} operator{phantoms.length !== 1 ? "s" : ""} signing without serving
        </span>
      </div>
      <div className="gfa-grid" data-cols={String(Math.min(qids.length, 3)) as "1" | "2" | "3"}>
        {qids.map((qid) => {
          const qPhantoms = (byQuorum.get(qid) ?? []).sort((a, b) => b.stake_pct - a.stake_pct);
          const items: HBarItem[] = qPhantoms.slice(0, 10).map((r) => {
            const label = lookupOperatorByShortId(r.operator_id)?.name ?? r.operator_id.slice(0, 12);
            return {
              key: `${qid}-${r.operator_id}`,
              label,
              value: r.stake_pct,
              state: r.stake_pct >= 5 ? "bad" : r.stake_pct >= 1 ? "warn" : "good",
              meta: `${r.unsigned_blobs}/${r.total_observed_blobs} unsigned`,
            };
          });
          return (
            <div key={qid} className="gfa-quorum-block">
              <div className="gfa-qb-head">
                <span className="qid" style={{ color: "var(--red, #b42318)" }}>Q{qid}</span>
                <span className="qsub">{qPhantoms.length} phantoms · {qPhantoms.reduce((s, r) => s + r.stake_pct, 0).toFixed(1)}% stake</span>
              </div>
              <HorizontalBarChart items={items} max={Math.max(10, items[0]?.value ?? 10)} unit="%" />
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ===========================================================================
// Safety — Phantom probe detail (per-operator probe error breakdown)
// ===========================================================================
function PhantomProbeDetailPanel({ rows }: { rows: PhantomProbeDetailRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="gfa-panel" style={{ marginTop: 12 }}>
        <div className="gfa-panel-label">Phantom probe detail · 24h</div>
        <div className="gfa-feed-empty">no failing operators detected</div>
      </div>
    );
  }

  function shortenError(err: string): string {
    if (err.includes("connection refused")) return "conn refused";
    if (err.includes("deadline exceeded") || err.includes("context deadline")) return "timeout";
    if (err.includes("i/o timeout")) return "i/o timeout";
    if (err.includes("no such host")) return "DNS failure";
    if (err.includes("connection reset")) return "conn reset";
    if (err.length > 40) return err.slice(0, 37) + "…";
    return err;
  }

  function extractHost(socket: string): string {
    if (!socket) return "—";
    const colonIdx = socket.indexOf(":");
    return colonIdx > 0 ? socket.slice(0, colonIdx) : socket;
  }

  // Group by quorum
  const byQuorum = new Map<number, PhantomProbeDetailRow[]>();
  for (const r of rows) {
    const q = r.quorum_id;
    if (!byQuorum.has(q)) byQuorum.set(q, []);
    byQuorum.get(q)!.push(r);
  }
  const sortedQuorums = Array.from(byQuorum.keys()).sort((a, b) => a - b);

  return (
    <div className="gfa-panel" style={{ marginTop: 12 }}>
      {/* Progressive disclosure: this is raw per-operator telemetry (IPs, rpc
          errors). Collapsed by default so non-experts get the one-line summary
          and engineers can expand the full table on demand. */}
      <details>
        <summary className="gfa-panel-label" style={{ cursor: "pointer" }}>
          Phantom probe detail · 24h
          <span
            style={{
              marginLeft: "auto",
              color: "rgba(15,23,42,0.5)",
              textTransform: "none",
              letterSpacing: 0,
              fontWeight: 400,
            }}
          >
            {rows.length} operators &lt; 50% GetChunks — show per-operator detail
          </span>
        </summary>
      {sortedQuorums.map((qid) => {
        const qRows = byQuorum.get(qid)!;
        return (
          <div key={qid} style={{ marginTop: qid === sortedQuorums[0] ? 0 : 16 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "rgba(15,23,42,0.6)", marginBottom: 6, borderBottom: "1px solid rgba(15,23,42,0.08)", paddingBottom: 4 }}>
              Quorum {qid} — {qRows.length} phantom{qRows.length !== 1 ? "s" : ""}
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="gfa-table">
                <thead>
                  <tr>
                    <th>operator</th>
                    <th>stake</th>
                    <th>success rate</th>
                    <th style={{ width: 120 }}></th>
                    <th>host</th>
                    <th>errors</th>
                    <th>last probe</th>
                  </tr>
                </thead>
                <tbody>
                  {qRows.map((r) => {
                    const label = lookupOperatorByShortId(r.operator_id)?.name ?? r.operator_id.slice(2, 14);
                    const errSummary = r.errors.length > 0
                      ? r.errors.map(shortenError).join(", ")
                      : r.probe_total === 0 ? "no probes" : "unknown";
                    const ago = r.last_probe ? relativeTime(r.last_probe) : "—";
                    const pct = r.probe_pct;
                    const barColor = pct === 0 ? "var(--red, #b42318)" : pct < 20 ? "#e04e3e" : "#e67e22";
                    return (
                      <tr key={`${r.operator_id}-${r.quorum_id}`}>
                        <td title={r.operator_id} style={{ fontFamily: "var(--font-mono, monospace)", fontSize: 12 }}>
                          {label}
                        </td>
                        <td>{r.stake_pct.toFixed(2)}%</td>
                        <td style={{ fontWeight: 600, color: barColor }}>
                          {r.probe_ok}/{r.probe_total} ({pct.toFixed(1)}%)
                        </td>
                        <td>
                          <div style={{ minWidth: 80 }}>
                            <RoughBarFill pct={pct} color={barColor} height={10} />
                          </div>
                        </td>
                        <td style={{ fontFamily: "var(--font-mono, monospace)", fontSize: 11 }} title={r.operator_socket}>
                          {extractHost(r.operator_socket)}
                        </td>
                        <td
                          style={{
                            maxWidth: 200,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            fontSize: 11,
                            color: "var(--red, #b42318)",
                          }}
                          title={r.errors.join("\n")}
                        >
                          {errSummary}
                        </td>
                        <td style={{ fontSize: 11, color: "rgba(15,23,42,0.5)" }}>{ago}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
      </details>
    </div>
  );
}

// PhantomTimelinePanel removed — 72h timeline query eliminated for performance.
// Phantom probe data is now derived from operator-signing-retrieval endpoint.
