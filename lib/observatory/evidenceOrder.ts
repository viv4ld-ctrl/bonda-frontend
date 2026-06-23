// =============================================================================
// Canonical evidence ordering — so the SAME kind of evidence sits in the SAME
// position across all 4 DAs for a given question. The dashboard asks identical
// questions per DA but each DA answers with its own native evidence; without a
// shared order the "retrieve-now %" or "survival curve" lands at a different row
// per DA and you have to re-hunt when comparing. This only REORDERS the cards
// within a question — it never changes a card's data.
//
// Stable: a card that doesn't match a known slot keeps its relative order, so a
// mis-detection just leaves it in place rather than breaking anything. `empty`
// (not-measurable) cards always sink to the end of their question.
// =============================================================================
import type { Evidence } from "@/lib/observatory/eigendaEvidence";

export type QuestionId = "a1" | "a2" | "a3" | "t1" | "t2" | "t3";

// A "row" groups inner cards — rank it by its first child so the combo lands in
// the slot of what it leads with (e.g. a retrieve-success row → the retrieve slot).
function facet(c: Evidence): { kind: string; title: string; metric: string } {
  const anyc = c as { kind: string; title?: string; metric?: string; items?: Evidence[] };
  const inner = anyc.kind === "row" && anyc.items?.length ? anyc.items[0] : c;
  const i = inner as { kind: string; title?: string; metric?: string };
  return { kind: i.kind, title: (i.title ?? "").toLowerCase(), metric: (i.metric ?? "").toLowerCase() };
}

function rankOf(qid: QuestionId, c: Evidence): number {
  if (c.kind === "empty") return 89;
  const { kind, title: t, metric: m } = facet(c);
  if (kind === "kpi" && !t) return 0; // the question's headline summary KPI row
  switch (qid) {
    case "a1": // posting / demand
      if (/cost|fee|space|util/.test(t) || /fee/.test(m)) return 40;
      if (/bytes|payload/.test(t) || /bytes/.test(m)) return 20;
      if (/sharing|per slot|app-id/.test(t)) return 30;
      if (/demand|posted|organic/.test(t) || /demand/.test(m)) return 10;
      return 50; // status / dispersal-latency / other
    case "a2": // retrieve now & later
      if (/survival/.test(t)) return 30;
      if (/fail/.test(t)) return 40;
      if (/latency/.test(t)) return 20;
      if (/sampling|headroom|per-operator/.test(t)) return 50;
      if (/retriev|success/.test(t)) return 10;
      return 50;
    case "a3": // speed
      if (/settlement|inclusion|deadline|self-probe|decode/.test(t)) return 20;
      if (/propagation|latency|sampling|relay/.test(t)) return 10;
      return 50;
    case "t1": // decentralized
      if (/validator set/.test(t)) return 40;
      if (/proposer/.test(t)) return 35;
      if (/nakamoto/.test(t)) return 30;
      if (/author/.test(t)) return 25;
      if (/^top |top \w/.test(t)) return 20;
      if (kind === "donut" || /concentration|diversity/.test(t)) return 10;
      return 50;
    case "t2": // provable
      return t ? 10 : 0;
    case "t3": // broken its promise
      if (/reorg/.test(t)) return 30;
      if (/peers|lowest-signing|recent|slashing|downtime/.test(t)) return 20;
      return 10;
    default:
      return 50;
  }
}

/** Reorder a question's evidence into the canonical slot order (stable). */
export function orderEv(qid: QuestionId, cards: Evidence[]): Evidence[] {
  return cards
    .map((c, i) => [c, i] as const)
    .sort((a, b) => rankOf(qid, a[0]) - rankOf(qid, b[0]) || a[1] - b[1])
    .map(([c]) => c);
}
