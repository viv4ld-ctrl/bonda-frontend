/**
 * computeReality — 5-axis scores for a DA.
 *
 * Track 1 (structural): the axis band/radius come from `baselines.ts`
 *   (sub-property levels 0–3 → sum 0–9 → band 0–3). NO subtraction, NO
 *   Likelihood, NO vulnerability deduction. All 4 DAs are scored.
 * Track 3 (live): `metricScore` is an Active operational signal shown
 *   ALONGSIDE the band — it never moves the structural band.
 *
 * See design/dashboard-integration.md.
 */
import {
  EIGENDA_REALITY,
  ETHEREUM_REALITY,
  CELESTIA_REALITY,
  AVAIL_REALITY,
} from "@/lib/thresholds";
import type { ObservatorySourceSummary } from "@/lib/api";
import type { AxisId } from "@/lib/observatory/axes";
import type { DaId } from "@/lib/observatory/da-meta";
import { computeBaselines, type AxisBaseline } from "@/lib/observatory/baselines";

export type AxisScore = AxisBaseline & {
  /** Live Active-signal metric 0–5 (shown alongside; never in the structural band). */
  metricScore: number;
  /** One-line explanation of the live metric. */
  basis: string;
  /** Whether the live metric is static/structural. */
  staticMetric: boolean;
};

// ── Live metric helpers (Active signal — never folded into the band) ────────

function num(v: number | string | null | undefined): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function pctOf(n: number | null | undefined, d: number | null | undefined): number | null {
  return n != null && d != null && d !== 0 ? (n / d) * 100 : null;
}

function edaActiveMetric(
  axis: AxisId,
  s: ObservatorySourceSummary | null,
): { ms: number; basis: string; staticMetric: boolean } {
  const R = EIGENDA_REALITY;
  switch (axis) {
    case "retrievability": {
      const rate = s?.retrieval_success_rate_24h ?? null;
      if (rate == null) return { ms: 2.5, basis: "retrieval rate unavailable", staticMetric: false };
      const ms = rate >= R.retrieve_5 ? 5 : rate >= R.retrieve_4 ? 4 : rate >= R.retrieve_3 ? 3 : rate >= R.retrieve_2 ? 2 : 1;
      return { ms, basis: `24h relay retrieval ${rate.toFixed(2)}%`, staticMetric: false };
    }
    case "verifiability": {
      const kzgRate = pctOf(s?.integrity_passes_24h, s?.integrity_checks_24h);
      const avgSigning = num(s?.eigenda_avg_signing_pct);
      let kzgS = 2.5;
      if (kzgRate != null) kzgS = kzgRate >= R.kzg_5 ? 5 : kzgRate >= R.kzg_4 ? 4 : kzgRate >= R.kzg_3 ? 3 : 2;
      let sigS = 2.5;
      if (avgSigning != null) sigS = avgSigning >= R.signing_5 ? 5 : avgSigning >= R.signing_4 ? 4 : avgSigning >= R.signing_3 ? 3 : 2;
      return { ms: (kzgS + sigS) / 2, basis: `KZG ${kzgRate != null ? kzgRate.toFixed(1) + "%" : "—"} + signing ${avgSigning != null ? avgSigning.toFixed(1) + "%" : "—"}`, staticMetric: false };
    }
    case "liveness": {
      const inc = s?.active_incidents ?? 0;
      const relaySuccess = num(s?.eigenda_relay_success_rate);
      let score = R.liveness_baseline;
      if (inc > 0) score -= inc * R.liveness_incident_penalty;
      if (relaySuccess != null && relaySuccess < R.liveness_relay_warn) score -= 0.5;
      const ms = Math.max(1, Math.min(5, score));
      return { ms, basis: `baseline ${R.liveness_baseline}${inc > 0 ? ` − ${inc} incident(s)` : ""}${relaySuccess != null ? ` · relay ${relaySuccess.toFixed(1)}%` : ""}`, staticMetric: false };
    }
    case "decentralization": {
      const worst = num(s?.eigenda_worst_nakamoto_33);
      if (worst == null) return { ms: 2.5, basis: "Nakamoto unavailable", staticMetric: false };
      let base: number;
      if (worst <= R.decentral_nk_1) base = 1;
      else if (worst <= R.decentral_nk_1_5) base = 1.5;
      else if (worst <= R.decentral_nk_2) base = 2;
      else if (worst <= R.decentral_nk_3) base = 3;
      else base = 4;
      const ms = Math.max(0.5, Math.min(5, base - R.decentral_structural_penalty));
      return { ms, basis: `worst Nakamoto₃₃=${worst} − structural (1 disperser/relay)`, staticMetric: false };
    }
    case "cost":
      return { ms: R.cost_static, basis: "restaking-subsidized (static)", staticMetric: true };
  }
}

function ethActiveMetric(
  axis: AxisId,
  s: ObservatorySourceSummary | null,
): { ms: number; basis: string; staticMetric: boolean } {
  const R = ETHEREUM_REALITY;
  switch (axis) {
    case "retrievability": {
      const rate = s?.retrieval_success_rate_24h ?? null;
      if (rate == null) return { ms: 2.5, basis: "retrieval rate unavailable", staticMetric: false };
      const ms = rate >= R.retrieve_5 ? 5 : rate >= R.retrieve_4 ? 4 : rate >= R.retrieve_3 ? 3 : rate >= R.retrieve_2 ? 2 : 1;
      return { ms, basis: `24h retrieval ${rate.toFixed(2)}%`, staticMetric: false };
    }
    case "verifiability": {
      const kzgRate = pctOf(s?.integrity_passes_24h, s?.integrity_checks_24h);
      let kzgS = 2.5;
      if (kzgRate != null) kzgS = kzgRate >= R.kzg_5 ? 5 : kzgRate >= R.kzg_4 ? 4 : kzgRate >= R.kzg_3 ? 3 : 2;
      return { ms: kzgS, basis: `KZG ${kzgRate != null ? kzgRate.toFixed(1) + "%" : "—"} · PeerDAS active`, staticMetric: false };
    }
    case "liveness": {
      const inc = s?.active_incidents ?? 0;
      const ms = Math.max(1, Math.min(5, R.liveness_baseline - inc * R.liveness_incident_penalty));
      return { ms, basis: inc > 0 ? `baseline ${R.liveness_baseline} − ${inc} active incident(s)` : "no active incidents", staticMetric: false };
    }
    case "decentralization":
      return { ms: 5, basis: "~1M validators · PeerDAS · permissionless · 5 CL clients", staticMetric: true };
    case "cost":
      return { ms: R.cost_static, basis: "blob fees generally low (static)", staticMetric: true };
  }
}

function celActiveMetric(
  axis: AxisId,
): { ms: number; basis: string; staticMetric: boolean } {
  const R = CELESTIA_REALITY;
  switch (axis) {
    case "retrievability":
      return { ms: R.retrieve_static, basis: "DAS network + full-node retrieval (static)", staticMetric: true };
    case "verifiability":
      return { ms: R.verify_befp_removed_cap, basis: `DAS base ${R.verify_das_base} capped at ${R.verify_befp_removed_cap} (BEFP removed)`, staticMetric: true };
    case "liveness":
      return { ms: R.liveness_baseline, basis: `6s block time baseline ${R.liveness_baseline}`, staticMetric: true };
    case "decentralization":
      return { ms: 3, basis: "94 active validators · KYC concentration risk", staticMetric: true };
    case "cost":
      return { ms: R.cost_static, basis: "blob fees 10-100x cheaper than L1 (static)", staticMetric: true };
  }
}

function avlActiveMetric(
  axis: AxisId,
): { ms: number; basis: string; staticMetric: boolean } {
  const R = AVAIL_REALITY;
  switch (axis) {
    case "retrievability":
      return { ms: R.retrieve_static, basis: "DAS + full-node mesh (static)", staticMetric: true };
    case "verifiability":
      return { ms: R.verify_das_base, basis: `KZG + DAS base ${R.verify_das_base}`, staticMetric: true };
    case "liveness":
      return { ms: R.liveness_baseline, basis: `20s block time baseline ${R.liveness_baseline}`, staticMetric: true };
    case "decentralization":
      return { ms: R.decentral_static, basis: `105/1200 validators · Nakamoto ≈ 34 (static ${R.decentral_static})`, staticMetric: true };
    case "cost":
      return { ms: R.cost_static, basis: "KZG commitments scale cheaply (static)", staticMetric: true };
  }
}

// ── Public entry ────────────────────────────────────────────────────────────

export type RealityContext = {
  summary: ObservatorySourceSummary | null;
};

export function computeReality(da: DaId, ctx: RealityContext): AxisScore[] | null {
  const s = ctx.summary;
  let activeMetric: (axis: AxisId) => { ms: number; basis: string; staticMetric: boolean };
  switch (da) {
    case "eigenda":
      activeMetric = (a) => edaActiveMetric(a, s);
      break;
    case "ethereum":
      activeMetric = (a) => ethActiveMetric(a, s);
      break;
    case "celestia":
      activeMetric = celActiveMetric;
      break;
    case "avail":
      activeMetric = avlActiveMetric;
      break;
    default:
      return null;
  }
  // Structural band/radius come from baselines.ts (track 1); the live metric
  // is attached alongside (track 3) and never alters the band.
  return computeBaselines(da).map((b) => {
    const m = activeMetric(b.axisId);
    return { ...b, metricScore: m.ms, basis: m.basis, staticMetric: m.staticMetric };
  });
}
