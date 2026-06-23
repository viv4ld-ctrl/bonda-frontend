"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { RoughBars } from "@/components/observatory/RoughBars";
import type {
  CelestiaDaThroughput,
  CelestiaOperationalStats,
  CelestiaTrendPoint,
  FactPage,
  ObservatorySourceSummary,
  SurvivalRow,
} from "@/lib/api";
import type {
  CelestiaConsensusParams,
  CelestiaStakingSnapshot,
  CelestiaValidator,
  CelestiaUptimeSnapshot,
  CelestiaValidatorStatusMix,
} from "@/lib/celestia-staking";
import { compactNumber, relativeTime } from "@/lib/format";
import {
  daAvailability,
  organicThroughput,
  formatBytes,
  formatBytesPerSec,
} from "@/lib/observatory/honestMetrics";
import { DonutChart, TrackedSparkline, type ChartPoint, type DonutSegment } from "@/components/EigendaCharts";
import { RoughBarFill } from "@/components/observatory/RoughBarFill";
import { SectionVerdict } from "@/components/observatory/SectionVerdict";
import { InfoTooltip } from "@/components/InfoTooltip";
import { SurvivalCurveCard } from "@/components/observatory/SurvivalCurveCard";

// State coloring for verdict dots + tile borders, mirrors EigendaLivenessSafety.
type State = "good" | "warn" | "bad" | "unknown";

// SSR-safe relative time: server + initial client hydration shows absolute UTC
// time (deterministic across both). After mount, becomes a live "Xs ago" label
// that ticks every 15s. This avoids hydration mismatch warnings caused by
// `Date.now()` drifting between server render and client hydration.
function TimeAgo({ iso }: { iso: string | null | undefined }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const id = setInterval(() => setMounted((m) => !m || true), 15_000);
    return () => clearInterval(id);
  }, []);
  if (!iso) return <span>—</span>;
  if (!mounted) {
    return <span>{new Date(iso).toISOString().slice(11, 19) + "Z"}</span>;
  }
  return <span>{relativeTime(iso)}</span>;
}

// ============================================================================
// Research snapshot — captured 2026-05-18.
// Sources: celestia-rpc.publicnode.com, docs.celestia.org, CIPs, L2Beat.
// ============================================================================

// Constants that rarely change & aren't worth a live RPC call.
// Spec/version snapshot lives in lib/thresholds.ts so policy bumps are one edit.
import { CELESTIA_NETWORK as NETWORK } from "@/lib/thresholds";

// NOTE: TOP_VALIDATORS_FALLBACK + NETWORK_FALLBACK (2026-05-18 hardcoded
// snapshot) were dropped to enforce the same product-honesty principle that
// justified the Score Hero removal in PR #30. When the live staking snapshot
// fetch fails, the panel now shows an empty state rather than stale numbers
// that look authoritative. The protocol/version constants in CELESTIA_NETWORK
// stay — they're spec/policy bumps maintained on release, not live signals.


// ============================================================================
// Main panel
// ============================================================================

export function CelestiaLivenessSafetyPanel({
  summary,
  survival,
  latestLightNode,
  stakingSnapshot,
  consensusParams,
  daThroughput,
  opStats,
  validatorStatusMix,
  validatorUptime,
  celestiaTrends = [],
}: {
  summary: ObservatorySourceSummary | null;
  survival: SurvivalRow[] | null;
  latestLightNode: FactPage | null;
  stakingSnapshot: CelestiaStakingSnapshot | null;
  consensusParams: CelestiaConsensusParams | null;
  daThroughput: CelestiaDaThroughput | null;
  opStats: CelestiaOperationalStats | null;
  validatorStatusMix: CelestiaValidatorStatusMix | null;
  validatorUptime: CelestiaUptimeSnapshot | null;
  celestiaTrends?: CelestiaTrendPoint[];
}) {
  const t = useTranslations();
  const lnRow = latestLightNode?.rows?.[0] as Record<string, unknown> | undefined;
  const liveHeight =
    typeof lnRow?.network_head === "number" ? lnRow.network_head : null;
  const liveHeightAt =
    typeof lnRow?.observed_at === "string" ? lnRow.observed_at : null;
  const livePeers =
    typeof lnRow?.peers_count === "number" ? lnRow.peers_count : null;
  const liveSyncLag =
    typeof lnRow?.sync_lag === "number" ? lnRow.sync_lag : null;

  // Live staking values — nullable when the Cosmos REST fetch failed.
  // No fallback constants: showing stale 2026-05 numbers labelled as "live"
  // is the same honesty violation that justified Score Hero removal.
  const topValidators: CelestiaValidator[] = stakingSnapshot?.topValidators ?? [];
  const bondedCount: number | null = stakingSnapshot?.bondedCount ?? null;
  const maxValidators: number | null = stakingSnapshot?.maxValidators ?? null;
  const totalBondedTia: number | null = stakingSnapshot?.totalBondedTia ?? null;
  const unbondingDays: number | null = stakingSnapshot?.unbondingDays ?? null;
  const nakamotoLiveness: number | null = stakingSnapshot?.nakamotoLiveness ?? null;
  const nakamotoSafety: number | null = stakingSnapshot?.nakamotoSafety ?? null;
  const stakingFetchedAt = stakingSnapshot?.fetchedAt ?? null;
  const top1Pct = topValidators[0]?.stakePct ?? 0;

  // DA utilization: governance max block size ÷ measured mean block interval.
  // Both inputs are on-chain (consensus params + DB block_headers).
  const govMaxBytes = consensusParams?.blockMaxBytes ?? 33_554_432;
  const measuredBlockTime = daThroughput?.avg_block_time_seconds ?? 6;
  const maxThroughputBps = govMaxBytes / measuredBlockTime;
  const avgThroughputBps = daThroughput?.avg_bytes_per_sec ?? null;
  const utilizationPct =
    avgThroughputBps !== null ? (avgThroughputBps / maxThroughputBps) * 100 : null;

  // Measured operational stats (DAS sampling + posting latency).
  const activeProposers = opStats?.proposers?.unique_proposers ?? null;
  const topProposerPct = opStats?.proposers?.top_proposer_pct ?? null;
  if (!summary) {
    return <div className="panel">{t("summaryUnavailable.panel")}</div>;
  }
  const survivalRows = survival ?? [];
  // Survival filter: show only 1d/3d/7d (matches EigenDA's age bucket cadence).
  // 5m/15m/1h/6h are too short-horizon for the "retention" axis; 14d is the
  // retention cliff and excluded from the 24h rate already (see backend PR #17).
  const surfacedBuckets = new Set(["1d", "3d", "7d"]);
  const sortedSurvival = [...survivalRows]
    .filter((r) => surfacedBuckets.has(r.bucket))
    .sort((a, b) => bucketOrder(a.bucket) - bucketOrder(b.bucket));
  const top10Sum = topValidators.reduce((a, v) => a + v.stakePct, 0);

  // -------- Sparkline series (24h hourly) --------
  const blobsSpark: ChartPoint[] = trendsToPoints(celestiaTrends, "blobs");
  const blocksSpark: ChartPoint[] = trendsToPoints(celestiaTrends, "blocks");
  const dasConfidenceSpark: ChartPoint[] = trendsToPoints(celestiaTrends, "avg_confidence");

  // -------- Liveness pipeline (posting submissions → success) --------
  // Threshold loosened from 99/95 → 95/80. Original 99% was arbitrary; with
  // BONDA's self-prober submitting ~288/day, a handful of transient mempool
  // / RPC failures is normal baseline noise. We don't have a documented
  // Celestia spec baseline so this stays conservative.
  const posting = opStats?.posting ?? null;
  const postingRatio = posting?.success_rate_pct ?? null;
  const postingState: State =
    postingRatio === null ? "unknown" : postingRatio >= 95 ? "good" : postingRatio >= 80 ? "warn" : "bad";
  const postingP50 = posting?.p50_latency_ms ?? null;
  const postingP95 = posting?.p95_latency_ms ?? null;

  // -------- DAS sampling integrity (Celestia equivalent of EigenDA's KZG) --------
  const das = opStats?.das_sampling ?? null;
  const dasAvailPct = das?.available_pct ?? null;
  const dasState: State =
    dasAvailPct === null ? "unknown" : dasAvailPct >= 99 ? "good" : dasAvailPct >= 95 ? "warn" : "bad";

  // Real settle latency (block → availability_settled, p50 ~98s) — distinct from
  // the submit-success% the (renamed) Submit tile shows. New backend field.
  const settle = opStats?.settlement_time ?? null;
  const settleP50 = settle?.p50_seconds ?? null;
  const settleState: State =
    settleP50 === null ? "unknown" : settleP50 <= 120 ? "good" : settleP50 <= 300 ? "warn" : "bad";

  // -------- Proposer rotation (block-production decentralization) --------
  const proposerCoverage =
    activeProposers !== null && bondedCount !== null && bondedCount > 0
      ? (activeProposers / bondedCount) * 100
      : null;
  const proposerState: State =
    proposerCoverage === null ? "unknown" : proposerCoverage >= 70 ? "good" : proposerCoverage >= 40 ? "warn" : "bad";

  // -------- Tile-level summary states (per-tile colored borders) --------
  // Heartbeat tile dropped: it measured BONDA collector's cron health, not
  // Celestia DA health. Same self-health concern that justified dropping
  // Freshness lag in PR #30.
  const tp = organicThroughput(summary);
  const av = daAvailability(summary);
  const retrieveState: State =
    av.rate === null
      ? "unknown"
      : av.rate >= 99
        ? "good"
        : av.rate >= 95
          ? "warn"
          : "bad";
  const postedState: State = (tp.count24h ?? 0) >= 50 ? "good" : "warn";

  const livenessVerdict = worst([postedState, retrieveState, postingState]);
  const safetyVerdict = worst([dasState, proposerState]);

  return (
    <div className="stack gfa" data-source="celestia">
      {/* LIVENESS */}
      <section className="gfa-section">
        <SectionHead
          title="Liveness"
          state={livenessVerdict}
          refreshedAt={summary.refreshed_at}
        />

        {/* Liveness Stat tiles — 3 tiles, sparklines from celestiaTrends hourly
            buckets. Heartbeat dropped (BONDA collector cron self-health, not
            Celestia DA health). source: rows dropped from tooltips — DB table
            names were dev-facing noise. */}
        <SectionVerdict
          items={[
            { label: "Posted", state: postedState },
            { label: "Retrieve", state: retrieveState },
            { label: "Submit", state: postingState },
            { label: "Settlement", state: settleState },
            { label: "DAS sampling", state: dasState },
          ]}
        />
        <div className="gfa-grid" data-cols="5">
          <Stat
            label="Posted"
            meaning="data volume posted (24h)"
            value={tp.bytes24h != null ? formatBytes(tp.bytes24h) : tp.count24h != null ? compactNumber(tp.count24h, 0) : "—"}
            sub={tp.bytesPerSec != null ? `${formatBytesPerSec(tp.bytesPerSec)} · ${compactNumber(tp.count24h ?? 0, 0)} blobs` : `last 24h${summary.last_posted_at ? " · " + relativeTime(summary.last_posted_at) : ""}`}
            state={postedState}
            spark={blobsSpark}
            sparkColor="var(--green)"
            sparkFormat={(v) => compactNumber(v, 0)}
            tip={
              <>
                <Row k="throughput 24h" v={formatBytes(tp.bytes24h)} />
                <Row k="rate" v={formatBytesPerSec(tp.bytesPerSec)} />
                <Row k="blobs 24h (organic)" v={(tp.count24h ?? 0).toLocaleString()} />
                <Row k="self-dispersed" v={`${(summary.self_posted_24h ?? 0).toLocaleString()} (our probe)`} />
                <Row k="last posted" v={relativeTime(summary.last_posted_at)} />
              </>
            }
          />
          <Stat
            label="Retrieve"
            meaning="probes that fetched data back"
            value={av.rate !== null ? `${av.rate.toFixed(2)}%` : "—"}
            sub={av.isHonest && av.probeFailures > 0 ? `${compactNumber(av.attempts, 0)} probes · ${av.probeFailures} probe-side excl` : `${compactNumber(av.attempts, 0)} probes · 7d cliff excl.`}
            state={retrieveState}
            spark={blocksSpark}
            sparkColor="var(--blue)"
            sparkFormat={(v) => compactNumber(v, 0)}
            tip={
              <>
                <Row k="DA-side rate" v={av.rate !== null ? `${av.rate.toFixed(2)}%` : "—"} />
                <Row k="attempts (in-horizon)" v={av.attempts.toLocaleString()} />
                <Row k="DA-side failures" v={av.daFailures.toLocaleString()} />
                <Row k="probe-side excluded" v={av.isHonest ? `${av.probeFailures.toLocaleString()} (our infra)` : "n/a"} />
                <Row k="retention cliff" v="excluded from rate" />
              </>
            }
          />
          <Stat
            label="Submit"
            meaning="blob submissions that succeeded"
            value={postingRatio !== null ? `${postingRatio.toFixed(2)}%` : "—"}
            sub={posting ? `success · ${postingP50 !== null ? Math.round(postingP50) + " ms p50" : compactNumber(posting.submissions, 0) + " subs"}` : undefined}
            state={postingState}
            tip={
              posting ? (
                <>
                  <Row k="submissions 24h" v={posting.submissions.toLocaleString()} />
                  <Row k="successes 24h" v={posting.successes.toLocaleString()} />
                  <Row k="failures 24h" v={posting.failures.toLocaleString()} />
                  <Row k="submit p50" v={postingP50 !== null ? Math.round(postingP50) + " ms" : "—"} />
                  <Row k="submit p95" v={postingP95 !== null ? Math.round(postingP95) + " ms" : "—"} />
                </>
              ) : null
            }
          />
          {/* Real settlement latency (block→availability_settled, p50 ~98s) — the
              true settle signal. The old "Pipeline → settled" tile actually showed
              submit-success% (now relabeled "Submit"). Backend settlement_time. */}
          <Stat
            label="Settlement"
            meaning="block → settled time"
            value={settleP50 !== null ? `${settleP50.toFixed(0)}s` : "—"}
            sub={settle?.p95_seconds != null ? `p95 ${settle.p95_seconds.toFixed(0)}s · block→settled` : "block→settled"}
            state={settleState}
            tip={
              settle ? (
                <>
                  <Row k="p50" v={settle.p50_seconds != null ? `${settle.p50_seconds.toFixed(1)}s` : "—"} />
                  <Row k="p95" v={settle.p95_seconds != null ? `${settle.p95_seconds.toFixed(1)}s` : "—"} />
                  <Row k="avg" v={settle.avg_seconds != null ? `${settle.avg_seconds.toFixed(1)}s` : "—"} />
                  <Row k="max" v={settle.max_seconds != null ? `${settle.max_seconds.toFixed(1)}s` : "—"} />
                  <Row k="samples 24h" v={settle.samples.toLocaleString()} />
                </>
              ) : null
            }
          />
          {/* DAS sampling surfaced in Activity (operational) — was only in the
              CSS-hidden Safety section, so Activity showed zero DAS despite ~14k
              fresh samples/24h. Trust keeps the availability/verification view. */}
          <Stat
            label="DAS sampling"
            meaning="light-client availability samples"
            value={dasAvailPct !== null ? `${dasAvailPct.toFixed(2)}%` : "—"}
            sub={das ? `${compactNumber(das.samples, 0)} samples · ${das.avg_latency_ms !== null ? Math.round(das.avg_latency_ms) + " ms" : ""}` : undefined}
            state={dasState}
            tip={
              das ? (
                <>
                  <Row k="samples 24h" v={das.samples.toLocaleString()} />
                  <Row k="available" v={das.available.toLocaleString()} />
                  <Row k="avg latency" v={das.avg_latency_ms !== null ? Math.round(das.avg_latency_ms) + " ms" : "—"} />
                  <Row k="role" v="light-client share sampling" />
                </>
              ) : null
            }
          />
        </div>

        {/* Full survival rows (incl. the 14d cliff the old card hid) so the
            curve reveals the real max-retained horizon. */}
        <SurvivalCurveCard da="celestia" rows={survivalRows} />

        {/* PostingLatencyPanel removed — it was wrong-category (WRITE vs
            EigenDA's RelayLatencyPanel which is READ), single-row (one
            submitter via one RPC) so the table format was redundant, and
            the same p50/p95 already lives in the Pipeline tooltip. */}

        {/* Validator uptime — bottom-N BONDED validators by uptime in the
            last signed_blocks_window. Bonded-only filtering moved into
            lib/celestia-staking.ts so non-bonded validators (whose missed
            counters accumulated post-deactivation) don't dominate worst-N. */}
        <ValidatorUptimeCard snapshot={validatorUptime} />
      </section>

      {/* SAFETY */}
      <section className="gfa-section">
        <SectionHead
          title="Safety"
          state={safetyVerdict}
          refreshedAt={summary.refreshed_at}
        />

        {/* Trust priority order (UI redesign 2026-06-05):
            availability/verification → decentralization → reference (static). */}

        {/* ① AVAILABILITY & VALIDATOR STATUS — DAS availability leads. */}
        <SectionVerdict
          items={[
            { label: "DAS available", state: dasState },
            { label: "Proposer rotation", state: proposerState },
          ]}
        />
        <TierLabel label="Availability & validator status" />
        {/* Safety Stat tiles — DAS confidence, proposer rotation, jailed events.
            (Active incidents / Mainnet halts / Bonded-vals tiles intentionally
            dropped — see PR #30 commit body.) */}
        <div className="gfa-grid" data-cols="3">
          <Stat
            label="DAS available"
            meaning="available via light-client sampling"
            value={dasAvailPct !== null ? `${dasAvailPct.toFixed(2)}%` : "—"}
            sub={das ? `${compactNumber(das.samples, 0)} samples · ${das.avg_latency_ms !== null ? Math.round(das.avg_latency_ms) + " ms avg" : ""}` : undefined}
            state={dasState}
            spark={dasConfidenceSpark}
            sparkColor="var(--blue)"
            sparkFormat={(v) => `${(v * 100).toFixed(1)}%`}
            tip={
              das ? (
                <>
                  <Row k="samples 24h" v={das.samples.toLocaleString()} />
                  <Row k="available" v={das.available.toLocaleString()} />
                  <Row k="unavailable" v={das.unavailable.toLocaleString()} />
                  <Row k="errors" v={das.errors.toLocaleString()} />
                  <Row k="avg latency" v={das.avg_latency_ms !== null ? Math.round(das.avg_latency_ms) + " ms" : "—"} />
                  <Row k="last sample" v={relativeTime(das.last_sample_at)} />
                </>
              ) : null
            }
          />
          <Stat
            label="Proposer rotation"
            meaning="distinct block proposers seen"
            value={
              proposerCoverage !== null
                ? `${activeProposers}/${bondedCount}`
                : "—"
            }
            sub={
              proposerCoverage !== null
                ? `${proposerCoverage.toFixed(1)}% of bonded set${topProposerPct !== null ? " · top " + topProposerPct.toFixed(2) + "%" : ""}`
                : undefined
            }
            state={proposerState}
            tip={
              <>
                <Row k="unique proposers 24h" v={String(activeProposers ?? "—")} />
                <Row k="bonded set" v={bondedCount !== null ? String(bondedCount) : "—"} />
                <Row k="top proposer share" v={topProposerPct !== null ? topProposerPct.toFixed(2) + "%" : "—"} />
                <Row k="warn ≤" v="40% coverage" />
              </>
            }
          />
          <Stat
            label="Jailed validators"
            meaning="validators jailed for downtime"
            value={validatorStatusMix !== null ? String(validatorStatusMix.jailed) : "—"}
            sub={
              validatorStatusMix !== null
                ? `tombstoned ${validatorStatusMix.tombstoned} · unbonding ${validatorStatusMix.unbonding}`
                : undefined
            }
            // Marked "unknown" (no color signal) — count is dominated by
            // cumulative historical jails over 2+ years of mainnet, not a
            // current health signal. EigenDA's Signing/Retrieve tiles use the
            // same "no documented baseline = unknown" pattern.
            state="unknown"
            tip={
              validatorStatusMix !== null ? (
                <>
                  <Row k="jailed (cumulative)" v={String(validatorStatusMix.jailed)} />
                  <Row k="tombstoned" v={String(validatorStatusMix.tombstoned)} />
                  <Row k="unbonding" v={String(validatorStatusMix.unbonding)} />
                  <Row k="unbonded" v={String(validatorStatusMix.unbonded)} />
                  <Row k="bonded" v={String(validatorStatusMix.bonded)} />
                </>
              ) : null
            }
          />
        </div>

        {/* DAS sampling integrity stacked bar — Celestia equivalent of
            EigenDA's KZG IntegrityBar (pass/fail/inconclusive). */}
        <DasSamplingBar das={das} />

        {/* ② DECENTRALIZATION */}
        <TierLabel label="Decentralization" />
        {/* Validator status mix — the Celestia equivalent of EigenDA's
            "Operator status mix". Live counts from Cosmos REST. */}
        <ValidatorStatusMixCard mix={validatorStatusMix} bondedCount={bondedCount} maxValidators={maxValidators} />

        {/* Stake concentration — moved from Liveness to Safety to match
            EigenDA's StakeConcentrationPanel placement. Empty state when the
            Cosmos REST snapshot is unavailable (no stale fallback numbers). */}
        {stakingSnapshot ? (
          <div className="celChartCard">
            <header className="celValHeader">
              <h3 style={{ display: "inline-flex", alignItems: "center", margin: 0 }}>
                Validator stake concentration
                <InfoTooltip text={t("info.validatorConcentration")} />
              </h3>
              <p className="celSub">
                Top 10 hold <strong>{top10Sum.toFixed(2)}%</strong> · Nakamoto:
                <span className="celPill"> liveness <strong>{nakamotoLiveness ?? "—"}</strong></span>
                <span className="celPill"> safety <strong>{nakamotoSafety ?? "—"}</strong></span>
                <span className="celMuted">
                  {" "}· {bondedCount ?? "—"}/{maxValidators ?? "—"} bonded ·{" "}
                  {totalBondedTia !== null ? compactNumber(totalBondedTia, 1) : "—"} TIA total
                </span>
              </p>
              <p className="celSub" style={{ marginTop: 2 }}>
                <span className="celMuted">
                  staking snapshot · <TimeAgo iso={stakingFetchedAt} /> · cached 6h
                </span>
              </p>
            </header>
            <ValidatorBars validators={topValidators} maxPct={top1Pct || 15} />
          </div>
        ) : (
          <div className="gfa-panel">
            <div className="gfa-panel-label">Validator stake concentration</div>
            <div className="gfa-feed-empty">
              Staking snapshot unavailable — Cosmos REST fetch failed. No fallback constants
              shown (intentional, per product-honesty principle).
            </div>
          </div>
        )}

        {/* ③ REFERENCE (static design constants, demoted to bottom) */}
        <TierLabel label="Reference" />
        <div className="celTrustGrid">
          <TrustCard
            title="Consensus safety"
            info={t("info.consensusAssumption")}
            items={[
              { label: "Model", value: "Tendermint / CometBFT (fork-free)" },
              { label: "Assumption", value: "≥ 2/3 voting power honest" },
              { label: "Safety threshold", value: nakamotoSafety !== null ? `${nakamotoSafety} validators` : "snapshot unavailable" },
              { label: "Equivocation", value: "Double-sign ≥ 1/3 stake → auto halt" },
              { label: "Unbonding", value: unbondingDays !== null ? `${unbondingDays} days` : "snapshot unavailable" },
            ]}
          />
          <TrustCard
            title="Data availability"
            info={t("info.daGuarantee")}
            items={[
              { label: "Encoding", value: "2D Reed-Solomon · 16-bit Galois · 50% recovery" },
              { label: "Sampling", value: `${NETWORK.dasSampleCount} random samples → ${NETWORK.dasConfidencePct}% CI` },
              { label: "Trust period", value: `${NETWORK.trustPeriodDays} days (CIP-36)` },
              { label: "Light client", value: `Pure DAS since BEFP removal (${NETWORK.befpRemovedAt})` },
              { label: "Gap", value: "Block reconstruction protocol WIP" },
            ]}
          />
        </div>
      </section>

      {/* NETWORK CONTEXT — moved to the bottom (was at the top in earlier
          revisions). Chain version/height/peers/utilization is reference
          info, not a primary health signal. Putting Liveness/Safety first
          matches EigenDA's structure (no chain-context hero at all) and
          respects the user's stated priority (panel ≠ wiki page). */}
      <section className="celHero celHero--contextOnly">
        <NetworkContextCard
          liveHeight={liveHeight}
          liveHeightAt={liveHeightAt}
          livePeers={livePeers}
          liveSyncLag={liveSyncLag}
          bondedCount={bondedCount}
          maxValidators={maxValidators}
          totalBondedTia={totalBondedTia}
          avgThroughputBps={avgThroughputBps}
          maxThroughputBps={maxThroughputBps}
          utilizationPct={utilizationPct}
          daWindowHours={daThroughput?.window_hours ?? 24}
        />
      </section>

      <DrilldownChips />
    </div>
  );
}

// ============================================================================
// Sub-components
// ============================================================================

function NetworkContextCard({
  liveHeight,
  liveHeightAt,
  livePeers,
  liveSyncLag,
  bondedCount,
  maxValidators,
  totalBondedTia,
  avgThroughputBps,
  maxThroughputBps,
  utilizationPct,
  daWindowHours,
}: {
  liveHeight: number | null;
  liveHeightAt: string | null;
  livePeers: number | null;
  liveSyncLag: number | null;
  bondedCount: number | null;
  maxValidators: number | null;
  totalBondedTia: number | null;
  avgThroughputBps: number | null;
  maxThroughputBps: number;
  utilizationPct: number | null;
  daWindowHours: number;
}) {
  const fmtBps = (bps: number) => {
    const mibs = bps / (1024 * 1024);
    if (mibs >= 1) return `${mibs.toFixed(2)} MiB/s`;
    const kibs = bps / 1024;
    if (kibs >= 1) return `${kibs.toFixed(1)} KiB/s`;
    return `${bps.toFixed(0)} B/s`;
  };
  return (
    <div className="celContextCard">
      <header>
        <p className="eyebrow">NETWORK</p>
        <p className="celMuted">Live RPC + governance snapshot</p>
      </header>
      <dl>
        <div>
          <dt>App version</dt>
          <dd>
            {NETWORK.appVersion}{" "}
            <span className="celMuted">({NETWORK.appCodename})</span>
          </dd>
        </div>
        <div>
          <dt>CometBFT</dt>
          <dd>{NETWORK.cometBftVersion}</dd>
        </div>
        <div>
          <dt>Block height</dt>
          <dd>
            <span className="celMono">
              {liveHeight !== null ? liveHeight.toLocaleString() : "—"}
            </span>{" "}
            <span className="celMuted">
              {liveHeightAt ? <TimeAgo iso={liveHeightAt} /> : ""}
              {liveSyncLag !== null && liveSyncLag > 0 ? ` · lag ${liveSyncLag}` : ""}
            </span>
          </dd>
        </div>
        <div>
          <dt>Block time</dt>
          <dd>
            ~{NETWORK.blockTimeSeconds}s{" "}
            <span className="celMuted">→ {NETWORK.nextBlockTimeSeconds}s ({NETWORK.nextVersion})</span>
          </dd>
        </div>
        <div>
          <dt>Validators</dt>
          <dd>
            {bondedCount !== null && maxValidators !== null
              ? `${bondedCount} / ${maxValidators} bonded`
              : <span className="celMuted">snapshot unavailable</span>}
          </dd>
        </div>
        <div>
          <dt>Total stake</dt>
          <dd>
            {totalBondedTia !== null
              ? `${compactNumber(totalBondedTia, 1)} TIA`
              : <span className="celMuted">snapshot unavailable</span>}
          </dd>
        </div>
        <div>
          <dt>DA utilization ({daWindowHours}h)</dt>
          <dd>
            <strong>{utilizationPct !== null ? `${utilizationPct.toFixed(2)}%` : "—"}</strong>{" "}
            <span className="celMuted">
              {avgThroughputBps !== null
                ? `${fmtBps(avgThroughputBps)} of ${fmtBps(maxThroughputBps)}`
                : ""}
            </span>
          </dd>
        </div>
        <div>
          <dt>LN peers</dt>
          <dd>
            {livePeers !== null ? livePeers : "—"}{" "}
            <span className="celMuted">light-node celestia-A1</span>
          </dd>
        </div>
        {/* "Mainnet halts: 0 since 2023-10-31" row removed. The "0" was a
            static unverified claim (no incident-table source). Halt history
            belongs in the Threat tab once it's wired to a real source. */}
      </dl>
    </div>
  );
}

// ===========================================================================
// EigenDA-style Section header with verdict dot — fed by worst() over the
// section's per-tile states. Mirrors components/EigendaLivenessSafety.tsx.
// ===========================================================================
// Small muted tier divider for the Trust priority grouping
// (availability/verification → decentralization → reference).
function TierLabel({ label }: { label: string }) {
  return (
    <div style={{ marginTop: 18, marginBottom: 2, fontSize: 10.5, fontWeight: 700, letterSpacing: "0.09em", textTransform: "uppercase", color: "rgba(15,23,42,0.38)" }}>
      {label}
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

// ===========================================================================
// EigenDA-style Stat tile with optional sparkline + tooltip block.
// Replaces the old Kpi component (which had no sparkline or breakdown).
// ===========================================================================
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

// ===========================================================================
// Retrieval by blob age — EigenDA per-bucket card layout (rate, bar, p50, p95,
// attempts), replacing the previous separate line charts. Same data, denser.
// ===========================================================================
function RetrievalByAgePanel({ rows }: { rows: SurvivalRow[] }) {
  const t = useTranslations();
  const BUCKETS: { key: string; label: string; since: string }[] = [
    { key: "1d", label: "1 day", since: "blobs ≤ 1 day old" },
    { key: "3d", label: "3 days", since: "blobs ≤ 3 days old" },
    { key: "7d", label: "7 days", since: "blobs ≤ 7 days old" },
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
        <InfoTooltip text={t("info.blobRetrievalByAge")} />
        <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
          14d cliff excluded · older blobs must remain retrievable
        </span>
      </div>
      <div className="gfa-grid" data-cols={String(Math.min(present.length, 3)) as "1" | "2" | "3"}>
        {present.map((b) => {
          const sr = b.row.success_rate ?? 0;
          const state: State =
            b.row.success_rate === null ? "unknown" : sr >= 99 ? "good" : sr >= 95 ? "warn" : "bad";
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
                <RoughBarFill pct={Math.min(100, Math.max(0, sr))} color="var(--green)" height={9} />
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

// PostingLatencyPanel removed in PR-C — was a wrong-category port of
// EigenDA's RelayLatencyPanel (Celestia posting is WRITE, EigenDA relay is
// READ), single-row (one submitter via one RPC) so table format added no
// value, and the p50/p95 already lives in the Pipeline → settled tooltip.

// ===========================================================================
// DAS sampling integrity bar — stacked available/unavailable/errors over 24h.
// Direct counterpart of EigenDA's KZG IntegrityBar (pass/fail/inconclusive).
// ===========================================================================
function DasSamplingBar({ das }: { das: CelestiaOperationalStats["das_sampling"] | null }) {
  const t = useTranslations();
  if (!das || das.samples === 0) {
    return (
      <div className="gfa-panel">
        <div className="gfa-panel-label">DAS sampling integrity · 24h</div>
        <div className="gfa-feed-empty">no data</div>
      </div>
    );
  }
  const total = das.samples;
  const availPct = (das.available / total) * 100;
  const unavailPct = (das.unavailable / total) * 100;
  const errorPct = (das.errors / total) * 100;
  const rows: { key: string; label: string; n: number; pct: number; color: string }[] = [
    { key: "available", label: "available", n: das.available, pct: availPct, color: "var(--green)" },
    { key: "unavailable", label: "unavailable", n: das.unavailable, pct: unavailPct, color: "var(--red)" },
    { key: "errors", label: "errors", n: das.errors, pct: errorPct, color: "rgba(15,23,42,0.35)" },
  ];
  return (
    <div className="gfa-panel">
      <div className="gfa-panel-label">
        DAS sampling integrity · 24h
        <InfoTooltip text={t("info.dasSampling")} />
        <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
          light-client share probes vs commitment
        </span>
      </div>
      <div
        style={{
          display: "flex",
          height: 10,
          borderRadius: 999,
          overflow: "hidden",
          marginBottom: 12,
          background: "rgba(15,23,42,0.05)",
        }}
      >
        {rows.map((r) => (
          <div key={r.key} style={{ width: `${r.pct}%`, background: r.color }} title={`${r.label} ${r.n.toLocaleString()}`} />
        ))}
      </div>
      <div className="gfa-bars">
        {rows.map((r) => (
          <Fragment key={r.key}>
            <span className="lbl" style={{ color: r.color }}>{r.label}</span>
            <div className="gfa-bar-track">
              <RoughBarFill pct={r.pct} color={r.color} height={10} />
            </div>
            <span className="pct">{r.pct.toFixed(2)}%</span>
            <span className="cnt">{compactNumber(r.n, 0)}</span>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

// ===========================================================================
// Drilldown chips — quick links to network explorer / raw facts. Mirrors
// EigenDA's DrilldownChips footer.
// ===========================================================================
function DrilldownChips() {
  return (
    <nav className="gfa-chips" aria-label="Celestia drilldowns">
      <Link className="gfa-chip" href="/da/celestia?tab=threat">Threat model</Link>
    </nav>
  );
}

// ===========================================================================
// Helpers — hourly trend extraction + worst-of-states for verdict dots.
// ===========================================================================
function trendsToPoints(
  trends: CelestiaTrendPoint[],
  key: "blobs" | "blocks" | "avg_confidence" | "namespaces" | "bytes"
): ChartPoint[] {
  return trends
    .map((h) => {
      const raw = h[key];
      const v = typeof raw === "number" ? raw : raw != null ? Number(raw) : NaN;
      return { x: h.hour, y: v };
    })
    .filter((p) => Number.isFinite(p.y));
}

function worst(states: State[]): State {
  if (states.includes("bad")) return "bad";
  if (states.includes("warn")) return "warn";
  if (states.every((s) => s === "unknown")) return "unknown";
  return "good";
}

function ValidatorBars({
  validators,
  maxPct,
}: {
  validators: CelestiaValidator[];
  maxPct: number;
}) {
  const bars = validators.map((v, i) => ({
    label: `#${i + 1} ${v.moniker || "(unnamed)"}`,
    value: v.stakePct,
    valueLabel: `${v.stakePct.toFixed(2)}%`,
  }));
  const xMax = Math.max(maxPct, ...bars.map((b) => b.value));
  return (
    <RoughBars
      bars={bars}
      max={xMax}
      color="var(--cyan)"
      rowHeight={28}
      labelWidth={200}
      valueWidth={56}
    />
  );
}

function TrustCard({
  title,
  items,
  info,
}: {
  title: string;
  items: { label: string; value: string }[];
  info?: string;
}) {
  return (
    <div className="celTrustCard">
      <h4 style={{ display: "inline-flex", alignItems: "center", margin: 0 }}>
        {title}
        {info ? <InfoTooltip text={info} /> : null}
      </h4>
      <dl>
        {items.map((it) => (
          <div key={it.label}>
            <dt>{it.label}</dt>
            <dd>{it.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// ============================================================================
// Helpers
// ============================================================================


const BUCKET_ORDER: Record<string, number> = {
  "5m": 1,
  "15m": 2,
  "1h": 3,
  "6h": 4,
  "1d": 5,
  "3d": 6,
  "7d": 7,
};
function bucketOrder(b: string): number {
  return BUCKET_ORDER[b] ?? 99;
}

// ============================================================================
// Validator status mix card (donut) — EigenDA "Operator status mix" equivalent
// ============================================================================

function ValidatorStatusMixCard({
  mix,
  bondedCount,
  maxValidators,
}: {
  mix: CelestiaValidatorStatusMix | null;
  bondedCount: number | null;
  maxValidators: number | null;
}) {
  const t = useTranslations();
  if (!mix) {
    return (
      <div className="gfa-panel">
        <div className="gfa-panel-label">Validator status mix</div>
        <div className="gfa-feed-empty">
          {bondedCount !== null && bondedCount > 0 && maxValidators !== null
            ? `${bondedCount}/${maxValidators} bonded · live breakdown unavailable (Cosmos REST fetch failed)`
            : "Live snapshot unavailable. Cosmos REST fetch failed."}
        </div>
      </div>
    );
  }
  // Mirror EigenDA's OperatorStatusPanel: shared DonutChart with status palette.
  const segments: DonutSegment[] = [
    { key: "bonded",    label: "bonded · signing",    value: mix.bonded,    color: "var(--green, #16803c)" },
    { key: "jailed",    label: "jailed",              value: mix.jailed,    color: "var(--red, #b42318)" },
    { key: "unbonding", label: "unbonding · leaving", value: mix.unbonding, color: "var(--amber, #b54708)" },
    { key: "unbonded",  label: "unbonded · inactive", value: mix.unbonded,  color: "rgba(15,23,42,0.35)" },
  ].filter((s) => s.value > 0);
  return (
    <div className="gfa-panel">
      <div className="gfa-panel-label">
        Validator status mix
        <InfoTooltip text={t("info.validatorStatusMix")} />
        <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
          {mix.tombstoned > 0 ? `${mix.tombstoned} tombstoned (permanent)` : "Cosmos REST snapshot"}
        </span>
      </div>
      <DonutChart segments={segments} caption="validators" size={140} thickness={24} />
    </div>
  );
}

// ============================================================================
// Validator uptime card — histogram of bonded set + drilldown of degraded ones.
// Differs from EigenDA's worst-10 pattern because Celestia's bonded uptime
// distribution is bimodal: a small group at ≥99.9% + a long tail of barely-
// signing validators that the lax slashing config (0.1% threshold, 60s jail,
// 0% downtime slash) doesn't punish. Showing only worst-10 cherry-picks the
// tail and hides the actual shape — "60 of 94 active set members below 90%
// uptime" is the story, not "here are 10 bad ones."
// ============================================================================

function ValidatorUptimeCard({ snapshot }: { snapshot: CelestiaUptimeSnapshot | null }) {
  const t = useTranslations();
  if (!snapshot) {
    return (
      <div className="gfa-panel">
        <div className="gfa-panel-label">Validator uptime · last signed-blocks-window</div>
        <div className="gfa-feed-empty">Live snapshot unavailable. Cosmos REST fetch failed.</div>
      </div>
    );
  }
  const total = snapshot.bondedTotal;

  // 5-bucket distribution — Cosmos dashboard convention (Mintscan/Keplr style).
  // ≥99% = healthy operation (less than 1-in-100 missed). 50% line separates
  // "operational concern" from "effectively dead." Anchored to the lax chain
  // jail threshold (0.10%) being too lax to use as the natural cut.
  type Bucket = { key: string; label: string; pred: (u: number) => boolean; color: string };
  const BUCKETS: Bucket[] = [
    // Color ramp: green → lime → amber → dark amber → red. Worse buckets get
    // darker/redder shades so visual intensity matches severity.
    { key: "p99",  label: "≥ 99% · healthy",                pred: (u) => u >= 99,           color: "var(--green, #16803c)" },
    // Lime shifted yellow-side (#84cc16) so it's visually distinct from the
    // deeper green at ≥99% — must match the same swatch in
    // components/CelestiaValidatorUptimeTabs.tsx for cross-page consistency.
    { key: "p95",  label: "95 – 99% · slight slippage",     pred: (u) => u >= 95 && u < 99, color: "#84cc16" },
    { key: "p90",  label: "90 – 95% · degraded",            pred: (u) => u >= 90 && u < 95, color: "#d97706" },
    { key: "p50",  label: "50 – 90% · operational concern", pred: (u) => u >= 50 && u < 90, color: "var(--amber, #b54708)" },
    { key: "p0",   label: "< 50% · effectively dead",       pred: (u) => u < 50,            color: "var(--red, #b42318)" },
  ];
  const distribution = BUCKETS.map((b) => ({
    ...b,
    count: snapshot.validators.filter((v) => b.pred(v.uptimePct)).length,
  }));
  const maxCount = Math.max(1, ...distribution.map((d) => d.count));
  // "actively degraded" line: <95% (= union of bottom 3 buckets in option B).
  const degraded = snapshot.validators.filter((v) => v.uptimePct < 95);

  return (
    <div className="gfa-panel">
      <div className="gfa-panel-label">
        Validator uptime · last {snapshot.signedBlocksWindow.toLocaleString()} blocks (~16h)
        <InfoTooltip text={t("info.validatorUptime")} />
        <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
          chain jail-threshold: 0.10% · jail duration: 60s · downtime slash: 0%
        </span>
      </div>

      {/* Distribution histogram — 5 buckets across bonded set */}
      <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 6 }}>
        Distribution across <strong style={{ color: "var(--ink)" }}>{total}</strong> bonded validators
        {degraded.length > 0 ? (
          <> · <strong style={{ color: "var(--red, #b42318)" }}>{degraded.length}</strong> below 95% uptime</>
        ) : null}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(200px, 1.6fr) 1fr auto", gap: 8, alignItems: "center", fontSize: 12 }}>
        {distribution.map((d) => (
          <Fragment key={d.key}>
            <span>{d.label}</span>
            <div>
              <RoughBarFill pct={(d.count / maxCount) * 100} color={d.color} height={12} />
            </div>
            <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: 600, minWidth: 32, textAlign: "right", color: d.count > 0 ? d.color : "var(--muted)" }}>
              {d.count}
            </span>
          </Fragment>
        ))}
      </div>

      {/* Compact 1-line drilldown — top-3 names as samples + link to explorer
          for full list. Replaced the wall-of-12-names list which (a) cherry-
          picked the long tail without adding info beyond the histogram count,
          (b) showed validator names that aren't actionable for the BONDA
          researcher/analyst audience, and (c) read as a "wall of red" that
          misleadingly implied an active outage. */}
      {degraded.length > 0 ? (
        <div style={{ marginTop: 14, fontSize: 12, color: "var(--muted)", display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 6 }}>
          <strong style={{ color: "var(--ink)" }}>Most degraded:</strong>
          {degraded.slice(0, 3).map((v, idx) => (
            <Fragment key={v.consAddrBech32}>
              <span title={v.consAddrBech32}>
                {v.moniker ?? v.consAddrBech32.slice(0, 16) + "…"}{" "}
                <span style={{ color: "var(--red, #b42318)", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                  {v.uptimePct.toFixed(2)}%
                </span>
              </span>
              {idx < Math.min(2, degraded.length - 1) ? <span style={{ color: "rgba(15,23,42,0.3)" }}>·</span> : null}
            </Fragment>
          ))}
          {degraded.length > 3 ? (
            <span>· +{degraded.length - 3} more below 95%</span>
          ) : null}
        </div>
      ) : (
        <div style={{ marginTop: 14, fontSize: 12, color: "var(--green, #16803c)" }}>
          ✓ All {total} bonded validators ≥ 95% uptime — no actively-degraded members.
        </div>
      )}
    </div>
  );
}
