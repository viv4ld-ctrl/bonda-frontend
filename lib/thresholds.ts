// Thresholds and network metadata constants used by Liveness & Safety panels.
//
// Centralized so we have ONE place to bump these when policy/spec moves.
// Keep values close to whatever the spec or the on-call team agreed on; if a
// value drifts from reality the LS panels will silently show stale judgements,
// so prefer environment override (NEXT_PUBLIC_*) when a value is operational
// rather than spec-derived.

// =============================================================================
// EigenDA — operator centralization + signing + retrieval thresholds.
// Used by components/EigendaLivenessSafety.tsx.
// =============================================================================
export const EIGENDA_THRESHOLDS = {
  // signing / retrieve / under-signed thresholds removed — the original values
  // (signing 95/90, retrieve 99/95, under_signed 1/100) had no documented
  // EigenDA spec backing and risked misleading viewers into treating the
  // dashboard verdict as authoritative. Other thresholds retain self-consistent
  // baselines (HHI bands = textbook concentration cuts; integrity reflects
  // measured baseline).
  hhi_warn: 2500,
  hhi_bad: 5000,
  integrity_warn: 95.0,
  integrity_bad: 90.0,
} as const;

// =============================================================================
// EigenDA Reality tab — per-axis Active signal thresholds.
// Used by reality.ts and EigendaReality.tsx for live metric display.
// Structural score = baseline (EIGENDA_BASELINES) − vulnerability deductions.
// =============================================================================
export const EIGENDA_REALITY = {
  // Retrievability: retrieval_success_rate_24h → metric_score
  retrieve_5: 99.5,
  retrieve_4: 99,
  retrieve_3: 95,
  retrieve_2: 90,

  // Verifiability: KZG integrity rate → sub-score (out of 5)
  kzg_5: 99,
  kzg_4: 95,
  kzg_3: 90,
  // Verifiability: avg signing % → sub-score (out of 5)
  signing_5: 95,
  signing_4: 80,
  signing_3: 55,
  // Liveness: baseline score, penalty per active incident
  liveness_baseline: 4,
  liveness_incident_penalty: 0.5,
  // relay probe success < this → −0.5
  liveness_relay_warn: 95,

  // Decentralization: Nakamoto₃₃ → base score
  decentral_nk_1: 2,   // ≤2 → 1
  decentral_nk_1_5: 3, // ≤3 → 1.5
  decentral_nk_2: 5,   // ≤5 → 2
  decentral_nk_3: 10,  // ≤10 → 3
  // Structural centralization penalty (1 relay, 1 disperser, no slashing)
  decentral_structural_penalty: 1.5,

  // Cost: static metric score (no live fee API yet)
  cost_static: 4.5,

} as const;

export const EIGENDA_BASELINES = {
  retrievability: 7.0,
  verifiability: 5.5,
  liveness: 8.0,
  decentralization: 3.0,
  cost: 9.0,
} as const;

// =============================================================================
// EthereumDA Reality tab — per-axis scoring thresholds.
// Used by components/EthereumReality.tsx.
//
// EthereumDA Reality tab — per-axis Active signal thresholds.
// Structural score = baseline (ETHEREUM_BASELINES) − vulnerability deductions.
// =============================================================================
export const ETHEREUM_REALITY = {
  // Retrievability: retrieval_success_rate_24h → metric_score
  retrieve_5: 99.5,
  retrieve_4: 99,
  retrieve_3: 95,
  retrieve_2: 90,

  // Verifiability: KZG integrity rate → metric_score
  kzg_5: 99,
  kzg_4: 95,
  kzg_3: 90,
  // PeerDAS active since Fulu — no cap needed
  verify_cap: 5,

  // Liveness: baseline score, penalty per active incident
  liveness_baseline: 4.5,
  liveness_incident_penalty: 0.5,

  // Decentralization: structural assessment
  // Lighthouse supermajority (52.6%) is a known risk
  decentral_base: 2.5,
  decentral_structural_penalty: 1.0,

  // Cost: static metric score (blob fees generally low post-EIP-7918)
  cost_static: 4.0,

} as const;

export const ETHEREUM_BASELINES = {
  retrievability: 8.0,
  verifiability: 8.0,
  liveness: 9.0,
  decentralization: 9.0,
  cost: 8.0,
} as const;

// =============================================================================
// Avail — protocol/version snapshot + spec-derived health thresholds.
// Used by components/AvailLivenessSafetyPanel.tsx.
//
// BABE block production target: 20s/block. GRANDPA finality: ~2-3 blocks lag.
// DAS sampling spec: 16 cells/block → 99% confidence per sample.
// Byzantine safety threshold (GRANDPA/BABE BFT): 1/3 of stake.
// =============================================================================
export const AVAIL_NETWORK = {
  mainnetSince: "2024-07-18",
  currentSpecVersion: 51,
  blockTimeSeconds: 20,
  blockTimeWarnSeconds: 24,   // ≥ 24s = sustained slowdown vs spec
  blockTimeBadSeconds: 30,    // ≥ 30s = BABE health worry
  blocksPerHourTarget: 180,   // 3600 / 20
  dasSampleCount: 16,
  dasConfidencePct: 99,
  byzantineThresholdPct: 33.33,
  // BONDA self-probe cron — Team A submits every 5 min ⇒ 288/24h.
  selfProbeIntervalSeconds: 300,
  selfProbeGapWarnSeconds: 360,   // 6 min — missed one cron tick
  selfProbeGapBadSeconds: 900,    // 15 min — cron clearly down
  // LC sync lag (BONDA LC vs network head)
  syncLagWarnBlocks: 5,
  syncLagBadBlocks: 30,
  // RPC success rate
  rpcSuccessWarnPct: 99,
  rpcSuccessBadPct: 95,
} as const;

// =============================================================================
// Celestia — protocol/version snapshot.
// Updated whenever a new mainnet version ships or DAS parameters change.
// Used by components/CelestiaLivenessSafetyPanel.tsx.
// =============================================================================
export const CELESTIA_NETWORK = {
  appVersion: "v8.0.3",
  appCodename: "Hibiscus",
  cometBftVersion: "v0.38.17",
  blockTimeSeconds: 6,
  nextBlockTimeSeconds: 3,
  nextVersion: "v9 Fibre",
  trustPeriodDays: 7,
  dasSampleCount: 16,
  dasConfidencePct: 99,
  // mainnetHaltCount removed: was an unverified static "0" surfaced as live
  // health. Halt history belongs in the Threat tab once wired to a real
  // incident source.
  mainnetSince: "2023-10-31",
  befpRemovedAt: "2026-04-14",
} as const;

// =============================================================================
// Celestia Reality tab — per-axis Active signal thresholds.
// Structural score = baseline (CELESTIA_BASELINES) − vulnerability deductions.
// =============================================================================
export const CELESTIA_REALITY = {
  // Decentralization: live Nakamoto-safety coefficient (1/3 cartel size,
  // from CelestiaStakingSnapshot.nakamotoSafety) → base star.
  //   ≤4   → 1     (a handful of validators can halt → HIGH risk)
  //   ≤8   → 1.5
  //   ≤12  → 2     (concentrated but still meaningful diversity)
  //   ≤20  → 2.5
  //   >20  → 3
  decentral_nk_1: 4,
  decentral_nk_1_5: 8,
  decentral_nk_2: 12,
  decentral_nk_2_5: 20,
  // Structural bonus when the bonded set is at/near the cap (100 active).
  decentral_full_set_bonus: 0.25,

  // Verifiability: DAS is live + KZG-style namespaced commitments. BEFP was
  // REMOVED at `befpRemovedAt` (see CELESTIA_NETWORK above), so we cap the
  // structural metric until/unless a new fraud-proof path ships.
  verify_das_base: 3,
  verify_befp_removed_cap: 2.5,

  // Liveness: 6s block time is the spec. We don't yet wire a per-block
  // observed lag, so liveness scores from spec health + incident absence.
  liveness_baseline: 4,
  liveness_incident_penalty: 0.5,

  // Cost: Celestia blob cost is empirically 10–100× cheaper than Ethereum
  // blobs (see /docs/da-cost.md, snapshot 2026-05-20). Static until a live
  // fee feed lands — keep at the high end.
  cost_static: 4.5,

  // Retrievability: depends on the light-node DAS network + full-node
  // availability. We don't expose a daily retrieve-success metric for
  // Celestia yet, so this is static-but-conservative — bump when the
  // CelestiaOperationalStats feed lands a real `retrieve_24h`.
  retrieve_static: 3.5,

} as const;

export const CELESTIA_BASELINES = {
  retrievability: 7.0,
  verifiability: 5.0,
  liveness: 8.0,
  decentralization: 6.0,
  cost: 9.0,
} as const;

// =============================================================================
// Avail Reality tab — per-axis Active signal thresholds.
// Structural score = baseline (AVAIL_BASELINES) − vulnerability deductions.
// =============================================================================
export const AVAIL_REALITY = {
  // Decentralization: Avail's BABE/GRANDPA validator set is small and the
  // network is much newer (mainnet 2024-07-18, vs Celestia 2023-10-31).
  // We don't expose a live Nakamoto coefficient for Avail yet, so this is
  // static-conservative.
  decentral_static: 2.5,

  // Verifiability: KZG commitments + DAS — same shape as Celestia. Avail's
  // LC verification is a documented strength, hence the higher base.
  verify_das_base: 3,
  // No removed fraud-proof equivalent on Avail, so no analogous cap.

  // Liveness: 20s target block time (AVAIL_NETWORK.blockTimeSeconds).
  // Slower than Celestia by ~3×, so the baseline is one tier lower.
  liveness_baseline: 3.5,
  liveness_incident_penalty: 0.5,

  // Cost: KZG commitments scale cheaply; comparable to Celestia.
  cost_static: 4.0,

  // Retrievability: smaller validator/light-client mesh than Celestia, so
  // structural-only score is lower until a real retrieve-success metric
  // ships.
  retrieve_static: 3.0,

} as const;

export const AVAIL_BASELINES = {
  retrievability: 6.0,
  verifiability: 6.0,
  liveness: 7.0,
  decentralization: 5.0,
  cost: 8.0,
} as const;
