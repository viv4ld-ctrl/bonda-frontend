/**
 * DAPageTabs — Detail-page entry, now built on the common <DaDetailShell>.
 *
 * Handoff PR #1 (§§3.2, §4, §8 row 1):
 *   - One skeleton, four DAs. Per-DA differences land in named slots, never
 *     in a bespoke tree.
 *   - Tabs (Phase 4 IA §6.1): Summary (default) · Activity · Trust · Threat.
 *     Legacy ?tab slugs (reality/liveness/safety/liveness-safety) are aliased
 *     to the new keys in DaDetailShell.normalizeTab so deep-links keep working.
 *   - Existing per-DA panels (EthDaSecurityPanels, CelestiaLivenessSafetyPanel,
 *     EigendaLivenessSafety, AvailLivenessSafetyPanel, the threat catalog
 *     and the DFD section) are NOT rewritten in this PR — they are mounted
 *     under the relevant slot so nothing the dashboard currently shows is
 *     lost. The "분해 배치" (decompose-and-redistribute) of those panels is
 *     planned as a follow-up PR per handoff §8.
 *
 * Backwards compatibility for deep-links:
 *   - The legacy URL `?tab=liveness-safety` is silently mapped to the new
 *     `?tab=liveness` so existing bookmarks/Discord links keep working.
 *   - The legacy `?tab=reality` and `?tab=threat` mean the same thing.
 *
 * URL state is handled inside <DaDetailShell>; this file is a pure
 * "data → slots" wiring component and runs on the server (no "use client").
 */

import { CelestiaLivenessSafetyPanel } from "@/components/CelestiaLivenessSafetyPanel";
import { AvailLivenessSafetyPanel } from "@/components/AvailLivenessSafetyPanel";
import { EigendaLivenessSafety, type EigendaExtras } from "@/components/EigendaLivenessSafety";
import { PanelErrorBoundary } from "@/components/PanelErrorBoundary";
import { DaDetailShell } from "@/components/observatory/DaDetailShell";
import { LivenessTab } from "@/components/observatory/tabs/LivenessTab";
import { RealityTab } from "@/components/observatory/tabs/RealityTab";
import { SafetyTab } from "@/components/observatory/tabs/SafetyTab";
import { ThreatTab } from "@/components/observatory/tabs/ThreatTab";
import { EthDaSecurityPanels, type EthSecurityInitial } from "@/app/eth-da-security/_panels/EthDaSecurityPanels";
import { DfdSection } from "@/components/dfd/DfdSection";
import { ThreatCatalog } from "@/components/threat/ThreatCatalog";
import { liveSignalFor } from "@/components/threat/threatLive";
import { getTranslations } from "next-intl/server";
import type { LiveSignal, Threat } from "@/lib/threat-model";
import { EIGENDA_THREATS, EIGENDA_REF_CTX } from "@/lib/eigenda-threats";
import { CELESTIA_THREATS, CELESTIA_REF_CTX, celestiaLiveSignalFor } from "@/lib/celestia-threats";
import { CELESTIA_DFD, CELESTIA_EDGE_COLOR_MAP } from "@/lib/celestia-dfd-data";
import { ETHEREUM_THREATS, ETHEREUM_REF_CTX } from "@/lib/ethereum-threats";
import { AVAIL_THREATS, AVAIL_REF_CTX } from "@/lib/avail-threats";
import { AVAIL_DFD, AVAIL_EDGE_COLOR_MAP } from "@/lib/avail-dfd-data";
import { ETHEREUM_DFD, ETHEREUM_EDGE_COLOR_MAP, ETHEREUM_L1_NODE_THREATS } from "@/lib/ethereum-dfd-data";
import type { AvailExtras } from "@/app/da/[da]/page";
import type {
  CelestiaDaThroughput,
  CelestiaOperationalStats,
  CelestiaTrendPoint,
  EthereumClientDiversity,
  DaOverview,
  FactPage,
  ObservatorySourceSummary,
  SpecTopic,
  SurvivalRow,
  ThreatsResponse,
} from "@/lib/api";
import type {
  CelestiaConsensusParams,
  CelestiaStakingSnapshot,
  CelestiaUptimeSnapshot,
  CelestiaValidatorStatusMix,
} from "@/lib/celestia-staking";
import { isDaId } from "@/lib/observatory/da-meta";

type Props = {
  da: string;
  /** Raw `?tab=` value, read server-side in page.tsx and passed to the shell. */
  initialTabParam?: string;
  summary: ObservatorySourceSummary | null;
  topics: SpecTopic[];
  threats: ThreatsResponse;
  survival?: SurvivalRow[] | null;
  latestLightNode?: FactPage | null;
  stakingSnapshot?: CelestiaStakingSnapshot | null;
  consensusParams?: CelestiaConsensusParams | null;
  daThroughput?: CelestiaDaThroughput | null;
  opStats?: CelestiaOperationalStats | null;
  validatorStatusMix?: CelestiaValidatorStatusMix | null;
  validatorUptime?: CelestiaUptimeSnapshot | null;
  celestiaTrends?: CelestiaTrendPoint[];
  eigendaExtras?: EigendaExtras | null;
  availExtras?: AvailExtras | null;
  /** Server-prefetched Ethereum security panels (page.tsx). Lets the Ethereum
   *  detail panel paint filled on first render like the other 3 DAs. */
  ethereumSecurity?: Partial<EthSecurityInitial> | null;
  /** Ethereum CL client-diversity (peer-set sample) — liveness/censorship signal. */
  ethereumClientDiversity?: EthereumClientDiversity | null;
  /** Ethereum /overview (per-rollup blob demand + actual $/MiB cost). */
  ethereumOverview?: DaOverview | null;
};

export async function DAPageTabs({
  da,
  initialTabParam,
  summary,
  survival = null,
  latestLightNode = null,
  stakingSnapshot = null,
  consensusParams = null,
  daThroughput = null,
  opStats = null,
  validatorStatusMix = null,
  validatorUptime = null,
  celestiaTrends = [],
  eigendaExtras = null,
  availExtras = null,
  ethereumSecurity = null,
  ethereumClientDiversity = null,
  ethereumOverview = null,
}: Props) {
  if (!isDaId(da)) {
    // Route guard upstream already rejects bad slugs; keep this as a
    // defensive render so the shell never crashes on a typo.
    return (
      <div className="panel">
        <p style={{ margin: 0, color: "var(--subtle)" }}>
          Unknown DA slug: <code className="mono">{da}</code>
        </p>
      </div>
    );
  }

  // Build the legacy per-DA panel SEPARATELY for each tab.
  //
  // CRITICAL (task#4): we must NOT share one panel element across both slots.
  // A single React element object referenced by both the Activity and Trust
  // prop trees is serialized twice into the RSC payload that crosses into the
  // client <DaDetailShell>; the second reference deserialises with a null
  // `props`, so when its <PanelErrorBoundary> renders `return this.props.
  // children` it throws "Cannot read properties of null (reading 'children')".
  // Dev recovered; the production build 500'd on SSR / crashed on the client.
  // Two independent buildPanelExtras() calls = two distinct element trees.
  //
  // The .panel-tab-activity / .panel-tab-trust wrappers carry the CSS rule
  // that shows only the relevant `<section className="gfa-section">` half of
  // each panel (see globals.css). The per-DA §6.5 content reclassification
  // (e.g. Avail DAS → Trust) lands in later per-DA increments; this step
  // renames the tabs + fixes the crash without disturbing the panels.
  const panelParams = {
    da,
    summary,
    survival,
    latestLightNode,
    stakingSnapshot,
    consensusParams,
    daThroughput,
    opStats,
    validatorStatusMix,
    validatorUptime,
    celestiaTrends,
    eigendaExtras,
    availExtras,
    ethereumSecurity,
    ethereumClientDiversity,
    ethereumOverview,
  };
  const activityPanel = buildPanelExtras(panelParams);
  const trustPanel = buildPanelExtras(panelParams);
  // All four DAs now use the positional .panel-tab CSS split uniformly: each
  // panel renders BOTH gfa-sections (Liveness = nth-of-type 1, Safety = 2) and
  // the wrapper CSS-hides the inactive one. Ethereum used to self-route via a
  // `tab` prop because an extra KPI <section> broke the nth-of-type assumption;
  // that section was removed, so ETH now has exactly 2 sections and conforms.
  const activityExtras = activityPanel ? (
    <div className="panel-tab-activity">{activityPanel}</div>
  ) : null;
  const trustExtras = trustPanel ? (
    <div className="panel-tab-trust">{trustPanel}</div>
  ) : null;

  // Celestia question→evidence bundle inputs. Threaded to the Activity/Trust
  // tabs so Celestia renders the same explorable master-detail as EigenDA /
  // Ethereum instead of the legacy bespoke panel.
  const celestiaData = da === "celestia"
    ? { daThroughput, opStats, validatorStatusMix, validatorUptime, celestiaTrends, survival, stakingSnapshot, consensusParams }
    : null;

  // Server-side translator — DAPageTabs is server-rendered. Pre-resolve the
  // few strings buildThreatContent needs (metaLine, celestia live-signal
  // label) here so the function itself stays string-arg-only.
  const t = await getTranslations();
  const dfdContent = buildDfdContent(da);
  const threatContent = buildThreatContent({
    da,
    eigendaExtras,
    stakingSnapshot,
    ethereumMetaLine: t("threatMeta.ethereumFulu", { n: ETHEREUM_THREATS.length }),
    celestiaCartelLabel: t("liveSignal.celestiaCartel"),
    dfd: dfdContent,
  });

  return (
    <DaDetailShell
      da={da}
      initialTabParam={initialTabParam}
      heartbeat={summary?.heartbeat_status ?? null}
      freshnessLagSeconds={summary?.freshness_lag_seconds ?? null}
      summary={
        <RealityTab da={da} summary={summary} />
      }
      activity={<LivenessTab da={da} summary={summary} eigendaExtras={eigendaExtras} ethereumSecurity={ethereumSecurity} ethereumClientDiversity={ethereumClientDiversity} celestiaData={celestiaData} availExtras={availExtras} survival={survival} extras={activityExtras} />}
      trust={<SafetyTab da={da} summary={summary} eigendaExtras={eigendaExtras} ethereumSecurity={ethereumSecurity} ethereumClientDiversity={ethereumClientDiversity} celestiaData={celestiaData} availExtras={availExtras} survival={survival} extras={trustExtras} />}
      threat={<ThreatTab da={da}>{threatContent}</ThreatTab>}
    />
  );
}

/**
 * Mount the existing per-DA "liveness & safety" panel into a single
 * ReactNode. Caller wraps the result in `.panel-tab-liveness` or
 * `.panel-tab-safety` to surface only the relevant <section> via CSS
 * (see globals.css).
 *
 * Renamed from `buildLivenessExtras` (PR #1) → `buildPanelExtras` because
 * the function no longer targets only the Liveness tab — the same node
 * also feeds the Safety tab after the panel-decomposition split.
 */
function buildPanelExtras(p: {
  da: string;
  summary: ObservatorySourceSummary | null;
  survival: SurvivalRow[] | null;
  latestLightNode: FactPage | null;
  stakingSnapshot: CelestiaStakingSnapshot | null;
  consensusParams: CelestiaConsensusParams | null;
  daThroughput: CelestiaDaThroughput | null;
  opStats: CelestiaOperationalStats | null;
  validatorStatusMix: CelestiaValidatorStatusMix | null;
  validatorUptime: CelestiaUptimeSnapshot | null;
  celestiaTrends: CelestiaTrendPoint[];
  eigendaExtras: EigendaExtras | null;
  availExtras: AvailExtras | null;
  ethereumSecurity: Partial<EthSecurityInitial> | null;
  ethereumClientDiversity: EthereumClientDiversity | null;
  ethereumOverview: DaOverview | null;
}) {
  if (p.da === "celestia") {
    return (
      <PanelErrorBoundary fallbackTitle="Celestia panel failed to render">
        <CelestiaLivenessSafetyPanel
          summary={p.summary}
          survival={p.survival}
          latestLightNode={p.latestLightNode}
          stakingSnapshot={p.stakingSnapshot}
          consensusParams={p.consensusParams}
          daThroughput={p.daThroughput}
          opStats={p.opStats}
          validatorStatusMix={p.validatorStatusMix}
          validatorUptime={p.validatorUptime}
          celestiaTrends={p.celestiaTrends}
        />
      </PanelErrorBoundary>
    );
  }
  if (p.da === "ethereum") {
    return (
      <PanelErrorBoundary fallbackTitle="Ethereum panel failed to render">
        <EthDaSecurityPanels summary={p.summary} initial={p.ethereumSecurity ?? undefined} clientDiversity={p.ethereumClientDiversity} overview={p.ethereumOverview} />
      </PanelErrorBoundary>
    );
  }
  if (p.da === "eigenda" && p.eigendaExtras) {
    return (
      <PanelErrorBoundary fallbackTitle="EigenDA panel failed to render">
        <EigendaLivenessSafety summary={p.summary} extras={p.eigendaExtras} />
      </PanelErrorBoundary>
    );
  }
  if (p.da === "avail") {
    return (
      <PanelErrorBoundary fallbackTitle="Avail panel failed to render">
        <AvailLivenessSafetyPanel summary={p.summary} extras={p.availExtras} />
      </PanelErrorBoundary>
    );
  }
  return null;
}

/**
 * Precompute a `Record<SID, LiveSignal | null>` for ThreatCatalog. This
 * MUST be a plain data object — DAPageTabs is a server component as of
 * Observatory PR #1, and React Server Components reject function props
 * crossing the server→client boundary ("Functions cannot be passed
 * directly to Client Components"). The legacy `liveSignalOf` callback
 * pattern crashed SSR in production builds (dev mode is permissive).
 *
 * Iterating the threat list once on the server is also cheaper than
 * paying the closure-call cost N times per render on the client.
 */
function liveSignalMap(
  threats: readonly Threat[],
  signalFor: (sid: string) => LiveSignal | null,
): Record<string, LiveSignal | null> {
  const out: Record<string, LiveSignal | null> = {};
  for (const t of threats) out[t.SID] = signalFor(t.SID);
  return out;
}

/**
 * alt-DA (non-Ethereum) live exploits are WITHHELD from the public dashboard
 * pending responsible disclosure to each project. We drop every
 * `classification === "Vulnerability"` scenario for EigenDA / Celestia / Avail
 * here on the server, so those cards (and their local detail text) never reach
 * the client payload. Ethereum keeps its Vulnerability cards — those are
 * already-fixed "trash code" and safe to surface.
 */
const WITHHOLD_VULN_DAS = new Set(["eigenda", "celestia", "avail"]);

function publicThreats(da: string, threats: readonly Threat[]): Threat[] {
  if (!WITHHOLD_VULN_DAS.has(da)) return [...threats];
  return threats.filter((t) => t.classification !== "Vulnerability");
}

/**
 * Existing per-DA threat catalog + DFD section. Each DA has its own
 * ref context, so we keep the dispatch explicit.
 */
function buildThreatContent(p: {
  da: string;
  eigendaExtras: EigendaExtras | null;
  stakingSnapshot: CelestiaStakingSnapshot | null;
  /** Pre-resolved i18n strings (DAPageTabs is async server so we await
   * getTranslations() upstream and pass the resulting strings down,
   * keeping this builder pure-string-args). */
  ethereumMetaLine: string;
  celestiaCartelLabel: string;
  dfd: React.ReactNode;
}) {
  if (p.da === "eigenda") {
    const threats = publicThreats("eigenda", EIGENDA_THREATS);
    return (
      <ThreatCatalog
        threats={threats}
        refCtx={EIGENDA_REF_CTX}
        liveSignals={liveSignalMap(threats, (sid) =>
          liveSignalFor(sid, p.eigendaExtras),
        )}
        label="EigenDA"
        metaLine={`4-tier · CVSS 3.1 — ${threats.length} threats`}
        da="eigenda"
        dfd={p.dfd}
      />
    );
  }
  if (p.da === "celestia") {
    const threats = publicThreats("celestia", CELESTIA_THREATS);
    return (
      <ThreatCatalog
        threats={threats}
        refCtx={CELESTIA_REF_CTX}
        liveSignals={liveSignalMap(threats, (sid) =>
          celestiaLiveSignalFor(sid, p.stakingSnapshot, p.celestiaCartelLabel),
        )}
        label="Celestia"
        metaLine={`4-tier · CVSS 3.1 — ${threats.length} threats`}
        da="celestia"
        dfd={p.dfd}
      />
    );
  }
  if (p.da === "ethereum") {
    return (
      <ThreatCatalog
        threats={ETHEREUM_THREATS}
        refCtx={ETHEREUM_REF_CTX}
        liveSignals={{}}
        label="EthereumDA"
        metaLine={p.ethereumMetaLine}
        da="ethereum"
        dfd={p.dfd}
      />
    );
  }
  if (p.da === "avail") {
    const threats = publicThreats("avail", AVAIL_THREATS);
    return (
      <ThreatCatalog
        threats={threats}
        refCtx={AVAIL_REF_CTX}
        liveSignals={{}}
        label="Avail"
        metaLine={`4-tier · CVSS 3.1 — ${threats.length} threats`}
        da="avail"
        dfd={p.dfd}
      />
    );
  }
  return null;
}

/**
 * Build the DFD tab content per DA. Uses the existing DfdSection + DfdViewer
 * as-is — just moves them from the Threat tab into their own dedicated tab.
 */
function buildDfdContent(da: string) {
  // All 4 DAs now render StaticDfd directly inside ThreatCatalog (for chip highlight support).
  // The interactive DfdSection is kept as fallback for any future DA that doesn't have static SVGs.
  if (["eigenda", "celestia", "ethereum", "avail"].includes(da)) {
    return null;
  }
  return null;
}
