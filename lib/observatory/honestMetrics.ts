// =============================================================================
// Honest Activity metrics — single source of truth.
//
// B-path structural fix: the 4 bespoke per-DA panels (Eigenda/Celestia/Avail/
// Eth) each derived "posted" and "retrieve %" their own way, which is how the
// Activity tabs drifted apart. These pure helpers centralize the *honest*
// derivations so every panel reads the same definition:
//
//   - throughput is BYTES/s, not blob count (organic blob size spans ~476×
//     across DAs, so count is not cross-DA comparable);
//   - availability is the DA-SIDE rate (our own probe's transport failures —
//     timeout / HTTP 5xx / RST / 429 — are excluded; genuine + ambiguous
//     unavailability is kept), not the contaminated raw success rate.
//
// All helpers fall back to legacy fields when the honest backend columns are
// absent (pre-deploy / cached response), so FE and BE can ship independently.
// =============================================================================
import type { ObservatorySourceSummary } from "@/lib/api";

export type DaAvailability = {
  /** Honest DA-side availability % (0–100), or null when unmeasured. */
  rate: number | null;
  attempts: number;
  /** Genuine/ambiguous DA-side failures (counted against the DA). */
  daFailures: number;
  /** Clear our-side transport failures (excluded from the DA score). */
  probeFailures: number;
  /** True when the honest DA-side rate is available; false = legacy fallback. */
  isHonest: boolean;
};

/** DA-side retrieval availability with probe-side transport noise removed.
 *  Falls back to the legacy contaminated rate if the honest columns are absent
 *  (so a not-yet-redeployed backend still renders a number). */
export function daAvailability(s: ObservatorySourceSummary | null): DaAvailability {
  const honest = s?.retrieval_da_success_rate_24h;
  return {
    rate: honest ?? s?.retrieval_success_rate_24h ?? null,
    attempts: s?.retrieval_attempts_24h ?? 0,
    daFailures: s?.retrieval_da_failures_24h ?? 0,
    probeFailures: s?.retrieval_probe_failures_24h ?? 0,
    isHonest: honest != null,
  };
}

export type OrganicThroughput = {
  /** Organic bytes posted in 24h, or null when unmeasured. */
  bytes24h: number | null;
  /** Organic throughput in bytes/second (bytes24h / 86400). */
  bytesPerSec: number | null;
  /** Legacy blob count (organic) — kept as a secondary, never the headline. */
  count24h: number | null;
  /** Self-probe blob count (our own heartbeat writes). */
  selfCount24h: number;
};

/** Organic posting throughput. Headline = bytes/s; count is secondary. */
export function organicThroughput(s: ObservatorySourceSummary | null): OrganicThroughput {
  // posted_bytes_24h serializes as a STRING (NUMERIC→JSON string) from the
  // backend. Coerce to a number so formatBytes()'s Number.isFinite() check
  // passes — a numeric string fails it, which rendered the Posted headline "—"
  // while the bytes/s sub (which divides, thus coercing) still showed a value.
  const num = (v: unknown): number | null =>
    v != null && Number.isFinite(Number(v)) ? Number(v) : null;
  const bytes = num(s?.posted_bytes_24h);
  return {
    bytes24h: bytes,
    bytesPerSec: bytes != null ? bytes / 86400 : null,
    count24h: num(s?.posted_24h),
    selfCount24h: num(s?.self_posted_24h) ?? 0,
  };
}

const KIB = 1024, MIB = KIB * 1024, GIB = MIB * 1024, TIB = GIB * 1024;

/** Binary byte formatter (B/KiB/MiB/GiB/TiB), matching DA-dashboard convention. */
export function formatBytes(n: number | null | undefined, digits = 1): string {
  if (n == null || !Number.isFinite(n)) return "—";
  if (n < KIB) return `${Math.round(n)} B`;
  if (n < MIB) return `${(n / KIB).toFixed(digits)} KiB`;
  if (n < GIB) return `${(n / MIB).toFixed(digits)} MiB`;
  if (n < TIB) return `${(n / GIB).toFixed(digits)} GiB`;
  return `${(n / TIB).toFixed(digits)} TiB`;
}

/** Byte-rate formatter (…/s). */
export function formatBytesPerSec(n: number | null | undefined, digits = 1): string {
  if (n == null || !Number.isFinite(n)) return "—";
  // Sub-KiB/s rates are common (Avail) — show KiB/s with more precision.
  if (n < KIB) return `${(n / KIB).toFixed(2)} KiB/s`;
  return `${formatBytes(n, digits)}/s`;
}

export type RatePoint = { x: string; y: number };

/** Per-hour success-RATE (%) series from paired ok/total hourly counts.
 *  Use for a sparkline that must visualize the SAME quantity as a percentage
 *  headline, instead of plotting raw ok-counts — counts track volume (how many
 *  probes ran that hour), not the rate, so a count sparkline can move opposite
 *  to a % headline. Hours with a non-positive denominator are dropped.
 *  Shared by all four per-DA Activity panels (Retrieve / Reconstruct / …). */
export function ratePoints<T>(
  rows: readonly T[],
  hour: (r: T) => string,
  ok: (r: T) => number | null | undefined,
  total: (r: T) => number | null | undefined,
): RatePoint[] {
  const out: RatePoint[] = [];
  for (const r of rows) {
    const o = Number(ok(r));
    const d = Number(total(r));
    if (Number.isFinite(o) && Number.isFinite(d) && d > 0) {
      out.push({ x: hour(r), y: (o / d) * 100 });
    }
  }
  return out;
}
