// =============================================================================
// Celestia threat model — static research artifact (STRIDE + severity + PoC,
// 4-tier + CVSS 3.1). Data: BONDA/docs/final celestia threat model. Shared logic
// lives in ./threat-model; this module provides the data, the multi-repo
// reference context, and the (limited) live-signal join.
// =============================================================================
import rawThreats from "./data/celestia-threats.json";
import type { Threat, ReferenceContext, LiveSignal } from "./threat-model";
import type { CelestiaStakingSnapshot } from "./celestia-staking";

export const CELESTIA_THREATS = rawThreats as Threat[];

// `code:` refs are prefixed with the source repo; each is pinned to the commit
// the threat model was analyzed against (report §1.1 / verified subagent run).
export const CELESTIA_REF_CTX: ReferenceContext = {
  repoMap: {
    "celestia-app": { repo: "celestiaorg/celestia-app", ref: "cfb01626" },
    "celestia-node": { repo: "celestiaorg/celestia-node", ref: "1016cc36" },
    "celestia-core": { repo: "celestiaorg/celestia-core", ref: "25aecd38" },
    rsmt2d: { repo: "celestiaorg/rsmt2d", ref: "40e3ca4" },
    nmt: { repo: "celestiaorg/nmt", ref: "master" },
    "sp1-blobstream": { repo: "succinctlabs/sp1-blobstream", ref: "78a9d34" },
    "blobstream-contracts": { repo: "celestiaorg/blobstream-contracts", ref: "c50f3b1" },
    "blobstream-ops": { repo: "celestiaorg/blobstream-ops", ref: "da5fbfd" },
    "blobstreamx-monitor": { repo: "celestiaorg/blobstreamx-monitor", ref: "4a95df4" },
    CIPs: { repo: "celestiaorg/CIPs", ref: "main" },
  },
  cipRepo: { repo: "celestiaorg/CIPs", ref: "main" },
  docUrlHosts: ["docs.celestia.org", "celestiaorg.github.io"],
};

// Only one Celestia threat has a defensible live correlate: CEL-08 (validator
// concentration) ↔ the live 1/3 Nakamoto-safety coefficient from the staking
// snapshot. Everything else is structural/code and returns null (no fabrication).
//
// `label` is passed in pre-translated — this file is pure data + a small
// lookup so we don't pull next-intl in. DAPageTabs resolves
// `t("liveSignal.celestiaCartel")` once and threads it down.
export function celestiaLiveSignalFor(
  sid: string,
  snapshot: CelestiaStakingSnapshot | null,
  label: string,
): LiveSignal | null {
  if (sid !== "CEL-08" || !snapshot) return null;
  const n = snapshot.nakamotoSafety;
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  const state = n <= 8 ? "bad" : n <= 12 ? "warn" : "good";
  const top = snapshot.topValidators?.[0];
  const note = `${snapshot.bondedCount} bonded · liveness Nakamoto ${snapshot.nakamotoLiveness}${
    top ? ` · top ${top.stakePct.toFixed(1)}%` : ""
  }`;
  return { label, value: `${n} validators`, state, note };
}
