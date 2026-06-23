/**
 * Per-DA archival / historical-blob-retrieval services.
 *
 * These are OUTWARD-FACING links surfaced by <SurvivalCurveCard> (the
 * "Archival Service ↗" button bottom-right of the retention-curve card).
 * URLs were researched + verified live (2026-06-03). Keep them canonical
 * and official/widely-trusted — a wrong link sends users somewhere bad.
 *
 * EigenDA is the honest outlier: blobs are only held ~14 days by operator
 * commitment, so there is NO true long-term public archive — the explorer
 * is a discovery/short-term retrieval tool. `note` carries that caveat so
 * the UI can show it instead of implying parity with the other three.
 */
/**
 * Recovery regime (verified 2026-06 by actually retrieving historical bytes):
 *   archive  = serves the original blob DATA long-term (true recovery).
 *   explorer = metadata / raw-RPC only (no clean data-download UX).
 *   none     = no public recovery exists → render a warning, NOT a link.
 */
export type RecoveryKind = "archive" | "explorer" | "none";
export type ArchivalService = {
  kind: RecoveryKind;
  /** Display name shown in tooltip / aria-label. */
  name: string;
  /** Canonical https URL (opens in a new tab). Omitted when kind = "none". */
  url?: string;
  /** Honest one-line note: what it recovers / why none. */
  note: string;
};

export const ARCHIVAL_SERVICE: Record<string, ArchivalService> = {
  // Verified: fetched a 2024 Dencun-era blob's original bytes from Blobscan storage.
  ethereum: {
    kind: "archive", name: "Blobscan", url: "https://blobscan.com",
    note: "Consensus prunes blobs after ~18d. Blobscan archives and re-serves the original bytes.",
  },
  // Verified: retrieved a >1-year-old blob's original bytes via Celenium's API.
  celestia: {
    kind: "archive", name: "Celenium", url: "https://celenium.io",
    note: "The network prunes historical blobs. Celenium independently archives and serves the original bytes (single provider).",
  },
  // No enforced expiry (archive-canonical default keeps DA bodies); recovery is
  // raw RPC. Explorers show metadata, not a clean data download.
  avail: {
    kind: "explorer", name: "Avail Explorer", url: "https://avail.subscan.io",
    note: "No protocol expiry, so data is kept by default. Raw recovery runs through archive RPC, while explorers show only metadata.",
  },
  // EigenDA: NO public archive. ~14d operator window, then best-effort only.
  eigenda: {
    kind: "none", name: "EigenDA",
    note: "No public archive. ~14d operator window, then best-effort: only the rollup's own copy, or operators who kept chunks, can recover.",
  },
};

/**
 * Documented retention claim per DA (from `da_layer_metadata`), in DAYS.
 * Used to annotate the retention curve ("문서상 보관: 14일"). `null` = soft /
 * no hard guarantee (Celestia, Avail) — we say so rather than draw a line.
 */
export const RETENTION_CLAIM_DAYS: Record<string, number | null> = {
  ethereum: 18, // EIP-4844: 4096 epochs ≈ 18.2 days, hard cliff
  eigenda: 14, // documented 14-day operator-stake retention
  celestia: null, // soft; ~7d pruning measured (daily-bucket probe)
  avail: null, // no enforced expiry; kept by default (archive-canonical)
};

/**
 * How far the retrieval / data-survival curve should PLOT, per DA, in DAYS =
 * documented/measured retention horizon + 2-day buffer. Past that point a
 * bucket's low success rate is just "pruned as designed" (e.g. Celestia's
 * 14d = 0%), which reads as a false retrieval failure on the curve — so we
 * cut it. `null` = no enforced expiry (Avail) → plot every populated bucket.
 */
export const SURVIVAL_DISPLAY_MAX_DAYS: Record<string, number | null> = {
  ethereum: 20, // 18d hard prune + 2
  eigenda: 16, // 14d operator window + 2
  celestia: 9, // ~7d measured prune + 2 (drops the 14d = 0% cliff bucket)
  avail: 20, // no enforced expiry, but cap the curve at 20d for cross-DA consistency
};

/**
 * Retention REGIME per DA — the honest framing the card leads with, since the
 * four DAs differ in KIND, not just in days:
 *   hard   = protocol deletes data at a fixed age (Ethereum 4844).
 *   window = bounded commitment, then pruned / best-effort (EigenDA, Celestia).
 *   soft   = no enforced expiry; kept by default but not guaranteed (Avail).
 */
export type RetentionRegime = {
  badge: string;
  tone: "hard" | "window" | "soft" | "none";
  caption: string;
};
export const RETENTION_REGIME: Record<string, RetentionRegime> = {
  ethereum: {
    badge: "Hard prune ~18d",
    tone: "hard",
    caption: "Consensus deletes blobs at 4096 epochs (~18d). Recover them afterward via Blobscan.",
  },
  eigenda: {
    badge: "~14d window · best-effort",
    tone: "window",
    caption: "The 14 days are an operator economic obligation, not a hard prune. Beyond that, data persists best-effort and relays cache longer. Proven retrievability means operator-direct decode, not the relay.",
  },
  celestia: {
    badge: "Pruned ~7d",
    tone: "window",
    caption: "The network prunes after ~7d (measured). Recover afterward via Celenium.",
  },
  avail: {
    badge: "No enforced expiry",
    tone: "soft",
    caption: "No protocol expiry, kept by default (archive-canonical), but not guaranteed.",
  },
};

export function archivalFor(da: string): ArchivalService | null {
  return ARCHIVAL_SERVICE[da] ?? null;
}

/**
 * Recovery / backup profile per DA: who, and how many, can still hand you an
 * OLD blob's original bytes after the layer prunes it. Surfaced under the
 * Retrievability axis in <RealityExplorer> and in the survival-curve footer.
 * Re-verified hands-on on 2026-06-17.
 *   tier "multi"      = two or more independent recoverers.
 *   tier "single"     = one third-party archive, a single point of failure.
 *   tier "besteffort" = served by a central operator with no retention guarantee.
 * Only claim what was verified.
 */
export type RecoveryRetainer = { name: string; operator: string; url?: string };
export type Recovery = {
  tier: "multi" | "single" | "besteffort";
  count: number;
  free: boolean;
  headline: string;
  detail: string;
  retainers: RecoveryRetainer[];
  verifiedAt: string;
};

export const RECOVERY: Record<string, Recovery> = {
  ethereum: {
    tier: "multi",
    count: 2,
    free: true,
    headline: "Archived by two independent services",
    detail:
      "Blobscan and Blockscout each capture blobs while live and keep the original bytes, so old blobs stay downloadable. Both free, no key.",
    retainers: [
      { name: "Blobscan", operator: "Blobscan", url: "https://blobscan.com" },
      { name: "Blockscout", operator: "Blockscout", url: "https://eth.blockscout.com" },
    ],
    verifiedAt: "2026-06-17",
  },
  avail: {
    tier: "multi",
    count: 4,
    free: true,
    headline: "No protocol expiry, kept by archive nodes",
    detail:
      "Avail sets no expiry on block data, so the original submitData stays recoverable from independent archive RPCs. Several are free.",
    retainers: [
      { name: "Avail explorer", operator: "Avail", url: "https://explorer.avail.so" },
    ],
    verifiedAt: "2026-06-17",
  },
  celestia: {
    tier: "single",
    count: 1,
    free: true,
    headline: "One third-party archive, no protocol guarantee",
    detail:
      "Celenium re-indexes the chain and serves the original bytes for free. It is the only such provider and carries no protocol guarantee, so it is a single point of failure.",
    retainers: [
      { name: "Celenium", operator: "Baking Bad", url: "https://celenium.io" },
    ],
    verifiedAt: "2026-06-17",
  },
  eigenda: {
    tier: "besteffort",
    count: 0,
    free: true,
    headline: "Best effort after the operator window",
    detail:
      "Operators are committed to hold a blob for about 14 days. After that the relay can still return it from EigenLabs S3, but no rule sets how long that lasts, so it is not guaranteed.",
    retainers: [],
    verifiedAt: "2026-06-17",
  },
};

export function recoveryFor(da: string): Recovery | null {
  return RECOVERY[da] ?? null;
}
