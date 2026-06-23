/**
 * Structural baseline — the 3-track "track 1" data + scoring core.
 *
 * Contract: design/dashboard-integration.md (GitBook comparison/baselines.md).
 *   Axis sum   = Σ scored sub-property levels (0–3 each)        ∈ 0–9
 *   Axis band  = round(sum / 3)                                 ∈ 0–3  → 약함/제한적/보통/강함
 *   Pentagon r = avg(scored levels) / 3                                 (= sum/9 for a full axis)
 *   Stars      = band                                           ∈ 0–3  (4 levels, no half-star)
 *
 * NO subtraction, NO blend: vulnerabilities and live metrics never move a level.
 * A sub-property with no documented basis is `null` (— or N/A) and is excluded
 * from the sum; an axis with any null cell is `partial` and takes no 4-band.
 *
 * The 0–3 levels mirror GitBook comparison/baselines.md (the source of truth).
 */

import type { AxisId } from "./axes";
import type { DaId } from "./da-meta";

/** A sub-property level, or null when unscored (`—`) / not applicable (N/A). */
export type Level = 0 | 1 | 2 | 3 | null;

/** Three sub-property levels per axis, in rubric order (R1,R2,R3 / V1,V2,V3 / …). */
export type DaBaseline = Record<AxisId, readonly [Level, Level, Level]>;

/**
 * Per-DA 0–3 sub-property levels. Mirror of comparison/baselines.md.
 * Rubric: R1 redundancy & reconstruction / R2 path independence / R3 retention
 * & archival; V1 client-side / V2 bridge-settlement / V3 withholding
 * consequence; L1 continuity / L2 write / L3 read; D1 distribution / D2
 * governance / D3 diversity. The `cost` axis id renders as Scalability:
 * S1 throughput / S2 unit cost & predictability / S3 latency to availability.
 * null = `—` (no documented evidence); currently unused — all axes are scored.
 */
export const BASELINES: Record<DaId, DaBaseline> = {
  ethereum: {
    retrievability: [2, 2, 2],
    verifiability: [2, 3, 2], // V2 = 3 — base layer, own consensus verifies DA
    liveness: [3, 3, 3],
    decentralization: [3, 3, 3],
    cost: [2, 2, 2], // S1 = 2 — target 14 / max 21 blobs (~0.2 MB/s), parameter-bound ceiling
  },
  eigenda: {
    retrievability: [3, 2, 1], // R1 = 3 RS reconstruct from ≥22% honest stake; R3 = 1 ~14-day retention, no third-party archive
    verifiability: [1, 1, 0],
    liveness: [2, 1, 1],
    decentralization: [1, 2, 1], // D2 = 2 — 3-of-4 multisig, no timelock, owns 8 core contracts
    cost: [3, 3, 3], // C2 = 3 — competitive, predictable B2B contract unit price
  },
  celestia: {
    retrievability: [3, 2, 2], // R3 = 2 — 7d+1h retention, 1-of-N external archival responsibility
    verifiability: [1, 1, 2], // V2 = 1 no-bridge ZK consumption, V3 = 2 DAS detects and rejects withheld shares with no punishment
    liveness: [2, 2, 3],
    decentralization: [2, 2, 1],
    cost: [3, 2, 3], // C1 = 3 — 32 MiB/block over ~6.1s (~5.25 MiB/s)
  },
  avail: {
    retrievability: [2, 2, 3], // R3 = 3 — DA data in block body, archive-canonical pruning, no retention handoff
    verifiability: [2, 3, 2], // V2 = 3 VectorX verifies SP1 ZK proofs on Ethereum, V3 = 2 DAS detects withholding with no punishment
    liveness: [2, 3, 2], // L1 = 2 NPoS slashing exists but has never been enforced across 688 eras, L2 = 3 decentralized BABE block production
    decentralization: [3, 1, 1],
    cost: [1, 2, 2],
  },
};

/** 0–3 band index → label / key. Index = round(sum/3). */
export type BandIndex = 0 | 1 | 2 | 3;
export type AxisBandKey = "weak" | "limited" | "moderate" | "strong" | "partial";

const BAND_KEY: Record<BandIndex, AxisBandKey> = {
  0: "weak",
  1: "limited",
  2: "moderate",
  3: "strong",
};

/**
 * Band → CSS color token (globals.css `--risk-*`). Strong = lowest risk (green),
 * weak = highest risk (red), partial = neutral. Reuses the existing 5 risk tokens.
 */
export const AXIS_BAND_COLOR: Record<AxisBandKey, string> = {
  strong: "var(--risk-low)",
  moderate: "var(--risk-mod)",
  limited: "var(--risk-elev)",
  weak: "var(--risk-high)",
  partial: "var(--risk-none)",
};

/** Band → bandChip CSS class suffix (`.bandChip.chip-<suffix>` in globals.css). */
export const AXIS_BAND_CSS: Record<AxisBandKey, string> = {
  strong: "low",
  moderate: "mod",
  limited: "elev",
  weak: "high",
  partial: "none",
};

export type AxisBaseline = {
  axisId: AxisId;
  levels: readonly [Level, Level, Level];
  /** Sum of scored levels, 0–9. */
  sum: number;
  /** How many of the three sub-properties are scored (1–3). */
  scoredCount: number;
  /** True when a sub-property is null (— or N/A): no 4-band assigned. */
  partial: boolean;
  /** round(sum/3) for a full axis; null when partial. */
  band: BandIndex | null;
  bandKey: AxisBandKey;
  /** Normalised vertex radius 0–1 = avg(scored levels)/3 (= sum/9 when full). */
  radius: number;
};

/** Pure scoring of one axis from its three sub-property levels. */
export function scoreAxis(axisId: AxisId, levels: readonly [Level, Level, Level]): AxisBaseline {
  const scored = levels.filter((l): l is 0 | 1 | 2 | 3 => l != null);
  const scoredCount = scored.length;
  const sum = scored.reduce<number>((a, b) => a + b, 0);
  const partial = scoredCount < 3;
  const radius = scoredCount > 0 ? sum / scoredCount / 3 : 0;

  // Band = average of the SCORED sub-properties. N/A items are excluded, so we
  // divide by the COUNT of scored sub-properties — 2 when one is N/A, not a
  // fixed 3. A partial axis still earns colored stars from its applicable
  // sub-properties; the `partial` flag is kept so the chip shows "Partial".
  const band = (scoredCount > 0 ? Math.round(sum / scoredCount) : 0) as BandIndex;
  return {
    axisId,
    levels,
    sum,
    scoredCount,
    partial,
    band,
    bandKey: BAND_KEY[band],
    radius,
  };
}

const ORDER: readonly AxisId[] = [
  "retrievability",
  "verifiability",
  "liveness",
  "decentralization",
  "cost",
];

/** All five axis baselines for a DA, in rubric (R,V,L,D,C) order. */
export function computeBaselines(da: DaId): AxisBaseline[] {
  const b = BASELINES[da];
  return ORDER.map((axis) => scoreAxis(axis, b[axis]));
}
