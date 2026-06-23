import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/AutoRefresh";
import { DAPageTabs } from "@/components/DAPageTabs";
import type { EigendaExtras } from "@/components/EigendaLivenessSafety";
import {
  getAvailability,
  getAvailChainEvents,
  getAvailEraInfo,
  getAvailLiveness,
  getAvailNetworkStats,
  getAvailBlobTotals,
  getAvailValidatorParticipation,
  getCelestiaDaThroughput,
  getDaTrends,
  getFact,
  getCelestiaOperationalStats,
  getCelestiaTrends,
  getEigendaNakamoto,
  getEigendaOverview,
  getEigendaRelayLatency,
  getEigendaOperatorDecode,
  getEigendaCostSummary,
  getEigendaSigningRetrieval,
  getEigendaSigningTimeseries,
  getEigendaTopOperators,
  getEigendaTrends,
  getBackendUrl,
  getIntegrity,
  getDaOverview,
  getObservatorySummary,
  getSpecTopicsResponse,
  getThreatsResponse,
  type AvailChainEventsResponse,
  type AvailEraSnapshot,
  type AvailLiveness,
  type AvailNetworkStats,
  type AvailBlobTotals,
  type AvailValidatorParticipation,
  type CelestiaDaThroughput,
  type HourPoint,
  type CelestiaOperationalStats,
  type CelestiaTrendPoint,
  type FactPage,
  type ObservatorySourceSummary,
  type SourceName,
  type SurvivalRow,
  type ThreatsResponse,
  type EthereumClientDiversity,
  type DaOverview,
} from "@/lib/api";
import {
  getCelestiaConsensusParams,
  getCelestiaStakingSnapshot,
  getCelestiaValidatorStatusMix,
  getCelestiaValidatorUptime,
  type CelestiaConsensusParams,
  type CelestiaStakingSnapshot,
  type CelestiaUptimeSnapshot,
  type CelestiaValidatorStatusMix,
} from "@/lib/celestia-staking";
import {
  getAvailValidators,
  getAvailMetadata,
  getAvailUpgradeHistory,
  getAvailWideActivity,
  type ValidatorsResponse as AvailValidatorsResponse,
  type SubscanMetadata as AvailSubscanMetadata,
  type UpgradeHistory as AvailUpgradeHistoryT,
  type AvailWideActivity,
} from "@/lib/avail-subscan";
import {
  getAvailChainName,
  getAvailNodeVersion,
  getAvailLatestHeader,
  getAvailFinalizedHeader,
} from "@/lib/avail-rpc";
import type { EthSecurityInitial } from "@/app/eth-da-security/_panels/EthDaSecurityPanels";

export type AvailRetrievalSurvivalRow = {
  bucket: string;
  success_rate: number;
  p50_latency_ms: number;
  p95_latency_ms: number;
  attempts: number;
};

export type AvailRetrievalFailures = {
  total: number;
  errors: { label: string; value: number; color: string }[];
  recent: { ts: string; bucket: string; error_type: string }[];
};

export type AvailDasConfidence = {
  bins: { range: string; count: number; color: string }[];
  avg_24h: number;
  failed_blocks: { height: number; ts: string; status: string; error_type: string | null }[];
};

export type AvailExtras = {
  validators: AvailValidatorsResponse | null;
  metadata: AvailSubscanMetadata | null;
  chainName: string | null;
  nodeVersion: string | null;
  latestBlock: number | null;
  finalizedBlock: number | null;
  upgrades: AvailUpgradeHistoryT | null;
  wideActivity: AvailWideActivity | null;
  liveness: AvailLiveness | null;
  // Migrated out of the panel's useEffect (was client-side fetched). These
  // come from /api/availability + /api/explorer block-availability + retrieval-survival
  // facts. Computed server-side so the panel can become a pure presentation
  // component without "use client".
  retrievalSurvival: AvailRetrievalSurvivalRow[];
  retrievalFailures: AvailRetrievalFailures | null;
  dasConfidence: AvailDasConfidence | null;
  // PR-3 (2026-05-24): substrate-RPC sourced participation + chain events.
  // BE: bonda-backend/app/api/da.py:/api/da/avail/*. Populated when
  // AVAIL_PARTICIPATION_ENABLED=1 is set in deployment env. Null/empty
  // when service is off or first cron tick hasn't fired — consumers must
  // render a "syncing" empty state, not crash.
  validatorParticipation: AvailValidatorParticipation | null;
  chainEvents: AvailChainEventsResponse | null;
  eraInfo: { eras: AvailEraSnapshot[] } | null;
  networkStats: AvailNetworkStats | null;
  // PR-4 (2026-05-24): hourly trends for KPI tile sparklines. Same shape as
  // Celestia's celestiaTrends path. Used by AvailKpiTiles.
  trends: HourPoint[];
  // Accurate 24h blob/byte totals from block_blobs (trends/overview source them
  // from the empty appid table and report 0). Used by the Activity evidence KPI.
  blobTotals: AvailBlobTotals | null;
};

export const revalidate = 15;
export const dynamic = "force-dynamic";

const VALID_DAS = new Set(["eigenda", "ethereum", "celestia", "avail"]);

export default async function DAPage({
  params,
  searchParams,
}: {
  params: { da: string };
  searchParams: { tab?: string | string[] };
}) {
  const da = params.da;
  if (!VALID_DAS.has(da)) notFound();

  // Read the active-tab param on the SERVER and pass it to the shell as a
  // plain prop. The shell no longer calls useSearchParams() — that forced the
  // page into React's dehydrated-suspense path and crashed the production
  // build on tab content (task#4). See DaDetailShell header.
  const rawTab = Array.isArray(searchParams.tab)
    ? searchParams.tab[0]
    : searchParams.tab;

  const isCelestia = da === "celestia";
  const isEigenda = da === "eigenda";
  const isAvail = da === "avail";
  const isEthereum = da === "ethereum";

  // Settle every fetch independently. Handoff Q11: a single backend hiccup
  // must not black-hole the whole page — per-card empty states are correct,
  // a full-page "Backend unavailable" curtain is not. The legacy `try { ... }
  // catch (e) { <ErrorState/> }` did the latter.
  const settle = async <T,>(p: Promise<T>): Promise<T | null> => {
    try {
      return await p;
    } catch {
      return null;
    }
  };

  const [
    summaryResp,
    specTopics,
    threats,
    availabilityResp,
    latestLightNodeResp,
    stakingSnapshotResp,
    consensusParamsResp,
    daThroughputResp,
    opStatsResp,
    validatorStatusMixResp,
    validatorUptimeResp,
    celestiaTrendsResp,
    eigendaExtras,
    availExtras,
    ethereumSecurity,
    ethereumClientDiversity,
    ethereumOverview,
  ] = await Promise.all([
    settle(getObservatorySummary()),
    settle(getSpecTopicsResponse(da)),
    settle(getThreatsResponse(da)),
    isCelestia
      ? settle(getAvailability("celestia"))
      : isAvail
        ? settle(getAvailability("avail"))
        : Promise.resolve(null),
    isCelestia
      ? settle(getFact("celestia", "light-node", { limit: 1 }))
      : Promise.resolve(null),
    isCelestia ? settle(getCelestiaStakingSnapshot(10)) : Promise.resolve(null),
    isCelestia ? settle(getCelestiaConsensusParams()) : Promise.resolve(null),
    isCelestia ? settle(getCelestiaDaThroughput(24)) : Promise.resolve(null),
    isCelestia ? settle(getCelestiaOperationalStats(24)) : Promise.resolve(null),
    isCelestia ? settle(getCelestiaValidatorStatusMix()) : Promise.resolve(null),
    isCelestia ? settle(getCelestiaValidatorUptime()) : Promise.resolve(null),
    isCelestia ? settle(getCelestiaTrends()) : Promise.resolve(null),
    isEigenda ? loadEigendaExtras() : Promise.resolve(null),
    isAvail ? loadAvailExtras() : Promise.resolve(null),
    isEthereum ? loadEthereumSecurity() : Promise.resolve(null),
    isEthereum ? loadEthereumClientDiversity() : Promise.resolve(null),
    isEthereum ? settle(getDaOverview("ethereum")) : Promise.resolve(null),
  ]);

  const summary: ObservatorySourceSummary | null =
    summaryResp?.sources.find((s) => s.source === (da as SourceName)) ?? null;
  const topics = specTopics?.topics ?? [];
  // ThreatsResponse is a required prop on DAPageTabs; default to an empty
  // catalog so the Threat tab renders its own "not wired" empty state
  // instead of crashing.
  const threatsSafe: ThreatsResponse = threats ?? { da, threats: [] };
  const survival: SurvivalRow[] | null = availabilityResp?.survival ?? null;
  const latestLightNode: FactPage | null = latestLightNodeResp ?? null;
  const stakingSnapshot: CelestiaStakingSnapshot | null = stakingSnapshotResp ?? null;
  const consensusParams: CelestiaConsensusParams | null = consensusParamsResp ?? null;
  const daThroughput: CelestiaDaThroughput | null = daThroughputResp ?? null;
  const opStats: CelestiaOperationalStats | null = opStatsResp ?? null;
  const validatorStatusMix: CelestiaValidatorStatusMix | null = validatorStatusMixResp ?? null;
  const validatorUptime: CelestiaUptimeSnapshot | null = validatorUptimeResp ?? null;
  const celestiaTrends: CelestiaTrendPoint[] = celestiaTrendsResp?.hourly ?? [];

  return (
    <>
      <AutoRefresh intervalMs={15000} />
      {/*
       * The <Suspense> wrapper that used to live here was ONLY required
       * because <DaDetailShell> called useSearchParams() (a CSR bailout that
       * needs a Suspense boundary). That same boundary put the tree on React's
       * dehydrated-suspense path, which crashed the production build on Avail's
       * Trust/Safety content (task#4). The shell now takes the tab as a plain
       * prop (`initialTabParam`) read server-side above, so neither the hook
       * nor the boundary is needed.
       */}
      <DAPageTabs
        da={da}
        initialTabParam={rawTab}
        summary={summary}
        topics={topics}
        threats={threatsSafe}
        survival={survival}
        latestLightNode={latestLightNode}
        stakingSnapshot={stakingSnapshot}
        consensusParams={consensusParams}
        daThroughput={daThroughput}
        opStats={opStats}
        validatorStatusMix={validatorStatusMix}
        validatorUptime={validatorUptime}
        celestiaTrends={celestiaTrends}
        eigendaExtras={eigendaExtras}
        availExtras={availExtras}
        ethereumSecurity={ethereumSecurity}
        ethereumClientDiversity={ethereumClientDiversity}
        ethereumOverview={ethereumOverview}
      />
    </>
  );
}

const ETH_SECURITY_TYPES = [
  "blobs_per_slot",
  "blob_basefee",
  "finality_lag",
  "inclusion",
  "sidecar_propagation",
  "gossip_arrival",
  "casper_threshold",
  "reorg_timeline",
  "kzg_integrity",
  "survival_by_age",
  "self_probe_e2e",
] as const;

// Server-side prefetch of the Ethereum security panels. Mirrors the
// /api/da/ethereum/security proxy route, but runs on the server so the data
// ships as a prop — making Ethereum match the other 3 DAs (filled on first
// paint instead of flashing "—" until the client useApi() poll resolves).
// Each type settles independently: one backend hiccup ⇒ that panel starts
// empty and the client poll backfills it, never a blank page.
async function loadEthereumSecurity(): Promise<Partial<EthSecurityInitial>> {
  const backendUrl = getBackendUrl();
  const entries = await Promise.all(
    ETH_SECURITY_TYPES.map(async (type) => {
      try {
        const res = await fetch(
          `${backendUrl}/api/da/ethereum/security?type=${encodeURIComponent(type)}`,
          { headers: { accept: "application/json" }, cache: "no-store" },
        );
        if (!res.ok) return [type, null] as const;
        return [type, await res.json()] as const;
      } catch {
        return [type, null] as const;
      }
    }),
  );
  return Object.fromEntries(entries) as Partial<EthSecurityInitial>;
}

// Server-side fetch of Ethereum CL client diversity — the only real Ethereum
// "decentralization" signal available (peer-set client mix; a liveness /
// censorship-resistance signal, not stake). No frontend proxy route exists, so
// hit the backend directly server-side, same as loadEthereumSecurity.
async function loadEthereumClientDiversity(): Promise<EthereumClientDiversity | null> {
  try {
    const res = await fetch(`${getBackendUrl()}/api/da/ethereum/client-diversity`, {
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as EthereumClientDiversity;
  } catch {
    return null;
  }
}

async function loadAvailExtras(): Promise<AvailExtras> {
  const settle = async <T,>(p: Promise<T>): Promise<T | null> => {
    try {
      return await p;
    } catch {
      return null;
    }
  };
  const since24h = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const [
    validators, metadata, chainName, nodeVersion, latestHeader, finalizedHeader, upgrades, wideActivity, liveness,
    availabilityResp, blockAvailResp, retrievalResp,
    // PR-3 (2026-05-24): substrate-RPC participation + chain events from BE.
    validatorParticipation, chainEvents, eraInfo, networkStats,
    // PR-4 (2026-05-24): hourly trends for KPI tile sparklines.
    trendsResp,
    blobTotals,
  ] = await Promise.all([
    settle(getAvailValidators(100)),
    settle(getAvailMetadata()),
    settle(getAvailChainName()),
    settle(getAvailNodeVersion()),
    settle(getAvailLatestHeader()),
    settle(getAvailFinalizedHeader()),
    settle(getAvailUpgradeHistory()),
    settle(getAvailWideActivity(100)),
    settle(getAvailLiveness(24)),
    settle(getAvailability("avail")),
    settle(getFact("avail", "block-availability", { limit: 1000, since: since24h })),
    settle(getFact("avail", "retrieval-survival", { limit: 1000, since: since24h })),
    settle(getAvailValidatorParticipation(1)),
    settle(getAvailChainEvents(168, 200)),
    settle(getAvailEraInfo()),
    settle(getAvailNetworkStats()),
    settle(getDaTrends("avail")),
    settle(getAvailBlobTotals(24)),
  ]);

  // Retrieval survival per blob age (1d/3d/7d/17d buckets).
  const retrievalSurvival: AvailRetrievalSurvivalRow[] = availabilityResp
    ? availabilityResp.survival
        .filter((s) => s.source === "avail")
        .map((s) => ({
          bucket: s.bucket,
          success_rate: s.success_rate ?? 0,
          p50_latency_ms: s.p50_latency_ms ?? 0,
          p95_latency_ms: s.p95_latency_ms ?? 0,
          attempts: s.attempts,
        }))
    : [];

  // DAS sample confidence histogram + per-block failure list, derived from
  // block-availability facts (BONDA LC sampling output).
  let dasConfidence: AvailDasConfidence | null = null;
  if (blockAvailResp) {
    const samples = blockAvailResp.rows;
    const bins = [
      { range: "<90%",      count: 0, color: "var(--red)" },
      { range: "90-99%",    count: 0, color: "var(--amber)" },
      { range: "99-99.9%",  count: 0, color: "var(--cyan)" },
      { range: "99.9-99.99%", count: 0, color: "var(--blue)" },
      { range: "≥99.99%",   count: 0, color: "var(--green)" },
    ];
    let sum = 0;
    let n = 0;
    const failed: AvailDasConfidence["failed_blocks"] = [];
    for (const s of samples) {
      if (s.confidence == null) continue;   // skip incomplete (null) rows
      const c = Number(s.confidence);
      if (Number.isFinite(c)) {
        const pct = c > 1 ? c : c * 100;   // normalize fractional → percent
        sum += pct;
        n += 1;
        if (pct < 90) bins[0].count += 1;
        else if (pct < 99) bins[1].count += 1;
        else if (pct < 99.9) bins[2].count += 1;
        else if (pct < 99.99) bins[3].count += 1;
        else bins[4].count += 1;
      }
      if (s.available === false) {
        failed.push({
          height: Number(s.height ?? 0),
          ts: String(s.ts ?? ""),
          status: String(s.status ?? ""),
          error_type: (s.error_type as string | null) ?? null,
        });
      }
    }
    dasConfidence = {
      bins,
      avg_24h: n > 0 ? sum / n : 0,
      failed_blocks: failed.slice(0, 50),
    };
  }

  // Retrieval failure breakdown (donut + recent timeline).
  let retrievalFailures: AvailRetrievalFailures | null = null;
  if (retrievalResp) {
    const failures = retrievalResp.rows.filter((r) => !r.fetch_success);
    const errorMap = new Map<string, number>();
    for (const f of failures) {
      const t = String(f.error_type ?? "unknown");
      errorMap.set(t, (errorMap.get(t) ?? 0) + 1);
    }
    const palette = ["var(--red)", "var(--amber)", "var(--purple)", "var(--terracotta)", "var(--blue)"];
    retrievalFailures = {
      total: failures.length,
      errors: [...errorMap.entries()].map(([label, value], i) => ({
        label, value, color: palette[i % palette.length],
      })),
      recent: failures.slice(0, 50).map((f) => ({
        ts: String(f.checked_at ?? ""),
        bucket: String(f.bucket_label ?? ""),
        error_type: String(f.error_type ?? "unknown"),
      })),
    };
  }

  return {
    validators,
    metadata,
    chainName,
    nodeVersion,
    latestBlock: latestHeader?.number ?? null,
    finalizedBlock: finalizedHeader?.number ?? null,
    upgrades,
    wideActivity,
    liveness,
    retrievalSurvival,
    retrievalFailures,
    dasConfidence,
    validatorParticipation,
    chainEvents,
    eraInfo,
    networkStats,
    trends: trendsResp?.hourly ?? [],
    blobTotals,
  };
}

async function loadEigendaExtras(): Promise<EigendaExtras> {
  const settle = async <T,>(p: Promise<T>): Promise<T | null> => {
    try {
      return await p;
    } catch {
      return null;
    }
  };
  const [
    overview,
    trends,
    availability,
    quorums,
    topOps,
    nakamoto,
    signingTimeseries,
    relayLatency,
    signingRetrieval,
    costSummary,
    operatorDecode,
    integrityResp,
  ] = await Promise.all([
    settle(getEigendaOverview()),
    settle(getEigendaTrends()),
    settle(getAvailability("eigenda")),
    settle(getFact("eigenda", "quorums", { limit: 30 })),
    settle(getEigendaTopOperators(200)),
    settle(getEigendaNakamoto()),
    settle(getEigendaSigningTimeseries({ minutesPerBucket: 5, hours: 24 })),
    settle(getEigendaRelayLatency()),
    settle(getEigendaSigningRetrieval(24)),
    settle(getEigendaCostSummary()),
    settle(getEigendaOperatorDecode()),
    settle(getIntegrity("eigenda")),
  ]);
  return {
    overview,
    trends,
    availability,
    quorums,
    topOps,
    nakamoto,
    signingTimeseries,
    relayLatency,
    signingRetrieval,
    costSummary,
    operatorDecode,
    integrity: integrityResp?.coverage?.find((c) => c.source === "eigenda") ?? null,
  };
}
