// =============================================================================
// Avail evidence model — question → evidence bundle (master-detail).
//
// Mirrors the EigenDA / Celestia model, adapted to what Avail's data actually
// exposes (verified against the raw tables):
//   - per-app_id byte attribution is empty → demand is AGGREGATE, no per-rollup
//     split (unlike Celestia / Ethereum).
//   - DAS records a numeric confidence (~99.9%), the value Avail's light client
//     reports — richer than Celestia, which records only a boolean.
//   - retrieval survives at ~100% across every probed age → NO retention cliff
//     in our window (Avail keeps blob data; the dataset is small / testnet).
//   - block headers carry no proposer, so "who builds blocks" uses per-validator
//     authored-block counts instead of a proposer address.
// We surface as much real data as we honestly can; unmeasured → empty/note.
// =============================================================================
import type { AvailExtras } from "@/app/da/[da]/page";
import type { ObservatorySourceSummary, SurvivalRow } from "@/lib/api";
import type { Evidence, EvidenceBundle, State } from "@/lib/observatory/eigendaEvidence";
import { orderEv } from "@/lib/observatory/evidenceOrder";

// ── palette ──────────────────────────────────────────────────────────────────
const COL = { avail: "var(--da-avail, #0891b2)", blue: "var(--blue)", green: "var(--green)", amber: "var(--amber)", red: "var(--red)", purple: "var(--purple)", cyan: "var(--cyan)", subtle: "var(--subtle)" };
const SLICE = [COL.avail, COL.cyan, COL.amber, COL.purple, COL.green, COL.red, COL.subtle];

// ── formatting ─────────────────────────────────────────────────────────────
const num = (v: unknown): number | null => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);
const KIB = 1024, MIB = KIB * 1024, GIB = MIB * 1024;
function fmtBytes(n: number | null): string {
  if (n == null) return "—";
  if (n < KIB) return `${Math.round(n)} B`;
  if (n < MIB) return `${(n / KIB).toFixed(1)} KiB`;
  if (n < GIB) return `${(n / MIB).toFixed(1)} MiB`;
  return `${(n / GIB).toFixed(2)} GiB`;
}
const PLANCK = 1e18;
function fmtAvail(planck: string | number | null | undefined): string {
  const p = num(planck);
  if (p == null) return "—";
  const a = p / PLANCK;
  if (a >= 1e9) return `${(a / 1e9).toFixed(1)}B`;
  if (a >= 1e6) return `${(a / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `${(a / 1e3).toFixed(1)}K`;
  return a.toFixed(0);
}
const fmtPct = (v: number | null, d = 2): string => (v == null ? "—" : `${v.toFixed(d)}%`);
const pctState = (v: number | null, good = 99, warn = 95): State => (v == null ? "unknown" : v >= good ? "good" : v >= warn ? "warn" : "bad");
const fmtMs = (v: number | null): string => (v == null ? "—" : v >= 1000 ? `${(v / 1000).toFixed(2)} s` : `${Math.round(v)} ms`);
const fmtSec = (v: number | null): string => (v == null ? "—" : v >= 60 ? `${Math.floor(v / 60)}m ${Math.round(v % 60)}s` : `${v.toFixed(1)} s`);
const fmtInt = (v: number | null): string => (v == null ? "—" : Math.round(v).toLocaleString());
const ageMinutes = (label: string): number => {
  const m = label.trim().match(/^(\d+(?:\.\d+)?)\s*([mhd])$/i);
  if (!m) return Number.MAX_SAFE_INTEGER;
  const v = parseFloat(m[1]); const u = m[2].toLowerCase();
  return u === "m" ? v : u === "h" ? v * 60 : v * 1440;
};
const asPct = (v: number | null): number | null => (v == null ? null : v <= 1 ? v * 100 : v);
function shortAddr(a: string): string { return a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-5)}` : a; }

// ── builder ──────────────────────────────────────────────────────────────────
export function buildAvailEvidence(x: AvailExtras | null, survival: SurvivalRow[] | null, srcSummary: ObservatorySourceSummary | null = null): EvidenceBundle {
  const trends = x?.trends ?? [];
  const net = x?.networkStats ?? null;
  const era = x?.eraInfo?.eras?.[0] ?? null;
  const live = x?.liveness ?? null;
  const dasc = x?.dasConfidence ?? null;
  const part = x?.validatorParticipation ?? null;
  const events = x?.chainEvents ?? null;
  const surv = (survival ?? []).filter((s) => s.bucket && s.source === "avail");

  // trends/overview source blob counts from the empty appid table (report 0);
  // blobTotals reads block_blobs, the only correct source.
  const blobs24h = num(x?.blobTotals?.blobs) ?? trends.reduce((s, h) => s + (num(h.blobs) ?? 0), 0);
  const bytes24h = num(x?.blobTotals?.bytes) ?? trends.reduce((s, h) => s + (num(h.bytes) ?? 0), 0);
  const blocks24h = num(x?.blobTotals?.blocks) ?? trends.reduce((s, h) => s + (num(h.blocks) ?? 0), 0);
  const maxApps = trends.reduce((m, h) => Math.max(m, num(h.apps) ?? 0), 0);
  const avgConf = num(dasc?.avg_24h) ?? (() => {
    const cs = trends.map((h) => num(h.avg_confidence)).filter((v): v is number => v != null);
    return cs.length ? cs.reduce((s, v) => s + v, 0) / cs.length : null;
  })();
  const blockTime = num(live?.block_time?.p50_seconds) ?? num(live?.spec?.target_block_time_seconds);
  const settle = live?.settlement_time ?? null;
  const finalityGap = net?.latest_block != null && net?.finalized_block != null ? net.latest_block - net.finalized_block : null;

  // ── Activity ───────────────────────────────────────────────────────────────
  // Q1 — posting / demand (aggregate only — no per-app byte attribution)
  const a1: Evidence[] = [];
  a1.push({ kind: "kpi", note: "rolling 24h", items: [
    { label: "Blobs, 24h", value: fmtInt(blobs24h) },
    { label: "Data posted", value: fmtBytes(bytes24h), sub: "payload" },
    { label: "Blocks, 24h", value: fmtInt(blocks24h), sub: "produced" },
    { label: "Block time", value: blockTime != null ? `${blockTime.toFixed(0)} s` : "—", state: "good" },
  ] });
  a1.push({ kind: "explore", title: "Blobs posted", note: "blobs per bucket · all app-ids", unit: "n", metric: "throughput", countLabel: "blocks",
    help: "Blobs posted to Avail over time, across every app-id. Avail is on its Turing testnet here, so volumes are small.",
    series: [{ key: "blobs", label: "blobs", color: COL.avail }] });
  a1.push({ kind: "explore", title: "Payload posted", note: "payload bytes per bucket · all app-ids", unit: "B", metric: "throughput", countLabel: "blocks",
    help: "Total payload bytes Avail carried in each time bucket. The node doesn't break bytes down by app-id, so this stays a single total instead of being split per rollup the way Ethereum and Celestia are.",
    series: [{ key: "bytes", label: "bytes", color: COL.avail }] });
  a1.push({ kind: "explore", title: "App-ids sharing each block", note: "distinct app-ids per block · average", metric: "throughput", countLabel: "blocks",
    help: "On average, how many distinct app-ids landed in the same Avail block. Each rollup uses its own app-id, and they share one block's data space the same way Celestia rollups do.",
    series: [{ key: "apps", label: "app-ids / block", color: COL.purple }] });

  // Q2 — retrieval + retention (no cliff)
  const a2: Evidence[] = [];
  a2.push({ kind: "kpi", items: [
    { label: "DAS confidence", value: fmtPct(avgConf), state: pctState(avgConf) },
    { label: "Retrieval", value: fmtPct(num(srcSummary?.retrieval_success_rate_24h)), sub: "24h", state: pctState(num(srcSummary?.retrieval_success_rate_24h)) },
    { label: "Block time", value: blockTime != null ? `${blockTime.toFixed(0)} s` : "—" },
    ...(net?.active_validators != null ? [{ label: "Validators", value: fmtInt(num(net.active_validators)) }] : []),
  ] });
  a2.push({ kind: "explore", title: "Retrieval success", note: "blob fetched on demand · per bucket", unit: "%", metric: "survival", countLabel: "probes",
    help: "Whether a blob can be fetched from Avail right now. It sits at 100 percent across our window, since Avail kept every blob we probed, so there's no drop-off.",
    series: [{ key: "success", label: "success", color: COL.green }] });
  a2.push({ kind: "explore", title: "Retrieval latency", note: "p50 · p95 · fetch round-trip", unit: "ms", metric: "survival", countLabel: "probes",
    help: "How long a blob takes to fetch from Avail. p50 is the typical request and p95 is the slow tail, and both stay in the low tens of milliseconds.",
    series: [{ key: "p50", label: "p50", color: COL.avail }, { key: "p95", label: "p95", color: COL.amber }] });
  const survSorted = [...surv].sort((a, b) => ageMinutes(a.bucket) - ageMinutes(b.bucket));
  if (survSorted.length) {
    a2.push({ kind: "survival", title: "Retrieval survival by blob age", note: "can a blob still be fetched as it ages?",
      help: "Youngest blobs on the left, oldest on the right. Unlike Celestia's ~7-day prune or Ethereum's ~18-day blob expiry, Avail returned every blob we probed across the whole window. The line stays flat at 100 percent, so there's no retention cliff in what we measured.",
      buckets: survSorted.map((s) => ({ label: s.bucket, rate: asPct(num(s.success_rate)) ?? 0, n: s.attempts })) });
  }
  if (a2.length === 1) a2.push({ kind: "empty", title: "Retrieval", note: "retrieval probes not available right now." });

  // Q3 — speed / latency
  const a3: Evidence[] = [];
  a3.push({ kind: "kpi", items: [
    { label: "Block time", value: blockTime != null ? `${blockTime.toFixed(0)} s` : "—", state: "good" },
    { label: "Settlement p50", value: fmtSec(num(settle?.p50_seconds)) },
    { label: "Finality gap", value: finalityGap != null ? `${finalityGap} blk` : "—", sub: "live", state: ((finalityGap ?? 0) <= 3 ? "good" : "warn") as State },
    ...(net?.current_era != null ? [{ label: "Era", value: fmtInt(num(net.current_era)) }] : []),
  ] });
  a3.push({ kind: "explore", title: "DAS sampling latency", note: "p50 · p95 · p99 · light-client sample round-trip", unit: "ms", metric: "das", countLabel: "samples",
    help: "How long Avail's light client takes to finish a data-availability sample, which is the cost of checking availability without downloading the whole block. p50 is a few milliseconds and p99 is the slow tail.",
    series: [{ key: "p50", label: "p50", color: COL.avail }, { key: "p95", label: "p95", color: COL.amber }, { key: "p99", label: "p99", color: COL.red }] });
  if (settle && settle.samples > 0) {
    a3.push({ kind: "kpi", title: "Inclusion to settlement", note: "blob seen → finalized", items: [
      { label: "p50", value: fmtSec(num(settle.p50_seconds)) },
      { label: "p95", value: fmtSec(num(settle.p95_seconds)) },
      { label: "max", value: fmtSec(num(settle.max_seconds)) },
    ] });
  }

  // ── Trust ──────────────────────────────────────────────────────────────────
  // T1 — decentralization. Validator identity + per-validator stake come from
  // Subscan (validators.list, keyed by stash address); without SUBSCAN_API_KEY
  // that list is empty, so names fall back to shortened addresses and the
  // stake-concentration view is skipped. Block-authoring (substrate-RPC) needs
  // no key, so it always renders.
  const t1: Evidence[] = [];
  const vlist = x?.validators?.list ?? [];
  const nameByAddr = new Map<string, string>();
  for (const v of vlist) {
    const a = v.stash_account_display?.address; const d = v.stash_account_display?.display?.trim();
    if (a && d) nameByAddr.set(a, d);
  }
  const vname = (addr: string): string => nameByAddr.get(addr) ?? shortAddr(addr);
  const stakeRows = vlist
    .map((v) => ({
      name: v.stash_account_display?.display?.trim() || shortAddr(v.stash_account_display?.address ?? ""),
      avail: (num(v.bonded_total) ?? 0) / PLANCK,
      comm: num(v.validator_prefs_value) != null ? num(v.validator_prefs_value)! / 1e7 : null,
    }))
    .filter((r) => r.avail > 0)
    .sort((a, b) => b.avail - a.avail);
  const stakeTotal = stakeRows.reduce((s, r) => s + r.avail, 0);

  t1.push({ kind: "kpi", items: [
    { label: "Validators", value: fmtInt(num(net?.active_validators) ?? num(era?.validator_count)), sub: "active set" },
    ...(era?.total_stake_planck != null ? [{ label: "Total stake", value: `${fmtAvail(era.total_stake_planck)} AVAIL` }] : []),
    ...(net?.current_era != null ? [{ label: "Era", value: fmtInt(num(net.current_era)) }] : []),
  ] });

  // stake concentration — the canonical decentralization view (Subscan-sourced)
  if (stakeRows.length && stakeTotal > 0) {
    const topN = stakeRows.slice(0, 6);
    const topSum = topN.reduce((s, r) => s + r.avail, 0);
    const others = Math.max(0, stakeTotal - topSum);
    const slices = topN.map((r, i) => ({ label: r.name, value: r.avail, color: SLICE[i % SLICE.length] }));
    if (others > 0) slices.push({ label: "others", value: others, color: COL.subtle });
    t1.push({ kind: "donut", title: "Stake concentration", note: "top validators' share of bonded stake", center: `${(topN[0].avail / stakeTotal * 100).toFixed(0)}%`, centerSub: "top validator",
      help: "Each slice is one validator's share of bonded AVAIL. A big top slice means a single validator holds a lot of the consensus power. Names come from the validators' on-chain Subscan identities.",
      slices });
    t1.push({ kind: "bars", title: "Top validators by stake", note: "bonded share · names from on-chain identity", unit: "%", max: Math.max(5, Math.ceil(topN[0].avail / stakeTotal * 110)),
      bars: topN.map((r) => ({ label: r.name, value: r.avail / stakeTotal * 100, sub: r.comm != null ? `${r.comm.toFixed(0)}% comm` : undefined,
        color: (r.avail / stakeTotal * 100) > 15 ? COL.amber : COL.avail })) });
  }

  // block-authoring concentration — substrate-RPC sourced, no key needed
  const authors = [...(part?.validators ?? [])].sort((a, b) => (num(b.authored_blocks_total) ?? 0) - (num(a.authored_blocks_total) ?? 0));
  const authTotal = authors.reduce((s, v) => s + (num(v.authored_blocks_total) ?? 0), 0);
  if (authors.length && authTotal > 0) {
    const topN = authors.slice(0, 6);
    const topSum = topN.reduce((s, v) => s + (num(v.authored_blocks_total) ?? 0), 0);
    const others = Math.max(0, authTotal - topSum);
    const slices = topN.map((v, i) => ({ label: vname(v.validator_address), value: num(v.authored_blocks_total) ?? 0, color: SLICE[i % SLICE.length] }));
    if (others > 0) slices.push({ label: "others", value: others, color: COL.subtle });
    const topPct = (num(topN[0]?.authored_blocks_total) ?? 0) / authTotal * 100;
    t1.push({ kind: "donut", title: "Block-authoring concentration", note: "share of blocks authored · this window", center: `${topPct.toFixed(0)}%`, centerSub: "top author",
      help: "Avail block headers don't record a proposer, so the closest 'who builds blocks' signal is how many blocks each validator authored. A small top slice with a large others means authoring is spread across the validator set. Names come from on-chain Subscan identities where they're set, otherwise a shortened address.",
      slices });
    if (!stakeRows.length) {
      t1.push({ kind: "bars", title: "Top block authors", note: "blocks authored · this window", unit: "n", max: Math.max(1, (num(topN[0]?.authored_blocks_total) ?? 0)),
        bars: topN.map((v) => ({ label: vname(v.validator_address), value: num(v.authored_blocks_total) ?? 0, sub: `${((num(v.authored_blocks_total) ?? 0) / authTotal * 100).toFixed(1)}%`,
          color: ((num(v.authored_blocks_total) ?? 0) / authTotal * 100) > 10 ? COL.amber : COL.avail })) });
    }
  }
  if (!stakeRows.length) {
    t1.push({ kind: "empty", title: "Validator identities", note: "Names and per-validator stake come from Subscan. Without a Subscan API key set here, validators show up by address instead. Block-authoring comes straight from the chain, so it needs no key." });
  }
  if (!stakeRows.length && (!authors.length || authTotal === 0)) {
    t1.push({ kind: "empty", title: "Decentralization", note: "validator distribution data is not available right now." });
  }

  // T2 — verifiability (DAS confidence — Avail records a numeric value)
  const t2: Evidence[] = [];
  const failedBlocks = dasc?.failed_blocks?.length ?? null;
  t2.push({ kind: "kpi", items: [
    { label: "DAS confidence", value: fmtPct(avgConf), sub: "24h avg", state: pctState(avgConf) },
    ...(failedBlocks != null ? [{ label: "Failed blocks", value: fmtInt(failedBlocks), sub: "24h", state: ((failedBlocks ?? 0) > 0 ? "warn" : "good") as State }] : []),
    { label: "Block time", value: blockTime != null ? `${blockTime.toFixed(0)} s` : "—" },
  ] });
  // (DAS confidence over time was removed — Avail's confidence is a fixed
  // sampling target ~1−2⁻¹⁰ = 99.9%, identical for every sampled block, so a
  // time-series of it was a flat, uninformative line that read as misleading.
  // It lives in the KPI above instead.)
  t2.push({ kind: "kpi", title: "What is provable here", items: [
    { label: "Availability", value: "sampled", sub: "light-client DAS" },
    { label: "Confidence value", value: avgConf != null ? fmtPct(avgConf) : "recorded", sub: "numeric, per block" },
  ], note: "honest scope" });

  // T3 — incident history (chilled / offline validators, fraud)
  const t3: Evidence[] = [];
  const summary = events?.summary ?? [];
  const sumOf = (re: RegExp) => summary.filter((s) => re.test(`${s.module}.${s.event}`)).reduce((n, s) => n + (num(s.n) ?? 0), 0);
  const chilled = sumOf(/chilled/i);
  const offline = sumOf(/offline/i);
  const slashed = sumOf(/slash/i);
  t3.push({ kind: "kpi", items: [
    { label: "Chilled", value: fmtInt(chilled), sub: "removed for inactivity", state: chilled > 0 ? "warn" : "good" },
    { label: "Offline", value: fmtInt(offline), sub: "missed heartbeat", state: offline > 0 ? "warn" : "good" },
    { label: "Slashed", value: fmtInt(slashed), sub: "penalized", state: slashed > 0 ? "bad" : "good" },
    { label: "Finality gap", value: finalityGap != null ? `${finalityGap} blk` : "—", sub: "live", state: ((finalityGap ?? 0) <= 3 ? "good" : "warn") as State },
  ] });
  if (summary.length) {
    t3.push({ kind: "bars", title: "Incident summary", note: "on-chain staking events · window", unit: "n", max: Math.max(1, ...summary.map((s) => num(s.n) ?? 0)),
      help: "On-chain events that flag validator trouble. Chilled means a validator was dropped from the active set for inactivity, SomeOffline means it missed its liveness heartbeat, and Slashed means it was financially penalized.",
      bars: summary.slice(0, 8).map((s) => ({ label: `${s.module}·${s.event}`, value: num(s.n) ?? 0, color: /slash/i.test(s.event) ? COL.red : COL.amber })) });
  }
  const evs = (events?.events ?? []).slice(0, 8);
  if (evs.length) {
    t3.push({ kind: "table", title: "Recent validator incidents", note: "from on-chain staking events",
      head: ["Event", "Validator", "Block"],
      rows: evs.map((e) => {
        // Chilled/staking events leave validator_address null; the stash sits in raw_data.attributes.
        const addr = e.validator_address ?? (e.raw_data as { attributes?: { stash?: string } } | null)?.attributes?.stash ?? null;
        return [`${e.module}·${e.event}`, addr ? shortAddr(String(addr)) : "—", fmtInt(num(e.block_num))];
      }) });
  } else if (!summary.length) {
    t3.push({ kind: "empty", title: "Incidents", note: "no validator staking incidents recorded in the window." });
  }

  return {
    activity: [
      { q: "Is data actually being posted?", meaning: "posted data · demand", evidence: orderEv("a1", a1) },
      { q: "Can you retrieve it now and later?", meaning: "current retrieval · retention", evidence: orderEv("a2", a2) },
      { q: "How quickly does it become usable?", meaning: "latency · settlement speed", evidence: orderEv("a3", a3) },
    ],
    trust: [
      { q: "Is control decentralized?", meaning: "validators · authoring distribution", evidence: orderEv("t1", t1) },
      { q: "Is the data provably correct?", meaning: "DAS · confidence proof", evidence: orderEv("t2", t2) },
      { q: "Has it ever broken its promise?", meaning: "fault · incident history", evidence: orderEv("t3", t3) },
    ],
  };
}
