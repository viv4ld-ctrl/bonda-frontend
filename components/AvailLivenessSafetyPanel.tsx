import { Fragment } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { type ObservatorySourceSummary } from "@/lib/api";
import { compactNumber, relativeTime } from "@/lib/format";
import { AvailKpiTiles } from "@/components/AvailKpiTiles";
import { RoughBarFill } from "@/components/observatory/RoughBarFill";
import { SectionVerdict } from "@/components/observatory/SectionVerdict";
import { InfoTooltip } from "@/components/InfoTooltip";
import { SurvivalCurveCard } from "@/components/observatory/SurvivalCurveCard";
import {
  AvailChainEventsTimeline,
  AvailValidatorParticipationCard,
} from "@/components/AvailValidatorParticipationCard";
// Dropped from this panel (history — keep for future archaeologists):
//   - BlockProduction / BlockTime / Block size / Settlement → consolidated
//     into AvailKpiTiles (Posted / Retrieve / DAS / Settlement)
//   - WideActivityCard / UpgradeHistoryCard → moved to /network/avail
//     (chain-wide traffic + runtime versions are reference info, not L&S)
//   - SelfProbeCadenceCard → BONDA prober self-health, not chain health
//   - AvailValidatorCard ("Validator stake concentration") → REMOVED. The
//     Subscan staking endpoint is not returning bonded_total in production,
//     so the card permanently rendered "No validator snapshot available."
//     The Top-10 most-active section inside AvailValidatorParticipationCard
//     covers the same decentralization story from a working data source
//     (substrate RPC authored-blocks distribution).
//   - AvailNetworkCard (bottom NETWORK strip) → REMOVED. Block height +
//     finalized were already in StatusStrip; active validator count lives
//     in ParticipationCard header; total bonded had no working source.
//     Chain identity / spec version belong on /network/avail.
//   - AvailStatusStrip (LC SYNC / BLOCK TIME / VALIDATORS top tiles) →
//     REMOVED. LC SYNC is BONDA's light-client sync lag (self-health, not
//     chain-health — same concern that dropped Heartbeat/Freshness in
//     PR #30). BLOCK TIME is near-constant 20.0s (matches spec); VALIDATORS
//     count is shown in ParticipationCard header. The Liveness/Safety
//     section verdict dots cover what little aggregate signal remained.
//   - AvailLightClientSyncCard ("Network head tracking 24h") → REMOVED.
//     Same self-health concern as StatusStrip's LC SYNC tile: the chart
//     tracks BONDA's LC ↔ network sync_lag, which is infrastructure
//     monitoring, not Avail chain health. Chain-level finality lag is
//     now surfaced via the new Finality KPI tile (head ↔ finalized via
//     GRANDPA, which IS chain-health).
import type { AvailExtras } from "@/app/da/[da]/page";

type Props = {
  summary: ObservatorySourceSummary | null;
  extras?: AvailExtras | null;
};

// Translator passed down from the (single) async parent. The sub-cards used to
// each be `async function … await getTranslations()`, but a nested async Server
// Component emits its own Suspense boundary in the RSC stream; Avail was the
// only DA panel with such sub-functions, and those dehydrated boundaries were
// the root of task#4 — hydrating them threw "reading children of null"
// (updateDehydratedSuspenseComponent) and crashed the production build on the
// Trust/Safety view. Sub-cards are now SYNC and take `t`, matching the
// Celestia/EigenDA panels (single async top-level, sync children).
type Translator = (key: string, values?: Record<string, string | number>) => string;

// AvailData type + client-side fetching removed. All data now comes via the
// `extras` prop (server-loaded in app/da/[da]/page.tsx:loadAvailExtras).
// This matches the EigenDA / Celestia pattern: panel = server component,
// recharts-using sub-cards keep their own "use client" directive.

export async function AvailLivenessSafetyPanel({ summary, extras = null }: Props) {
  const t = await getTranslations();
  // All data lives on `extras`. Server-loaded via app/da/[da]/page.tsx:
  //   extras.liveness.* (block production, block time, LC health, settlement, ...)
  //   extras.validators, extras.metadata, extras.wideActivity, extras.upgrades
  //   extras.retrievalSurvival, extras.retrievalFailures, extras.dasConfidence
  // Empty / null → cards render their own "no data" empty state.
  const retrievalSurvival = extras?.retrievalSurvival ?? [];
  const retrievalFailures = extras?.retrievalFailures ?? null;
  const dasConfidence = extras?.dasConfidence ?? null;

  // Section verdict dots — fed by worst() over per-card states. Mirrors the
  // EigendaLivenessSafety / CelestiaLivenessSafetyPanel SectionHead pattern.
  // LC sync_lag dropped from this signal (was self-health, see file-top
  // comment). Now uses chain-level finality lag + block time.
  const livenessVerdict = (() => {
    const head = extras?.networkStats?.latest_block ?? null;
    const finalized = extras?.networkStats?.finalized_block ?? null;
    const finalityLag = head != null && finalized != null ? head - finalized : null;
    if (finalityLag != null && finalityLag > 30) return "bad";
    const blockTime = extras?.liveness?.block_time?.avg_seconds ?? null;
    if (blockTime != null && blockTime >= 30) return "bad";
    if ((blockTime != null && blockTime >= 24) || (finalityLag != null && finalityLag > 5)) return "warn";
    if (finalityLag == null && blockTime == null) return "unknown";
    return "good";
  })();
  const safetyVerdict = (() => {
    const failures = retrievalFailures?.total ?? 0;
    const dasAvg = dasConfidence?.avg_24h ?? null;
    if (failures > 50) return "bad";
    if (dasAvg != null && dasAvg < 95) return "bad";
    if (failures > 5 || (dasAvg != null && dasAvg < 99)) return "warn";
    if (dasAvg == null) return "unknown";
    return "good";
  })();

  return (
    <div className="stack">
      {!summary ? (
        <div className="availSummaryWarn">
          {t("summaryUnavailable.availPanel")}
        </div>
      ) : null}

      {/* StatusStrip (LC SYNC / BLOCK TIME / VALIDATORS) removed — see
          file-top comment block. Self-health + static signals. */}

      {/* ============ Section: Liveness — chain progress + pipeline health ============ */}
      {/* Use `gfa-section` class for the white card background that wraps
          the section content (matches EigenDA + Celestia visual treatment).
          Previously was `gfa` only — no white wrapper, content floated on
          page gray background. */}
      <section className="gfa-section" data-source="avail">
        <SectionHead
          title="Liveness"
          state={livenessVerdict}
          refreshedAt={summary?.refreshed_at ?? null}
        />

        <SectionVerdict state={livenessVerdict} />

        {/* KPI tile row — EigenDA / Celestia visual vocabulary. */}
        <AvailKpiTiles
          summary={summary}
          liveness={extras?.liveness ?? null}
          dasConfidence={extras?.dasConfidence ?? null}
          networkStats={extras?.networkStats ?? null}
          trends={extras?.trends ?? []}
        />

        {/* Retrieval by blob age — MOVED from Safety to Liveness to match
            EigenDA + Celestia placement. "Can we still retrieve old blobs"
            is fundamentally a liveness signal, not a safety one. */}
        {/* Full survival rows (incl. 14d) so the curve shows the real
            max-retained horizon instead of hiding the long-tail bucket. */}
        <SurvivalCurveCard da="avail" rows={retrievalSurvival ?? []} />

        {/* AvailLightClientSyncCard removed — see file-top comment. */}
      </section>

      {/* ============ Section: Safety ============ */}
      <section className="gfa-section" data-source="avail">
        <SectionHead
          title="Safety"
          state={safetyVerdict}
          refreshedAt={summary?.refreshed_at ?? null}
        />
        {/* Trust priority order (UI redesign 2026-06-05):
            ① verification → ② decentralization → ③ participation → ④ reference. */}

        {/* ① VERIFICATION & RETRIEVABILITY */}
        <SectionVerdict state={safetyVerdict} />
        <TierLabel label="Verification & retrievability" />
        {/* DAS sampling integrity stacked bar (light-client share probes vs commitment). */}
        <AvailDasSamplingBar dasConfidence={dasConfidence} t={t} />

        {/* ② DECENTRALIZATION */}
        <TierLabel label="Decentralization" />
        {/* Stake-weighted decentralization (Nakamoto + HHI) — real, cross-checked
            Subscan bonded_total (verified live 2026-06-05). The bonded-stake /
            slashing surface, orthogonal to block-authoring concentration. */}
        <AvailStakeConcentrationCard data={computeAvailStakeConcentration(extras?.validators?.list)} />

        {/* ③ PARTICIPATION & LIVENESS */}
        <TierLabel label="Participation & liveness" />
        {/* Validator participation — substrate RPC sourced (PR-1 backend).
            Authoring concentration (Top-10 most-active) lives inside this card. */}
        <AvailValidatorParticipationCard
          participation={extras?.validatorParticipation ?? null}
          chainEvents={extras?.chainEvents ?? null}
        />
        {/* Recent chain events feed — staking.Slashed / imOnline.SomeOffline /
            staking.Chilled. Replaces the always-zero 'Fraud events' card. */}
        <AvailChainEventsTimeline chainEvents={extras?.chainEvents ?? null} />

        {/* ④ REFERENCE (static design constants, demoted to bottom) */}
        <TierLabel label="Reference" />
        {/* Trust assumption cards — staking ratio (= total_stake_planck /
            total_issuance_planck) etc. Design constants, not live measurements. */}
        <AvailTrustCards
          unbondingDays={28}
          dasSampleCount={extras?.liveness ? 8 : null}
          totalIssuancePlanck={extras?.networkStats?.total_issuance_planck ?? null}
          totalStakePlanck={extras?.eraInfo?.eras?.[0]?.total_stake_planck ?? null}
          t={t}
        />
      </section>

      {/* AvailNetworkCard removed — 4 of 6 fields permanently empty in prod
          (avgBlockTime / bondedCount / bondedTotal / nodeVersion). The
          useful ones (Block height + Finalized) already live in the
          StatusStrip ("head 2,978,712" sub on LC sync). Chain identity
          and runtime version belong on /network/avail, not here. */}

      <DrilldownChips />
    </div>
  );
}

// ===========================================================================
// SectionHead — EigenDA / Celestia-style verdict-dot header. State is the
// worst() of per-card signals in that section.
// ===========================================================================
// Small muted tier divider for the Trust priority grouping
// (verification → decentralization → participation → reference).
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
  state: "good" | "warn" | "bad" | "unknown";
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
// DrilldownChips — quick links to network explorer / threat tab. Mirrors
// the EigenDA + Celestia footer chip strip.
// ===========================================================================
function DrilldownChips() {
  return (
    <nav className="gfa-chips" aria-label="Avail drilldowns">
      <Link className="gfa-chip" href="/da/avail?tab=threat">Threat model</Link>
    </nav>
  );
}

// =============================================================================
// PR-4 Safety section components — RetrievalByAge, DAS stacked bar, Trust cards.
// Cross-DA visual parity with Celestia (RetrievalByAgePanel, DasSamplingBar,
// TrustCard). Avail-specific adaptations noted inline.
// =============================================================================

type RetrievalRow = NonNullable<AvailExtras["retrievalSurvival"]>[number];
type RetrievalFailures = AvailExtras["retrievalFailures"];

// ── Stake-weighted decentralization (Nakamoto + HHI) ───────────────────────
// Computed server-side from Subscan `bonded_total` (planck, self + nominated)
// over the ACTIVE validator set. Verified live 2026-06-05: bonded_total present
// for all active validators, Σ == era total_stake_planck to the planck. planck
// is 1e18 → all stake math stays in BigInt to avoid Number precision loss.
type AvailValidator = NonNullable<AvailExtras["validators"]>["list"][number];

type AvailStakeConcentration = {
  validatorCount: number;
  totalStakeAvail: number;
  nakamotoSafety: number;    // min N whose combined stake > 1/3 (can halt)
  nakamotoLiveness: number;  // min N whose combined stake > 2/3 (can finalize)
  hhi: number;               // 0–10000
  top: { name: string; pct: number }[];
  topShare: number;
  top10Share: number;
};

/** Smallest N such that the top-N stake exceeds num/den of total. */
function availNakamoto(sortedDesc: bigint[], total: bigint, num: number, den: number): number {
  let acc = 0n;
  const threshold = total * BigInt(num);
  for (let i = 0; i < sortedDesc.length; i++) {
    acc += sortedDesc[i];
    if (acc * BigInt(den) > threshold) return i + 1;
  }
  return sortedDesc.length;
}

function availShortAddr(a: string | undefined | null): string {
  if (!a) return "unknown";
  return a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a;
}

function computeAvailStakeConcentration(
  list: AvailValidator[] | null | undefined,
): AvailStakeConcentration | null {
  if (!list || list.length === 0) return null;
  const rows = list
    .map((v) => {
      let stake: bigint;
      try { stake = BigInt(v.bonded_total || "0"); } catch { stake = 0n; }
      return {
        stake,
        name: v.stash_account_display?.display?.trim() || availShortAddr(v.stash_account_display?.address),
      };
    })
    .filter((r) => r.stake > 0n)
    .sort((a, b) => (a.stake < b.stake ? 1 : a.stake > b.stake ? -1 : 0));
  if (rows.length === 0) return null;
  const total = rows.reduce((s, r) => s + r.stake, 0n);
  if (total === 0n) return null;
  const sorted = rows.map((r) => r.stake);
  const pctOf = (s: bigint) => (Number((s * 1_000_000n) / total) / 1e6) * 100;
  let hhi = 0;
  for (const r of rows) { const p = pctOf(r.stake); hhi += p * p; }
  const top = rows.slice(0, 10).map((r) => ({ name: r.name, pct: pctOf(r.stake) }));
  return {
    validatorCount: rows.length,
    totalStakeAvail: Number(total / 10n ** 14n) / 1e4, // planck → AVAIL, overflow-safe
    nakamotoSafety: availNakamoto(sorted, total, 1, 3),
    nakamotoLiveness: availNakamoto(sorted, total, 2, 3),
    hhi,
    top,
    topShare: top[0]?.pct ?? 0,
    top10Share: top.reduce((s, t) => s + t.pct, 0),
  };
}

function AvailStakeConcentrationCard({ data }: { data: AvailStakeConcentration | null }) {
  if (!data) {
    return (
      <div className="gfa-panel">
        <div className="gfa-panel-label">Validator stake concentration</div>
        <div className="gfa-feed-empty">no data</div>
      </div>
    );
  }
  const { nakamotoSafety, nakamotoLiveness, hhi, validatorCount, totalStakeAvail, top, topShare, top10Share } = data;
  const hhiState: "good" | "warn" | "bad" = hhi >= 2500 ? "bad" : hhi >= 1500 ? "warn" : "good";
  const fmtAvail = (n: number) =>
    n >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : Math.round(n).toLocaleString();
  return (
    <div className="gfa-panel">
      <div className="gfa-panel-label">
        Validator stake concentration
        <InfoTooltip text="Stake-weighted decentralization over the active validator set (Subscan bonded_total = self + nominated). Distinct from block-authoring above: this is who controls the bonded stake that secures finality and is at risk of slashing. Nakamoto = the smallest number of validators whose combined stake crosses the threshold." />
        <span style={{ marginLeft: "auto", color: "rgba(15,23,42,0.5)", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
          {validatorCount} active · {fmtAvail(totalStakeAvail)} AVAIL bonded
        </span>
      </div>
      <div className="gfa-grid" data-cols="3" style={{ marginTop: 8 }}>
        <div className="gfa-stat">
          <span className="gfa-stat-label">Nakamoto · safety</span>
          <span className="gfa-stat-value">{nakamotoSafety}</span>
          <span className="gfa-stat-sub">min validators to halt (&gt;⅓ stake)</span>
        </div>
        <div className="gfa-stat">
          <span className="gfa-stat-label">Nakamoto · liveness</span>
          <span className="gfa-stat-value">{nakamotoLiveness}</span>
          <span className="gfa-stat-sub">min to block finality (&gt;⅔ stake)</span>
        </div>
        <div className="gfa-stat" data-state={hhiState}>
          <span className="gfa-stat-label">HHI</span>
          <span className="gfa-stat-value">{Math.round(hhi).toLocaleString()}</span>
          <span className="gfa-stat-sub">top-1 {topShare.toFixed(2)}% · top-10 {top10Share.toFixed(1)}%</span>
        </div>
      </div>
      <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 4 }}>
        {top.slice(0, 8).map((v, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
            <span style={{ width: 16, color: "var(--subtle)", textAlign: "right" }}>{i + 1}</span>
            <span style={{ flex: "0 0 170px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.name}</span>
            <div style={{ flex: 1 }}>
              <RoughBarFill pct={Math.min(100, (v.pct / Math.max(topShare, 0.0001)) * 100)} color="var(--da-avail)" height={12} seed={3 + i} />
            </div>
            <span className="mono" style={{ width: 52, textAlign: "right" }}>{v.pct.toFixed(2)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AvailRetrievalByAge({
  rows,
  failures,
  t,
}: {
  rows: RetrievalRow[];
  failures: RetrievalFailures;
  t: Translator;
}) {
  // Avail retention horizon is currently 14 days. EigenDA uses 5 buckets
  // (15m/1h/1d/7d/17d), Celestia uses 3 (1d/3d/7d). Avail's BE returns
  // whatever buckets are populated — match labels to source bucket strings,
  // skip the 14d cliff bucket from the rate axis.
  const BUCKET_LABEL: Record<string, { label: string; since: string; order: number }> = {
    "15m":  { label: "15 min", since: "blobs ≤ 15 min old",  order: 1 },
    "1h":   { label: "1 hour",  since: "blobs ≤ 1 hour old",  order: 2 },
    "1d":   { label: "1 day",   since: "blobs ≤ 1 day old",   order: 3 },
    "7d":   { label: "7 days",  since: "blobs ≤ 7 days old",  order: 4 },
    "17d":  { label: "17 days", since: "blobs ≤ 17 days old", order: 5 },
  };
  const present = rows
    .filter((r) => BUCKET_LABEL[r.bucket])
    .map((r) => ({ ...r, ...BUCKET_LABEL[r.bucket] }))
    .sort((a, b) => a.order - b.order);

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
        <span style={{
          marginLeft: "auto", color: "rgba(15,23,42,0.5)",
          textTransform: "none", letterSpacing: 0, fontWeight: 400,
        }}>
          14d cliff excluded · older blobs must remain retrievable
          {failures && failures.total > 0 ? ` · ${failures.total} failures 24h` : null}
        </span>
      </div>
      <div className="gfa-grid" data-cols={String(Math.min(present.length, 5)) as "1" | "2" | "3" | "4"}>
        {present.map((b) => {
          const sr = b.success_rate ?? 0;
          const state: "good" | "warn" | "bad" | "unknown" =
            b.success_rate === null ? "unknown"
            : sr >= 99 ? "good"
            : sr >= 95 ? "warn"
            : "bad";
          return (
            <div key={b.bucket} className="gfa-age" data-state={state}>
              <div className="gfa-age-head">
                <span className="age">{b.label}</span>
                <span className="since">{b.since}</span>
              </div>
              <span className="gfa-age-pct">
                {b.success_rate !== null ? `${b.success_rate.toFixed(2)}%` : "—"}
              </span>
              <div className="gfa-age-bar">
                <div style={{ width: `${Math.min(100, Math.max(0, sr))}%` }} />
              </div>
              <div className="gfa-age-row">
                <span className="k">p50</span>
                <span>{b.p50_latency_ms ? `${b.p50_latency_ms} ms` : "—"}</span>
              </div>
              <div className="gfa-age-row">
                <span className="k">p95</span>
                <span>{b.p95_latency_ms ? `${b.p95_latency_ms} ms` : "—"}</span>
              </div>
              <div className="gfa-age-meta">
                {compactNumber(b.attempts, 0)} attempts
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// DAS sampling integrity — stacked horizontal bar (available / unavailable /
// errors). Direct counterpart of Celestia DasSamplingBar / EigenDA KZG
// IntegrityBar. Replaces the per-percent-bin Histogram + separate DAS
// failures cards. Detailed confidence distribution moves to /network/avail.
function AvailDasSamplingBar({ dasConfidence, t }: { dasConfidence: AvailExtras["dasConfidence"]; t: Translator }) {
  if (!dasConfidence) {
    return (
      <div className="gfa-panel">
        <div className="gfa-panel-label">DAS sampling integrity · 24h</div>
        <div className="gfa-feed-empty">no data</div>
      </div>
    );
  }
  const total = dasConfidence.bins.reduce((s, b) => s + b.count, 0);
  // Avail DAS sample model: each sample has confidence% + available bool.
  // Split failed_blocks into hard-unavailable (no error_type) vs RPC-error.
  const failedTotal = dasConfidence.failed_blocks.length;
  const errors = dasConfidence.failed_blocks.filter((b) => b.error_type).length;
  const unavailable = failedTotal - errors;
  const available = Math.max(0, total - failedTotal);

  if (total === 0) {
    return (
      <div className="gfa-panel">
        <div className="gfa-panel-label">DAS sampling integrity · 24h</div>
        <div className="gfa-feed-empty">No DAS samples in 24h window.</div>
      </div>
    );
  }

  const rows: { key: string; label: string; n: number; pct: number; color: string }[] = [
    { key: "available",   label: "available",   n: available,   pct: (available / total) * 100,   color: "var(--green)" },
    { key: "unavailable", label: "unavailable", n: unavailable, pct: (unavailable / total) * 100, color: "var(--red)" },
    { key: "errors",      label: "errors",      n: errors,      pct: (errors / total) * 100,      color: "rgba(15,23,42,0.35)" },
  ];

  return (
    <div className="gfa-panel">
      <div className="gfa-panel-label">
        DAS sampling integrity · 24h
        <InfoTooltip text={t("info.dasSampling")} />
        <span style={{
          marginLeft: "auto", color: "rgba(15,23,42,0.5)",
          textTransform: "none", letterSpacing: 0, fontWeight: 400,
        }}>
          light-client share probes vs commitment · avg {dasConfidence.avg_24h.toFixed(2)}% confidence
        </span>
      </div>
      <div style={{
        display: "flex", height: 10, borderRadius: 999, overflow: "hidden",
        marginBottom: 12, background: "rgba(15,23,42,0.05)",
      }}>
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

// Trust assumption cards — Avail equivalent of Celestia's consensus / DA
// trust assumption summary. Reference text describing protocol guarantees +
// live economic-security numbers (staking ratio).
function AvailTrustCards({
  unbondingDays,
  dasSampleCount,
  totalIssuancePlanck,
  totalStakePlanck,
  t,
}: {
  unbondingDays: number;
  dasSampleCount: number | null;
  totalIssuancePlanck: string | null;
  totalStakePlanck: string | null;
  t: Translator;
}) {
  // Staking ratio = total bonded / total issuance. The "how expensive
  // is an attack" signal — orthogonal to stake distribution (Nakamoto).
  // Show only when BOTH numerators are present so we never display a
  // misleading partial number.
  const stakingLine = formatStakingRatio(totalStakePlanck, totalIssuancePlanck);

  const consensus = [
    { label: "Model",            value: "NPoS + BABE block authoring + GRANDPA finality" },
    { label: "Assumption",       value: "≥ 2/3 stake honest (GRANDPA BFT)" },
    ...(stakingLine ? [{ label: "Staking ratio", value: stakingLine }] : []),
    { label: "Block production", value: "BABE — VRF-based slot leader election" },
    { label: "Finality",         value: "GRANDPA — partial-sync BFT, ~3 blocks lag" },
    { label: "Unbonding",        value: `${unbondingDays} days` },
  ];
  const da = [
    { label: "Encoding",     value: "Erasure-coded matrix + KZG commitments" },
    { label: "Sampling",     value: dasSampleCount ? `~${dasSampleCount} random cells/block → high confidence` : "Random light-client DAS sampling" },
    { label: "Retention",    value: "14-day light-client retrievability cliff" },
    { label: "Light client", value: "Pure DAS with KZG cell proofs" },
    { label: "Gap",          value: "Fraud-proof system not deployed" },
  ];
  return (
    <div className="celTrustGrid">
      <TrustCard
        title="Consensus safety"
        items={consensus}
        info={t("info.consensusAssumption")}
      />
      <TrustCard
        title="Data availability"
        items={da}
        info={t("info.daGuarantee")}
      />
    </div>
  );
}

/** Format `total_stake / total_issuance` (both planck strings) as
 *  "54.3% (5.95B / 10.96B AVAIL)". Returns null if either value is
 *  missing or unparseable — caller skips the row entirely in that case
 *  so we never display a misleading "—% (NaN / NaN AVAIL)" string. */
function formatStakingRatio(stakePlanck: string | null, issuancePlanck: string | null): string | null {
  if (!stakePlanck || !issuancePlanck) return null;
  try {
    const stake = BigInt(stakePlanck);
    const issuance = BigInt(issuancePlanck);
    if (issuance === 0n) return null;
    // % with 1 decimal — multiply by 1000 in BigInt then /10 for percent
    const pctTimes10 = Number((stake * 1000n) / issuance);
    const pct = pctTimes10 / 10;
    const stakeWhole = Number(stake / 10n ** 18n);
    const issuanceWhole = Number(issuance / 10n ** 18n);
    const fmt = (n: number) =>
      n >= 1_000_000_000 ? `${(n / 1_000_000_000).toFixed(2)}B`
      : n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
      : n >= 1_000 ? `${(n / 1_000).toFixed(1)}K`
      : n.toString();
    return `${pct.toFixed(1)}% (${fmt(stakeWhole)} / ${fmt(issuanceWhole)} AVAIL)`;
  } catch {
    return null;
  }
}

function TrustCard({ title, items, info }: { title: string; items: { label: string; value: string }[]; info?: string }) {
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

