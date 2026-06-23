/**
 * 5-axis evaluation system — single source of truth.
 *
 * Handoff §2: the 5 axes BONDA uses to compare DA layers. The order in
 * AXES is the canonical "01..05" display order (used in AxisBreakdown);
 * RADAR_ORDER is the pentagon vertex order (visual only, clockwise from 12).
 *
 * Scoring scale is 1–3 stars (handoff §2). Risk bands map deterministically:
 *   3 → LOW   (green)  ★★★
 *   2 → MOD   (amber)  ★★
 *   1 → HIGH  (red)    ★
 *   null → NOT MEASURED (neutral hatch) — used for Celestia/Avail until the
 *          methodology PR lands.
 *
 * Star numbers come from the GitBook 5-axis model (methodology/scoring.md):
 * rawScore = baseline − Σ(ImpactWeight × LikelihoodFactor), collapsed
 * into a 0–5 star presentation via min(5, (floor(rawScore) + 1) / 2).
 */

export type AxisId =
  | "decentralization"
  | "verifiability"
  | "liveness"
  | "cost"
  | "retrievability";

export type AxisDef = {
  id: AxisId;
  num: string; // "01".."05"
  label: string;
  ask: string;
  ifFails: string;
};

export const SCALE_MAX = 5 as const;

/** Canonical 01..05 display order (AxisBreakdown rows). */
export const AXES: readonly AxisDef[] = [
  {
    id: "decentralization",
    num: "01",
    label: "Decentralization",
    ask: "Is the DA layer decentralized enough to resist capture?",
    ifFails: "A small colluding group can censor data, capture governance, or push through upgrades on its own.",
  },
  {
    id: "verifiability",
    num: "02",
    label: "Verifiability",
    ask: "Can users independently confirm the data is intact?",
    ifFails: "Users have to take availability claims on trust, and data that was never published can still be confirmed.",
  },
  {
    id: "liveness",
    num: "03",
    label: "Liveness",
    ask: "Do blob transactions land in blocks on time?",
    ifFails: "The service stops accepting or serving data, so rollups stall and user transactions wait.",
  },
  {
    id: "cost",
    num: "04",
    label: "Scalability",
    ask: "Does it deliver the throughput, unit cost, and latency rollups need?",
    ifFails: "The layer cannot keep up with rollup demand, so posting slows, unit costs climb, and confirmations lag.",
  },
  {
    id: "retrievability",
    num: "05",
    label: "Retrievability",
    ask: "Can blob data be reliably retrieved before it expires?",
    ifFails: "Rollups cannot get their data back, so state derivation and fraud proofs stop working.",
  },
] as const;

/** Pentagon vertex order, clockwise from 12 o'clock. Visual only. */
export const RADAR_ORDER: readonly AxisId[] = [
  "decentralization",
  "verifiability",
  "liveness",
  "cost",
  "retrievability",
] as const;

export const RADAR_AXES: readonly AxisDef[] = RADAR_ORDER.map(
  (id) => AXES.find((a) => a.id === id)!,
);

// ---------------------------------------------------------------------------
// i18n helpers (PR #6 Phase 2d)
// ---------------------------------------------------------------------------
// The English `AXES` / `RADAR_AXES` exports above stay frozen — legacy
// components (EthereumReality.tsx, EigendaReality.tsx, anything that
// imports them outside next-intl scope) keep working without modification.
//
// Components rendered under the next-intl tree should call one of the
// two helpers below instead. They take a `t` function (either from
// `useTranslations()` in client components or `await getTranslations()`
// in server components) and return a fresh AxisDef[] with the label /
// ask / ifFails overridden by the active locale's messages JSON
// (`axes.<id>.{label,ask,ifFails}`).
//
// `num` and `id` never translate (they're identifiers); the helpers just
// graft the localized strings over the English defaults.
// ---------------------------------------------------------------------------

type Translator = (key: string) => string;

function localizeAxis(t: Translator, axis: AxisDef): AxisDef {
  return {
    ...axis,
    label: t(`axes.${axis.id}.label`),
    ask: t(`axes.${axis.id}.ask`),
    ifFails: t(`axes.${axis.id}.ifFails`),
  };
}

/** Localized AXES (01..05 display order) for AxisBreakdown rows. */
export function localizeAxes(t: Translator): readonly AxisDef[] {
  return AXES.map((a) => localizeAxis(t, a));
}

/** Localized RADAR_AXES (pentagon vertex order) for <Radar axes={...} />. */
export function localizeRadarAxes(t: Translator): readonly AxisDef[] {
  return RADAR_AXES.map((a) => localizeAxis(t, a));
}

export type RiskBandKey = "low" | "mod" | "high" | "none";

export type RiskBand = {
  key: RiskBandKey;
  label: string;
};

/**
 * Map a 1–3 star score (or null) to a risk band. Matches the prototype
 * `riskBand()` in design_handoff/prototype/data.js.
 *
 * Note we deliberately collapse the legacy `elev`/`crit` bands from
 * globals.css — this 5-axis signature uses 3 bands only (low/mod/high) per
 * handoff §2.
 */
export function riskBand(score: number | null | undefined): RiskBand {
  // 0–5 composite (Phase 2). 3-band display aligned with the drilldown's
  // riskLevel bands so top/bottom labels agree: green ≥4, amber ≥2, red <2.
  if (score == null) return { key: "none", label: "NOT MEASURED" };
  if (score >= 4) return { key: "low", label: "LOW" };
  if (score >= 2) return { key: "mod", label: "MODERATE" };
  return { key: "high", label: "HIGH" };
}

/** CSS variable name for a band's solid color (matches globals.css). */
export const BAND_COLOR_VAR: Record<RiskBandKey, string> = {
  low: "var(--risk-low)",
  mod: "var(--risk-mod)",
  high: "var(--risk-high)",
  none: "var(--risk-none)",
};
