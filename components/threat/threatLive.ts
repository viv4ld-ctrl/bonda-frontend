// =============================================================================
// Live signal join — maps a static threat (SID) to a current measured value
// derived from the same EigendaExtras the live dashboard already loads.
// Only threats with a defensible live correlate are mapped; others return null.
// =============================================================================
import type { EigendaExtras } from "@/components/EigendaLivenessSafety";
import type { LiveSignal, LiveState } from "@/lib/threat-model";

export type { LiveSignal, LiveState };

// EDA-06 — Dead Operators: signing stake vs EigenDA's documented quorum
// thresholds. confirmationThreshold = 55% (min stake to sign a valid DA cert),
// adversary/safety threshold = 33% (below this, safety is at risk).
// Source: docs.eigenda.xyz security model. (NOT generic BFT 2/3.)
const EIGENDA_CONFIRMATION_PCT = 55;
const EIGENDA_SAFETY_PCT = 33;

function signingBelowThreshold(extras: EigendaExtras): LiveSignal | null {
  const buckets = extras.signingTimeseries;
  if (!buckets || buckets.length === 0) return null;
  const sorted = buckets.slice().sort((a, b) => a.bucket.localeCompare(b.bucket));
  const latest = sorted[sorted.length - 1];
  const avg = latest.avg_signing_pct;
  const dips = sorted.filter(
    (b) => typeof b.min_signing_pct === "number" && b.min_signing_pct < EIGENDA_SAFETY_PCT
  ).length;
  const state: LiveState =
    typeof avg !== "number"
      ? "unknown"
      : avg >= EIGENDA_CONFIRMATION_PCT
        ? "good"
        : avg >= EIGENDA_SAFETY_PCT
          ? "warn"
          : "bad";
  return {
    label: "Signing stake now",
    value: typeof avg === "number" ? `${avg.toFixed(1)}%` : "—",
    state,
    note: `${dips}/${sorted.length} buckets dipped <33% (24h)`,
  };
}

// EDA-09 — stake concentration: how few operators control ≥33% of Q0
function q0Concentration(extras: EigendaExtras): LiveSignal | null {
  const nk = (extras.nakamoto ?? []).find((n) => n.quorum_id === 0);
  if (!nk) return null;
  const n33 = nk.nakamoto_33;
  const state: LiveState =
    n33 === null ? "unknown" : n33 <= 3 ? "bad" : n33 <= 5 ? "warn" : "good";
  return {
    label: "Q0 Nakamoto₃₃ now",
    value: n33 === null ? "—" : `${n33} ops ≥33%`,
    state,
    note:
      typeof nk.top_stake_pct === "number"
        ? `top operator ${nk.top_stake_pct.toFixed(1)}%`
        : undefined,
  };
}

const REGISTRY: Record<string, (e: EigendaExtras) => LiveSignal | null> = {
  "EDA-06": signingBelowThreshold,
  "EDA-09": q0Concentration,
};

export function liveSignalFor(sid: string, extras: EigendaExtras | null): LiveSignal | null {
  if (!extras) return null;
  const fn = REGISTRY[sid];
  return fn ? fn(extras) : null;
}

export const LIVE_LINKED_SIDS = Object.keys(REGISTRY);
