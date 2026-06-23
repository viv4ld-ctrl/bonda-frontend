"use client";

import { useTranslations } from "next-intl";
import type { ObservatorySourceSummary, EthereumClientDiversity, DaOverview } from "@/lib/api";
import { compactNumber, percent } from "@/lib/format";
import { InfoTooltip } from "@/components/InfoTooltip";
import { KpiWithSparkline } from "@/components/MiniCharts";
import { SurvivalCurveCard, type SurvivalPoint } from "@/components/observatory/SurvivalCurveCard";
import { ActivityCoreTiles } from "@/components/observatory/ActivityCoreTiles";
import {
  BarChart, Bar, LineChart, Line, ReferenceLine,
  XAxis, YAxis, Tooltip as RTooltip,
  ResponsiveContainer, Cell,
} from "recharts";
import { useApi, fmtMs } from "./shared";
import type { ReactNode } from "react";

/* ═══════════════════════════════════════════════════════════════════════
   API response types
   ═══════════════════════════════════════════════════════════════════════ */
type BlobsPerSlot = {
  series: Array<{ bucket: string; avg_blobs: number; max_blobs: number; slots: number }>;
  summary: { slots: number; slots_with_blobs: number; total_blobs: number | string; avg_per_slot: number | string };
  target: number; cap: number;
};
type BlobBasefee = {
  series: Array<{ bucket: string; avg_excess: number; basefee_wei: number | null }>;
  update_fraction: number;
};
type FinalityLag = {
  series: Array<{ bucket: string; head_slot: number; finalized_slot: number | null }>;
  latest: { head_slot: number; finalized_epoch: number; finalized_at: string };
};
type InclusionData = {
  points: Array<{ probe_id: string; submit_timestamp: string; submit_latency_ms: number; inclusion_latency_ms: number | null; submit_status: string; submit_cost_wei: string | null }>;
  summary: { total: number; confirmed: number; pending: number; failed: number; submit_p50_ms: number; submit_p95_ms: number; inclusion_p50_ms: number | null; inclusion_p95_ms: number | null; n_with_inclusion: number };
};
type SidecarProp = {
  series: Array<{ bucket: string; polling_p50_ms: number; polling_p95_ms: number; gossip_p50_ms: number; gossip_p95_ms: number; n: number; n_with_gossip: number }>;
  attestation_deadline_ms: number; has_gossip_data: boolean;
};
type GossipArrival = {
  series: Array<{ bucket: string; p50_ms: number; p95_ms: number; n: number }>;
  summary: { n: number; p50_ms: number | null; p95_ms: number | null; over_deadline: number };
  attestation_deadline_ms: number;
};
type CasperThreshold = {
  latest_finality: { timestamp: string; finalized_epoch: number; current_justified_epoch: number; previous_justified_epoch: number } | null;
  latest_head: { timestamp: string; head_slot: number; sync_distance: number; lighthouse_connected_peers: number | null; geth_peer_count: number | null } | null;
  finality_gap: { seconds_since_last_finality_update: number; last_interval_seconds: number | null } | null;
  safety_threshold_pct: number; liveness_threshold_pct: number;
};
type ReorgTimeline = {
  events: Array<{ event_timestamp: string; slot: number; depth: number | null; epoch: number | null; affected_blob_count: number | null; old_head_block: string | null; new_head_block: string | null }>;
  summary: { total_30d: number; total_24h: number; deep_30d: number; critical_30d: number; max_depth_30d: number | null; total_affected_blobs_30d: number | null; avg_depth_30d: number | null; last_event_at: string | null };
};
type KzgIntegrity = { summary: { verified_true: number; verified_false: number; unverified: number; total: number } };
type SurvivalByAge = { buckets: Array<{ age_bucket: string; total: number; available: number; rate_pct: string | number; avg_ms: number; p50_ms: number; p95_ms: number }>; retention_days: number };
type SelfProbeE2E = { summary: { total: number; submitted_ok: number; retrieved: number; retrieval_failed: number; retrieval_pending: number; data_match_ok: number; data_mismatch: number; avg_retrieve_ms: number | null; first_probe: string | null; last_probe: string | null } };

/** Server-prefill map: each Ethereum security panel keyed by its API `type`.
 *  page.tsx fetches these server-side and passes them as `initial` so the panel
 *  paints with data on first render — the same server-prop pattern the other 3
 *  DAs already use — instead of flashing "—" until the client useApi() poll
 *  resolves. Keys MUST match the `type=` strings the hooks request below. */
export interface EthSecurityInitial {
  blobs_per_slot: BlobsPerSlot | null;
  blob_basefee: BlobBasefee | null;
  finality_lag: FinalityLag | null;
  inclusion: InclusionData | null;
  sidecar_propagation: SidecarProp | null;
  gossip_arrival: GossipArrival | null;
  casper_threshold: CasperThreshold | null;
  reorg_timeline: ReorgTimeline | null;
  kzg_integrity: KzgIntegrity | null;
  survival_by_age: SurvivalByAge | null;
  self_probe_e2e: SelfProbeE2E | null;
}

/* ═══════════════════════════════════════════════════════════════════════
   Helpers
   ═══════════════════════════════════════════════════════════════════════ */
type DaState = "good" | "warn" | "bad" | "unknown";

function tri(v: number | null, good: number, warn: number): DaState {
  if (v == null) return "unknown";
  return v >= good ? "good" : v >= warn ? "warn" : "bad";
}

function worst(states: DaState[]): DaState {
  if (states.includes("bad")) return "bad";
  if (states.includes("warn")) return "warn";
  if (states.every(s => s === "unknown")) return "unknown";
  return "good";
}

/** Wei → gwei string (default). Hover에서 ETH 보여주기 위해 별도 함수 */
function fmtGwei(wei: number | null | undefined): string {
  if (wei == null || !isFinite(wei)) return "—";
  const gwei = wei / 1e9;
  if (gwei < 0.001) return `${(gwei * 1e6).toFixed(2)} μgwei`;
  if (gwei < 1) return `${gwei.toFixed(6)} gwei`;
  if (gwei < 1000) return `${gwei.toFixed(3)} gwei`;
  return `${Math.round(gwei).toLocaleString()} gwei`;
}

/** excess_blob_gas 포맷 — 과학적 표기법("e") 사용 금지 */
function fmtExcess(v: number | null | undefined): string {
  if (v == null) return "—";
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
  return v.toLocaleString();
}

function fmtEth(wei: number | null | undefined): string {
  if (wei == null || !isFinite(wei)) return "—";
  const eth = wei / 1e18;
  if (eth === 0) return "0 ETH";
  if (eth < 0.000001) return `${eth.toFixed(12)} ETH`;
  if (eth < 0.001) return `${eth.toFixed(9)} ETH`;
  return `${eth.toFixed(6)} ETH`;
}

/* ═══════════════════════════════════════════════════════════════════════
   Tooltip row (reuses EigenDA gfa-tip-row class)
   ═══════════════════════════════════════════════════════════════════════ */
function Row({ k, v }: { k: string; v: string }) {
  return <div className="gfa-tip-row"><span>{k}</span><span>{v}</span></div>;
}

function TipTitle({ children }: { children: React.ReactNode }) {
  return <div className="gfa-tip-title">{children}</div>;
}

function TipNote({ children }: { children: React.ReactNode }) {
  return <div className="gfa-tip-note">{children}</div>;
}

/* ═══════════════════════════════════════════════════════════════════════
   MetricBarChart — Recharts BarChart with crosshair cursor + tooltip
   Replaces HourlyBars for proper mouse-follow UX.
   ═══════════════════════════════════════════════════════════════════════ */
function MetricBarChart({
  data,
  dataKey,
  label,
  color,
  format,
  height = 90,
}: {
  data: Array<Record<string, unknown>>;
  dataKey: string;
  label?: string;
  color: string;
  format?: (v: number) => string;
  height?: number;
}) {
  const fmt = format ?? ((v: number) => v.toLocaleString());
  const CustomTooltip = ({ active, payload, label: timeLabel }: any) => {
    if (!active || !payload?.[0]) return null;
    const v = payload[0].value as number;
    return (
      <div className="metricTip">
        <span className="metricTipTime">{String(timeLabel).slice(-5)}</span>
        {" · "}
        <strong>{fmt(v)}</strong>
      </div>
    );
  };

  return (
    <div style={{ width: "100%" }}>
      {label && (
        <p style={{
          margin: "0 0 4px 0", fontSize: 11,
          color: "var(--muted, #4c4c4c)", textTransform: "uppercase",
          fontWeight: 700, letterSpacing: "0.04em",
        }}>{label}</p>
      )}
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <XAxis
            dataKey="time"
            tick={{ fontSize: 9, fill: "var(--subtle, #999)" }}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={40}
          />
          <YAxis hide />
          <RTooltip
            content={<CustomTooltip />}
            cursor={{ fill: "rgba(0,0,0,0.04)", radius: 2 }}
            isAnimationActive={false}
          />
          <Bar
            dataKey={dataKey}
            radius={[2, 2, 0, 0]}
            fill={color}
            fillOpacity={0.65}
            activeBar={{ fillOpacity: 1 }}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   Main component
   ═══════════════════════════════════════════════════════════════════════ */
export function EthDaSecurityPanels({
  summary,
  initial,
  clientDiversity,
  overview,
}: {
  summary: ObservatorySourceSummary | null;
  /** Server-fetched initial data (from page.tsx). Seeds useApi() so the panel
   *  renders filled on first paint; the 30s client poll still refreshes it.
   *  Undefined on the standalone /eth-da-security page → client-only fetch. */
  initial?: Partial<EthSecurityInitial>;
  /** Ethereum CL client diversity (peer-set sample) — liveness/censorship signal. */
  clientDiversity?: EthereumClientDiversity | null;
  /** Ethereum /overview — per-rollup blob demand + actual on-chain $/MiB cost. */
  overview?: DaOverview | null;
}) {
  const t = useTranslations();
  // Both gfa-sections (Liveness = nth-of-type 1, Safety = 2) render
  // unconditionally; DAPageTabs wraps this panel in .panel-tab-activity /
  // .panel-tab-trust which CSS-hides the inactive one — the same positional
  // split the other 3 DAs use.
  /* ── data hooks (30s) ────────────────────────────────────────────── */
  const blobs   = useApi<BlobsPerSlot>("blobs_per_slot", 30_000, initial?.blobs_per_slot ?? null);
  const fee     = useApi<BlobBasefee>("blob_basefee", 30_000, initial?.blob_basefee ?? null);
  const fin     = useApi<FinalityLag>("finality_lag", 30_000, initial?.finality_lag ?? null);
  const incl    = useApi<InclusionData>("inclusion", 30_000, initial?.inclusion ?? null);
  const sidecar = useApi<SidecarProp>("sidecar_propagation", 30_000, initial?.sidecar_propagation ?? null);
  const gossip  = useApi<GossipArrival>("gossip_arrival", 30_000, initial?.gossip_arrival ?? null);
  const casper  = useApi<CasperThreshold>("casper_threshold", 30_000, initial?.casper_threshold ?? null);
  const reorg   = useApi<ReorgTimeline>("reorg_timeline", 30_000, initial?.reorg_timeline ?? null);
  const kzg     = useApi<KzgIntegrity>("kzg_integrity", 30_000, initial?.kzg_integrity ?? null);
  const surv    = useApi<SurvivalByAge>("survival_by_age", 30_000, initial?.survival_by_age ?? null);
  const probe   = useApi<SelfProbeE2E>("self_probe_e2e", 30_000, initial?.self_probe_e2e ?? null);

  /* ── observatory summary ─────────────────────────────────────────── */
  const retrieve = summary?.retrieval_success_rate_24h ?? null;
  const integrity = summary && summary.integrity_checks_24h > 0
    ? (summary.integrity_passes_24h / summary.integrity_checks_24h) * 100 : null;

  /* ── hero ─────────────────────────────────────────────────────────── */
  const totalBlobs = blobs.data ? String(blobs.data.summary.total_blobs) : "—";
  const avgPerSlot = blobs.data ? Number(blobs.data.summary.avg_per_slot).toFixed(2) : "—";
  const blobTrend = (blobs.data?.series ?? []).map(r => Number(r.avg_blobs));

  const feeRows = fee.data?.series ?? [];
  const latestFee = feeRows.length ? feeRows[feeRows.length - 1] : null;
  const feeValue = latestFee?.basefee_wei != null
    ? fmtGwei(latestFee.basefee_wei)
    : latestFee ? "< 1 gwei" : "—";
  const feeTrend = feeRows.map(r => r.basefee_wei != null ? Number(r.basefee_wei) : null);

  const finSeries = (fin.data?.series ?? []).filter(r => r.finalized_slot != null);
  const lagNow = finSeries.length
    ? finSeries[finSeries.length - 1].head_slot - finSeries[finSeries.length - 1].finalized_slot! : null;
  const lagTrend = finSeries.map(r => r.head_slot - r.finalized_slot!);
  // 정상 finality gap ≈ 96 slots (3 epochs: HEAD → JUSTIFIED → FINALIZED).
  // 128 slots(4 epochs)까지 good, 192 slots(6 epochs)까지 warn, 그 이상 bad.
  const lagState: DaState = lagNow == null ? "unknown" : lagNow <= 128 ? "good" : lagNow <= 192 ? "warn" : "bad";

  const kzgChecked = kzg.data ? kzg.data.summary.verified_true + kzg.data.summary.verified_false : 0;
  const kzgRate = kzgChecked > 0 ? (kzg.data!.summary.verified_true / kzgChecked) * 100 : null;
  const kzgState = tri(kzgRate, 99.99, 99);

  /* ── liveness ────────────────────────────────────────────────────── */
  const avgBlobs = blobs.data ? Number(blobs.data.summary.avg_per_slot) : null;
  const blobTarget = blobs.data?.target ?? 3;
  const blobCap = blobs.data?.cap ?? 6;
  const utilPct = avgBlobs != null ? (avgBlobs / blobTarget) * 100 : null;
  const blobSlotPct = blobs.data
    ? ((100 * blobs.data.summary.slots_with_blobs) / Math.max(Number(blobs.data.summary.slots), 1)).toFixed(0)
    : "—";
  const laneState: DaState = utilPct == null ? "unknown" : utilPct > 90 ? "bad" : utilPct > 70 ? "warn" : "good";

  const sRows = sidecar.data?.series ?? [];
  const sLatest = sRows.length ? sRows[sRows.length - 1] : null;
  const deadline = sidecar.data?.attestation_deadline_ms ?? 4000;
  // p95가 deadline을 약간 넘어도 validator 90만+ 중 대다수는 정상 attest.
  // 6s까지 good, 8s까지 warn, 그 이상 bad.
  const sidecarState: DaState = sLatest
    ? sLatest.polling_p95_ms <= 6000 ? "good"
      : sLatest.polling_p95_ms <= 8000 ? "warn"
      : "bad"
    : "unknown";

  const gSummary = gossip.data?.summary;
  const gOverPct = gSummary && gSummary.n > 0 ? (gSummary.over_deadline / gSummary.n) * 100 : null;
  // 0.5% 이하는 Ethereum mainnet 정상 범위. 기존 0.1%는 너무 빡빡.
  const gossipState: DaState = gOverPct != null ? (gOverPct < 1 ? "good" : gOverPct < 5 ? "warn" : "bad") : "unknown";

  const iSummary = incl.data?.summary;
  const inclState: DaState = iSummary ? (iSummary.submit_p95_ms <= 60_000 ? "good" : "warn") : "unknown";

  const blobHours = (blobs.data?.series ?? []).map(r => ({ time: r.bucket.slice(11, 16), avg_blobs: Number(r.avg_blobs) }));
  const feeHours = feeRows.map(r => ({ time: r.bucket.slice(11, 16), basefee: r.basefee_wei != null ? Number(r.basefee_wei) : 0 }));
  const sidecarHours = sRows.map(r => ({ time: r.bucket.slice(11, 16), p95: Number(r.polling_p95_ms) }));

  const livenessVerdict = worst([laneState, sidecarState, gossipState, inclState]);

  /* ── safety ──────────────────────────────────────────────────────── */
  const head = casper.data?.latest_head;
  const finD = casper.data?.latest_finality;
  const gap  = casper.data?.finality_gap;
  const headEpoch      = head ? Math.floor(head.head_slot / 32) : null;
  const justifiedEpoch = finD?.current_justified_epoch ?? null;
  const finalizedEpoch = finD?.finalized_epoch ?? null;
  const gapSec = gap?.seconds_since_last_finality_update ?? null;
  const cadence = 384;
  const finState: DaState = gapSec == null ? "unknown" : gapSec > 768 ? "bad" : gapSec > cadence ? "warn" : "good";

  const rSummary = reorg.data?.summary;
  // depth 1 reorg은 proposer timing 경쟁이라 정상. deep(≥2)만 경고 대상.
  const reorgState: DaState = rSummary == null ? "unknown" : rSummary.critical_30d > 0 ? "bad" : rSummary.deep_30d > 0 ? "warn" : "good";

  const buckets = surv.data?.buckets ?? [];
  const worstRate = buckets.length ? Math.min(...buckets.map(b => Number(b.rate_pct))) : null;
  const retState = tri(worstRate, 99.5, 95);
  // Adapt eth survival_by_age buckets to the shared SurvivalCurveCard shape so
  // Ethereum's retention curve matches the other 3 DAs (same card + archival
  // link + retention+2d cap). Rendered in Activity now, not Safety.
  const ethSurvivalRows: SurvivalPoint[] = buckets.map((b) => ({
    bucket: b.age_bucket,
    success_rate: Number(b.rate_pct),
    p50_latency_ms: b.p50_ms,
    p95_latency_ms: b.p95_ms,
    attempts: b.total,
    successes: b.available,
  }));

  const pSummary = probe.data?.summary;
  const probeRate = pSummary && pSummary.submitted_ok > 0
    ? (pSummary.retrieved / pSummary.submitted_ok) * 100 : null;

  const safetyVerdict = worst([finState, reorgState, kzgState, retState]);

  /* ── render ──────────────────────────────────────────────────────── */
  return (
    <div className="gfa" data-source="ethereum">
      <>
      {/* Eth-only "live metrics (24h)" KPI strip removed — design unify: the
          other 3 DAs don't lead Activity with a summary strip (this data lives
          in the Summary tab). */}

      {/* Eth-only hero sparklines removed — Activity now opens with the Liveness
          section like the other 3 DAs. Finality/KZG belong to Trust; blob
          production & base fee remain in the Liveness stat tiles below. */}

      {/* ═══════════════════════════════════════════════════════════════
          LIVENESS
          ═══════════════════════════════════════════════════════════════ */}
      <section className="gfa-section">
        <header className="gfa-head">
          <span className="gfa-dot" data-state={livenessVerdict} />
          <h2>Liveness</h2>
          <InfoTooltip text={t("info.ethRollupReady")} />
          <span className="gfa-meta">posted · retrieve · blob lane · fee · propagation · inclusion</span>
        </header>

        {/* ── Honest CORE (shared across all 4 DAs): organic throughput
             (bytes) + DA-side retrieval availability. ETH previously had no
             core row — the other 3 lead Activity with these. ──────────── */}
        <ActivityCoreTiles summary={summary} />

        {/* ── ETH-specific: blob lane / fee / sidecar ──────────────── */}
        <div className="gfa-grid" data-cols="3">
          {/* Blob Utilization */}
          <div className="gfa-stat" data-state={laneState === "unknown" ? undefined : laneState}>
            <span className="gfa-stat-label">Blob Utilization</span>
            <span className="gfa-stat-value">{utilPct != null ? `${utilPct.toFixed(0)}%` : "—"}</span>
            <span className="gfa-stat-sub">avg {avgBlobs?.toFixed(2) ?? "—"} / target {blobTarget} · {blobSlotPct}% slots w/ blobs</span>
            <div className="gfa-tip">
              <Row k="avg blobs/slot" v={avgBlobs?.toFixed(2) ?? "—"} />
              <Row k="target (EIP-7742)" v={String(blobTarget)} />
              <Row k="cap" v={String(blobCap)} />
              <Row k="utilization" v={utilPct != null ? `${utilPct.toFixed(1)}%` : "—"} />
              <Row k="slots w/ blobs" v={`${blobSlotPct}%`} />
              <Row k="total 6h" v={String(blobs.data?.summary.total_blobs ?? "—")} />
              <Row k="slots sampled" v={String(blobs.data?.summary.slots ?? "—")} />
              <TipNote><strong>Meaning:</strong> {t("info.ethBlobUtilizationNote")}</TipNote>
            </div>
          </div>
          {/* Base Fee */}
          <div className="gfa-stat">
            <span className="gfa-stat-label">Base Fee</span>
            <span className="gfa-stat-value">{feeValue}</span>
            <span className="gfa-stat-sub">excess {fmtExcess(latestFee?.avg_excess)} · frac {fee.data?.update_fraction?.toLocaleString() ?? "—"}</span>
            <div className="gfa-tip">
              <Row k="base fee (gwei)" v={latestFee?.basefee_wei != null ? fmtGwei(latestFee.basefee_wei) : "< 1 gwei"} />
              <Row k="base fee (ETH)" v={latestFee?.basefee_wei != null ? fmtEth(latestFee.basefee_wei) : "< 0.000000001 ETH"} />
              <Row k="excess_blob_gas" v={latestFee ? latestFee.avg_excess.toLocaleString() : "—"} />
              <Row k="update_fraction" v={fee.data?.update_fraction?.toLocaleString() ?? "—"} />
              <TipNote><strong>Meaning:</strong> {t("info.ethBaseFeeNote")}</TipNote>
            </div>
          </div>
          {/* Sidecar p50/p95 */}
          <div className="gfa-stat" data-state={sidecarState === "unknown" ? undefined : sidecarState}>
            <span className="gfa-stat-label">Sidecar p50 / p95</span>
            <span className="gfa-stat-value">{sLatest ? `${fmtMs(sLatest.polling_p50_ms)} / ${fmtMs(sLatest.polling_p95_ms)}` : "—"}</span>
            <span className="gfa-stat-sub">deadline {deadline}ms · {sLatest ? `n=${sLatest.n}` : "—"}{sidecar.data?.has_gossip_data ? " · gossip ✓" : ""}</span>
            <div className="gfa-tip">
              <TipTitle>Beacon sidecar polling</TipTitle>
              <Row k="p50" v={sLatest ? fmtMs(sLatest.polling_p50_ms) : "—"} />
              <Row k="p95" v={sLatest ? fmtMs(sLatest.polling_p95_ms) : "—"} />
              <Row k="deadline" v={`${deadline}ms`} />
              <Row k="samples" v={sLatest ? String(sLatest.n) : "—"} />
              <Row k="gossip data" v={sidecar.data?.has_gossip_data ? "available" : "no"} />
              <TipNote>
                <strong>Watch p95 vs deadline.</strong><br />
                {t("info.ethSidecarNote")}
              </TipNote>
            </div>
          </div>
        </div>

        {/* ── Panel: Blob lane hourly ──────────────────────────────── */}
        <div className="gfa-panel" style={{ marginTop: 12 }}>
          <div className="gfa-panel-label">
            Blob lane hourly
            <InfoTooltip text={t("info.ethBlobLane")} />
            <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
              6h rolling · 3 metrics
            </span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, marginTop: 8 }}>
            <MetricBarChart data={blobHours} dataKey="avg_blobs" label="Avg blobs / slot" color="#2563eb" format={v => v.toFixed(2)} />
            <MetricBarChart data={feeHours} dataKey="basefee" label="Blob base fee" color="#b54708" format={v => fmtGwei(v)} />
            <MetricBarChart data={sidecarHours} dataKey="p95" label="Sidecar p95 latency" color="#0891b2" format={v => fmtMs(v)} />
          </div>
        </div>

        {/* ── Panel: Gossip propagation ────────────────────────────── */}
        <div className="gfa-panel" style={{ marginTop: 12 }}>
          <div className="gfa-panel-label">
            Gossip propagation
            <InfoTooltip text={t("info.ethGossip")} />
            <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
              attestation deadline {gossip.data?.attestation_deadline_ms ?? 4000}ms
            </span>
          </div>
          <div className="gfa-grid" data-cols="3" style={{ marginTop: 8 }}>
            {/* Over deadline */}
            <div className="gfa-stat" data-state={gossipState === "unknown" ? undefined : gossipState}>
              <span className="gfa-stat-label">Over Deadline</span>
              <span className="gfa-stat-value">{gSummary ? String(gSummary.over_deadline) : "—"}</span>
              <span className="gfa-stat-sub">{gOverPct != null ? `${gOverPct.toFixed(2)}%` : "—"} of {gSummary?.n.toLocaleString() ?? "—"}</span>
              <div className="gfa-tip">
                <Row k="over deadline" v={String(gSummary?.over_deadline ?? "—")} />
                <Row k="total observed" v={gSummary?.n.toLocaleString() ?? "—"} />
                <Row k="over ratio" v={gOverPct != null ? `${gOverPct.toFixed(3)}%` : "—"} />
                <TipNote><strong>Meaning:</strong> {t("info.ethGossipNote")}</TipNote>
              </div>
            </div>
            {/* Gossip p50 */}
            <div className="gfa-stat">
              <span className="gfa-stat-label">Gossip p50</span>
              <span className="gfa-stat-value">{gSummary?.p50_ms != null ? fmtMs(gSummary.p50_ms) : "—"}</span>
              <span className="gfa-stat-sub">median arrival latency</span>
            </div>
            {/* Gossip p95 */}
            <div className="gfa-stat">
              <span className="gfa-stat-label">Gossip p95</span>
              <span className="gfa-stat-value">{gSummary?.p95_ms != null ? fmtMs(gSummary.p95_ms) : "—"}</span>
              <span className="gfa-stat-sub">tail latency</span>
            </div>
          </div>
          {/* Gossip series — p50/p95 line chart with deadline reference */}
          {(() => {
            const gSeries = (gossip.data?.series ?? []).map(g => ({
              time: g.bucket.slice(11, 16),
              p50: g.p50_ms,
              p95: g.p95_ms,
              n: g.n,
            }));
            if (!gSeries.length) return null;
            const dl = gossip.data?.attestation_deadline_ms ?? 4000;
            return (
              <div style={{ marginTop: 10 }}>
                <ResponsiveContainer width="100%" height={100}>
                  <LineChart data={gSeries} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
                    <XAxis dataKey="time" tick={{ fontSize: 9, fill: "#999" }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={50} />
                    <YAxis hide domain={[0, (max: number) => Math.max(max * 1.1, dl * 1.15)]} />
                    <ReferenceLine y={dl} stroke="#dc2626" strokeDasharray="4 3" strokeWidth={1} opacity={0.5} label={{ value: `${dl / 1000}s deadline`, position: "right", fontSize: 9, fill: "#dc2626", opacity: 0.7 }} />
                    <RTooltip
                      content={({ active, payload, label: tl }: any) => {
                        if (!active || !payload?.length) return null;
                        const p50 = payload.find((p: any) => p.dataKey === "p50")?.value;
                        const p95 = payload.find((p: any) => p.dataKey === "p95")?.value;
                        const n = payload[0]?.payload?.n;
                        return (
                          <div style={{ background: "rgba(15,23,42,0.92)", color: "#e2e8f0", padding: "6px 10px", borderRadius: 6, fontSize: 11, fontFamily: "ui-monospace, monospace", fontWeight: 600, whiteSpace: "nowrap", boxShadow: "0 4px 12px rgba(0,0,0,0.25)" }}>
                            <div style={{ color: "#94a3b8", fontWeight: 400, marginBottom: 2 }}>{tl} · n={n}</div>
                            <div><span style={{ color: "#16a34a" }}>p50</span> {fmtMs(p50)} · <span style={{ color: "#2563eb" }}>p95</span> {fmtMs(p95)}</div>
                          </div>
                        );
                      }}
                      cursor={{ stroke: "rgba(0,0,0,0.1)" }}
                      isAnimationActive={false}
                    />
                    <Line type="monotone" dataKey="p50" stroke="#16a34a" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="p95" stroke="#2563eb" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            );
          })()}
        </div>

        {/* ── Panel: Inclusion probes ──────────────────────────────── */}
        <div className="gfa-panel" style={{ marginTop: 12 }}>
          <div className="gfa-panel-label">
            Inclusion probes
            <InfoTooltip text={t("info.ethInclusionProbe")} />
            <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
              {iSummary ? `${iSummary.confirmed}/${iSummary.total} confirmed` : "—"}
            </span>
          </div>
          <div className="gfa-grid" data-cols="3" style={{ marginTop: 8 }}>
            {/* Submit latency */}
            <div className="gfa-stat" data-state={inclState === "unknown" ? undefined : inclState}>
              <span className="gfa-stat-label">Submit p50 / p95</span>
              <span className="gfa-stat-value">{iSummary ? `${fmtMs(iSummary.submit_p50_ms)} / ${fmtMs(iSummary.submit_p95_ms)}` : "—"}</span>
              <span className="gfa-stat-sub">broadcast latency</span>
              <div className="gfa-tip">
                <Row k="submit p50" v={iSummary ? fmtMs(iSummary.submit_p50_ms) : "—"} />
                <Row k="submit p95" v={iSummary ? fmtMs(iSummary.submit_p95_ms) : "—"} />
                <Row k="n with inclusion" v={String(iSummary?.n_with_inclusion ?? "—")} />
                <TipNote><strong>Meaning:</strong> {t("info.ethSubmitNote")}</TipNote>
              </div>
            </div>
            {/* Inclusion latency */}
            <div className="gfa-stat">
              <span className="gfa-stat-label">Inclusion p50 / p95</span>
              <span className="gfa-stat-value">{iSummary?.inclusion_p50_ms != null ? `${fmtMs(iSummary.inclusion_p50_ms)} / ${fmtMs(iSummary.inclusion_p95_ms!)}` : "—"}</span>
              <span className="gfa-stat-sub">chain confirmation latency</span>
              <div className="gfa-tip">
                <Row k="inclusion p50" v={iSummary?.inclusion_p50_ms != null ? fmtMs(iSummary.inclusion_p50_ms) : "—"} />
                <Row k="inclusion p95" v={iSummary?.inclusion_p95_ms != null ? fmtMs(iSummary.inclusion_p95_ms) : "—"} />
                <TipNote><strong>Meaning:</strong> {t("info.ethInclusionNote")}</TipNote>
              </div>
            </div>
            {/* Pending / Failed */}
            <div className="gfa-stat" data-state={iSummary && iSummary.failed > 0 ? "bad" : undefined}>
              <span className="gfa-stat-label">Pending / Failed</span>
              <span className="gfa-stat-value">{iSummary ? `${iSummary.pending} / ${iSummary.failed}` : "—"}</span>
              <span className="gfa-stat-sub">{iSummary ? `of ${iSummary.total} probes` : "—"}{iSummary && iSummary.failed > 0 ? " ⚠" : ""}</span>
              <div className="gfa-tip">
                <Row k="pending" v={String(iSummary?.pending ?? "—")} />
                <Row k="failed" v={String(iSummary?.failed ?? "—")} />
                <Row k="total probes" v={String(iSummary?.total ?? "—")} />
                <Row k="confirmed" v={String(iSummary?.confirmed ?? "—")} />
                <TipNote><strong>Meaning:</strong> {t("info.ethPendingFailedNote")}</TipNote>
              </div>
            </div>
          </div>
          {/* Recent probe events */}
          {(incl.data?.points ?? []).length > 0 && (
            <div className="tableWrap" style={{ marginTop: 8 }}>
              <table className="decisionTable" style={{ minWidth: 0, fontSize: 11 }}>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th className="numeric">Submit</th>
                    <th className="numeric">Inclusion</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {incl.data!.points.slice(0, 6).map(p => (
                    <tr key={p.probe_id}>
                      <td>{p.submit_timestamp?.slice(5, 16).replace("T", " ")}</td>
                      <td className="numeric">{fmtMs(p.submit_latency_ms)}</td>
                      <td className="numeric">{p.inclusion_latency_ms != null ? fmtMs(p.inclusion_latency_ms) : "—"}</td>
                      <td>
                        <span className="badge" data-state={p.submit_status === "confirmed" ? "good" : p.submit_status === "pending" ? undefined : "bad"}>
                          {p.submit_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Blob demand by rollup + actual $/MiB cost (per-rollup gap the audit
            flagged; data live at /overview, (unknown) bucket shown honestly). */}
        <RollupDemandPanel overview={overview ?? null} />

        {/* Blob survival by age — shared retention-curve card, same as the
            other 3 DAs; lives in Activity (moved from Safety) so all four show
            retention here. Archival link → Blobscan; capped at retention+2d. */}
        <SurvivalCurveCard da="ethereum" rows={ethSurvivalRows} />
      </section>
      </>

      <>
      {/* ═══════════════════════════════════════════════════════════════
          SAFETY
          ═══════════════════════════════════════════════════════════════ */}
      <section className="gfa-section">
        <header className="gfa-head">
          <span className="gfa-dot" data-state={safetyVerdict} />
          <h2>Safety</h2>
          <InfoTooltip text={t("info.ethSafetyOverview")} />
          <span className="gfa-meta">finality · reorg · KZG · retention</span>
        </header>

        {/* Trust priority order (UI redesign 2026-06-05):
            ① verification & retrievability → ② decentralization → ③ participation. */}

        {/* ① VERIFICATION & RETRIEVABILITY */}
        <TierLabel>Verification &amp; retrievability</TierLabel>
        {/* Stat cards: KZG / Probe E2E */}
        <div className="gfa-grid" data-cols="2">
          {/* KZG Pass Rate */}
          <div className="gfa-stat" data-state={kzgState === "unknown" ? undefined : kzgState}>
            <span className="gfa-stat-label">KZG Pass Rate</span>
            <span className="gfa-stat-value">{kzgRate != null ? `${kzgRate.toFixed(2)}%` : "—"}</span>
            <span className="gfa-stat-sub">{kzg.data?.summary.verified_false ?? 0} fail · {kzg.data?.summary.unverified ?? 0} unverified · {kzg.data?.summary.total ?? 0} total</span>
            <div className="gfa-tip">
              <Row k="verified true" v={String(kzg.data?.summary.verified_true ?? "—")} />
              <Row k="verified false" v={String(kzg.data?.summary.verified_false ?? "—")} />
              <Row k="unverified" v={String(kzg.data?.summary.unverified ?? "—")} />
              <Row k="total" v={String(kzg.data?.summary.total ?? "—")} />
              <TipNote><strong>Meaning:</strong> {t("info.ethKzgNote")}</TipNote>
            </div>
          </div>
          {/* Probe E2E */}
          <div className="gfa-stat" data-state={probeRate != null ? tri(probeRate, 99, 95) : undefined}>
            <span className="gfa-stat-label">Probe E2E</span>
            <span className="gfa-stat-value">{probeRate != null ? `${probeRate.toFixed(1)}%` : "—"}</span>
            <span className="gfa-stat-sub">{pSummary ? `${pSummary.retrieved}/${pSummary.submitted_ok} retrieved` : "—"}{pSummary?.avg_retrieve_ms != null ? ` · ${fmtMs(pSummary.avg_retrieve_ms)}` : ""}</span>
            <div className="gfa-tip">
              <Row k="submitted" v={String(pSummary?.submitted_ok ?? "—")} />
              <Row k="retrieved" v={String(pSummary?.retrieved ?? "—")} />
              <Row k="retrieval failed" v={String(pSummary?.retrieval_failed ?? "—")} />
              <Row k="retrieval pending" v={String(pSummary?.retrieval_pending ?? "—")} />
              <Row k="data match" v={String(pSummary?.data_match_ok ?? "—")} />
              <Row k="data mismatch" v={String(pSummary?.data_mismatch ?? "—")} />
              <Row k="avg retrieve" v={pSummary?.avg_retrieve_ms != null ? fmtMs(pSummary.avg_retrieve_ms) : "—"} />
              <TipNote><strong>Meaning:</strong> {t("info.ethProbeE2eNote")}</TipNote>
            </div>
          </div>
        </div>

        {/* ② DECENTRALIZATION */}
        <TierLabel>Decentralization</TierLabel>
        <ClientDiversityPanel data={clientDiversity ?? null} />

        {/* ③ PARTICIPATION & CHAIN SAFETY */}
        <TierLabel>Participation &amp; chain safety</TierLabel>
        {/* ── Panel: Casper FFG finality ───────────────────────────── */}
        <div className="gfa-panel">
          <div className="gfa-panel-label">
            Casper FFG finality
            <InfoTooltip text={t("info.ethFinality")} />
            <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
              cadence {cadence}s · 2 epochs
            </span>
          </div>
          {/* Pipeline */}
          <div className="c1Pipe" style={{ marginTop: 8 }}>
            <div className="c1EpNode">
              <span className="c1EpLabel">HEAD</span>
              <span className="c1EpVal">{headEpoch?.toLocaleString() ?? "—"}</span>
              <span className="c1EpSub">slot {head?.head_slot?.toLocaleString() ?? "—"}</span>
            </div>
            <span className="c1Arrow">
              <svg width="20" height="10" viewBox="0 0 20 10"><path d="M0 5h14m0 0l-3.5-3m3.5 3l-3.5 3" stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </span>
            <div className="c1EpNode">
              <span className="c1EpLabel">JUSTIFIED</span>
              <span className="c1EpVal">{justifiedEpoch?.toLocaleString() ?? "—"}</span>
            </div>
            <span className="c1Arrow">
              <svg width="20" height="10" viewBox="0 0 20 10"><path d="M0 5h14m0 0l-3.5-3m3.5 3l-3.5 3" stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </span>
            <div className="c1EpNode c1EpFin">
              <span className="c1EpLabel">FINALIZED</span>
              <span className="c1EpVal">{finalizedEpoch?.toLocaleString() ?? "—"}</span>
            </div>
          </div>
          {/* Finality gap stat inline */}
          <div className="gfa-grid" data-cols="3" style={{ marginTop: 10 }}>
            <div className="gfa-stat" data-state={finState === "unknown" ? undefined : finState}>
              <span className="gfa-stat-label">Finality Gap</span>
              <span className="gfa-stat-value">{gapSec != null ? `${gapSec}s` : "—"}</span>
              <span className="gfa-stat-sub">last interval {gap?.last_interval_seconds != null ? `${gap.last_interval_seconds}s` : "—"}</span>
              <div className="gfa-tip">
                <Row k="since last finality" v={gapSec != null ? `${gapSec}s` : "—"} />
                <Row k="last interval" v={gap?.last_interval_seconds != null ? `${gap.last_interval_seconds}s` : "—"} />
                <Row k="normal cadence" v={`${cadence}s`} />
                <Row k="warn threshold" v={`>${cadence}s`} />
                <Row k="critical threshold" v=">768s (4 epoch)" />
                <TipNote><strong>Meaning:</strong> {t("info.ethFinalityNote")}</TipNote>
              </div>
            </div>
            <div className="gfa-stat">
              <span className="gfa-stat-label">Sync Distance <InfoTooltip text={t("info.ethSyncDistance")} /></span>
              <span className="gfa-stat-value">{head?.sync_distance != null ? `${head.sync_distance} slots` : "—"}</span>
              <span className="gfa-stat-sub">{head?.sync_distance === 0 ? "fully synced" : "syncing"}</span>
            </div>
            <div className="gfa-stat">
              <span className="gfa-stat-label">Connected Peers <InfoTooltip text={t("info.ethPeerCount")} /></span>
              <span className="gfa-stat-value">{head?.lighthouse_connected_peers ?? head?.geth_peer_count ?? "—"}</span>
              <span className="gfa-stat-sub">beacon + execution</span>
            </div>
          </div>
        </div>

        {/* ── Panel: Chain stability ───────────────────────────────── */}
        <div className="gfa-panel" style={{ marginTop: 12 }}>
          <div className="gfa-panel-label">
            Chain stability
            <InfoTooltip text={t("info.ethReorg")} />
            <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
              30d window · {rSummary?.total_30d ?? 0} events
            </span>
          </div>
          <div className="gfa-grid" data-cols="3" style={{ marginTop: 8 }}>
            <div className="gfa-stat" data-state={reorgState === "unknown" ? undefined : reorgState}>
              <span className="gfa-stat-label">Reorgs 30d</span>
              <span className="gfa-stat-value">{rSummary?.total_30d ?? "—"}</span>
              <span className="gfa-stat-sub">{rSummary?.deep_30d ?? 0} deep · 24h: {rSummary?.total_24h ?? "—"}</span>
              <div className="gfa-tip">
                <Row k="total 30d" v={String(rSummary?.total_30d ?? "—")} />
                <Row k="total 24h" v={String(rSummary?.total_24h ?? "—")} />
                <Row k="deep (≥2 slots)" v={String(rSummary?.deep_30d ?? "—")} />
                <Row k="critical" v={String(rSummary?.critical_30d ?? "—")} />
                <TipNote><strong>Meaning:</strong> {t("info.ethReorg30dNote")}</TipNote>
              </div>
            </div>
            <div className="gfa-stat" data-state={rSummary && (rSummary.max_depth_30d ?? 0) >= 2 ? "bad" : undefined}>
              <span className="gfa-stat-label">Max Depth</span>
              <span className="gfa-stat-value">{rSummary?.max_depth_30d ?? "—"}</span>
              <span className="gfa-stat-sub">avg {rSummary?.avg_depth_30d?.toFixed(1) ?? "—"}</span>
              <div className="gfa-tip">
                <Row k="max depth 30d" v={String(rSummary?.max_depth_30d ?? "—")} />
                <Row k="avg depth" v={rSummary?.avg_depth_30d != null ? rSummary.avg_depth_30d.toFixed(2) : "—"} />
                <Row k="blobs affected" v={String(rSummary?.total_affected_blobs_30d ?? "—")} />
                <TipNote><strong>Meaning:</strong> {t("info.ethReorgMaxDepthNote")}</TipNote>
              </div>
            </div>
            <div className="gfa-stat">
              <span className="gfa-stat-label">Blobs Affected</span>
              <span className="gfa-stat-value">{rSummary?.total_affected_blobs_30d ?? "—"}</span>
              <span className="gfa-stat-sub">last event {rSummary?.last_event_at?.slice(5, 16).replace("T", " ") ?? "—"}</span>
            </div>
          </div>
          {/* Reorg event table */}
          {reorg.data && reorg.data.events.length > 0 && (
            <div className="tableWrap" style={{ marginTop: 8 }}>
              <table className="decisionTable" style={{ minWidth: 0, fontSize: 11 }}>
                <thead><tr><th>Time</th><th className="numeric">Slot</th><th className="numeric">Depth</th><th className="numeric">Blobs</th></tr></thead>
                <tbody>
                  {reorg.data.events.slice(0, 6).map(r => (
                    <tr key={`${r.event_timestamp}-${r.slot}`}>
                      <td>{r.event_timestamp?.slice(5, 16).replace("T", " ")}</td>
                      <td className="numeric">{r.slot.toLocaleString()}</td>
                      <td className="numeric">
                        <span className="badge" data-state={(r.depth ?? 0) >= 2 ? "bad" : "good"}>{r.depth ?? "—"}</span>
                      </td>
                      <td className="numeric">{r.affected_blob_count ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* KZG / Probe E2E grid + client diversity relocated above to the
            verification & decentralization tiers (UI redesign 2026-06-05). */}

        {/* Blob survival by age moved to the Activity tab as the shared
            <SurvivalCurveCard> — unified with the other 3 DAs. */}

        {/* Cross-source agreement · Observation sources 제거됨.
           BONDA 인프라 건강도 지표이지 Ethereum DA security가 아님.
           향후 Observatory/Status 페이지로 이동 예정. */}
      </section>
      </>

    </div>
  );
}

// Small muted tier divider for the Trust priority grouping
// (verification → decentralization → participation). Same visual language as
// the other 3 DA Trust tabs.
function TierLabel({ children }: { children: ReactNode }) {
  return (
    <div style={{ marginTop: 18, marginBottom: 2, fontSize: 10.5, fontWeight: 700, letterSpacing: "0.09em", textTransform: "uppercase", color: "rgba(15,23,42,0.38)" }}>
      {children}
    </div>
  );
}

// Safety — CL consensus-client diversity (peer-set sample). The ONLY real
// Ethereum decentralization signal collected. Honest framing enforced: it is a
// liveness / censorship-resistance signal (a >⅓ client is a finality risk via a
// client bug), NOT stake/validator decentralization, and it is our observer's
// peer sample, not the global network.
function ClientDiversityPanel({ data }: { data: EthereumClientDiversity | null }) {
  if (!data || data.clients.length === 0) return null;
  const clients = [...data.clients].sort((a, b) => b.pct - a.pct);
  let acc = 0;
  let nk = 0;
  for (const c of clients) { acc += c.pct; nk++; if (acc > 33.34) break; }
  const top = clients[0];
  const state: DaState = top.pct > 50 ? "bad" : top.pct > 33.34 ? "warn" : "good";
  const palette = ["#2563eb", "#16a34a", "#b54708", "#7c3aed", "#0891b2", "#dc2626", "#94a3b8"];
  return (
    <div className="gfa-panel" style={{ marginTop: 12 }}>
      <div className="gfa-panel-label">
        Consensus-client diversity
        <InfoTooltip text="Share of CL (beacon) client software among the peers our observer node connects to. A single client above ~⅓ is a liveness risk — a bug in it could stall finality. This is a censorship-resistance / liveness signal, NOT stake or validator decentralization, and it is our peer-set sample, not the global network." />
        <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
          {data.total_peers.toLocaleString()} peers · Nakamoto {nk}
        </span>
      </div>
      <div className="gfa-grid" data-cols="3" style={{ marginTop: 8 }}>
        <div className="gfa-stat" data-state={state}>
          <span className="gfa-stat-label">Top Client <InfoTooltip text="Largest CL client by peer share. >50% means a single client bug could halt finality." /></span>
          <span className="gfa-stat-value">{top.pct.toFixed(1)}%</span>
          <span className="gfa-stat-sub">{top.client_kind}</span>
        </div>
        <div className="gfa-stat" data-state={state === "good" ? undefined : state}>
          <span className="gfa-stat-label">Nakamoto</span>
          <span className="gfa-stat-value">{nk}</span>
          <span className="gfa-stat-sub">clients to &gt;⅓ of peers</span>
        </div>
        <div className="gfa-stat">
          <span className="gfa-stat-label">Distinct Clients</span>
          <span className="gfa-stat-value">{clients.length}</span>
          <span className="gfa-stat-sub">CL implementations seen</span>
        </div>
      </div>
      <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 4 }}>
        {clients.map((c, i) => (
          <div key={c.client_kind} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
            <span style={{ flex: "0 0 96px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.client_kind}</span>
            <div style={{ flex: 1, height: 6, background: "var(--line-soft, #eee)", borderRadius: 3, overflow: "hidden" }}>
              <div style={{ width: `${Math.min(100, c.pct)}%`, height: "100%", background: palette[i % palette.length] }} />
            </div>
            <span className="mono" style={{ width: 96, textAlign: "right" }}>{c.pct.toFixed(1)}% · {c.peers}</span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 6, fontSize: 11, color: "rgba(15,23,42,0.5)" }}>
        {data.note ?? "Peer-set sample from our observer node — not the global network or stake distribution. Liveness / censorship-resistance, not stake decentralization."}
      </div>
    </div>
  );
}

// Activity — blob demand by rollup + actual on-chain $/MiB cost (Ethereum
// /overview). "Who posts blobs and how much"; the (unknown) bucket (~half of
// volume) is shown honestly. Cost = gas actually paid per MiB, distinct from
// the network base-fee tile above.
function RollupDemandPanel({ overview }: { overview: DaOverview | null }) {
  if (!overview) return null;
  const stats = (overview.stats ?? {}) as Record<string, unknown>;
  const costMbRaw = stats.avg_cost_per_mb_wei_24h;
  const costMbGwei = costMbRaw != null && isFinite(Number(costMbRaw)) ? Number(costMbRaw) / 1e9 : null;
  type R = { rollup_name: string; blob_count_total: number; tx_count: number };
  const rollups = ((overview.top_rollups as R[] | undefined) ?? [])
    .filter((r) => r && typeof r.blob_count_total === "number" && r.blob_count_total > 0)
    .sort((a, b) => b.blob_count_total - a.blob_count_total);
  if (rollups.length === 0) return null;
  const total = rollups.reduce((s, r) => s + r.blob_count_total, 0);
  const top = rollups.slice(0, 8);
  const maxN = top[0]?.blob_count_total || 1;
  return (
    <div className="gfa-panel" style={{ marginTop: 12 }}>
      <div className="gfa-panel-label">
        Blob demand by rollup
        <InfoTooltip text="Which rollups post blobs to Ethereum and how much (24h, by blob count). '(unknown)' = txs not yet attributed to a named rollup — roughly half of all volume, shown honestly. Cost = blob-gas actually paid per MiB on-chain, distinct from the network base-fee tile above." />
        <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
          {costMbGwei != null ? `${compactNumber(costMbGwei, 1)} Gwei/MiB · ` : ""}{compactNumber(total, 0)} blobs 24h
        </span>
      </div>
      <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
        {top.map((r) => {
          const pct = total > 0 ? (r.blob_count_total / total) * 100 : 0;
          const isUnknown = r.rollup_name === "(unknown)";
          return (
            <div key={r.rollup_name} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
              <span style={{ flex: "0 0 140px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: isUnknown ? "rgba(15,23,42,0.5)" : undefined }}>{r.rollup_name}</span>
              <div style={{ flex: 1, height: 6, background: "var(--line-soft, #eee)", borderRadius: 3, overflow: "hidden" }}>
                <div style={{ width: `${Math.min(100, (r.blob_count_total / maxN) * 100)}%`, height: "100%", background: isUnknown ? "rgba(15,23,42,0.3)" : "#2563eb" }} />
              </div>
              <span className="mono" style={{ width: 92, textAlign: "right" }}>{pct.toFixed(1)}% · {compactNumber(r.blob_count_total, 0)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function KpiCell({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="daDetailKpi">
      <span className="daDetailKpiLabel">{label}</span>
      <strong className="daDetailKpiValue">{value}</strong>
      {hint ? <span className="daDetailKpiHint">{hint}</span> : null}
    </div>
  );
}
