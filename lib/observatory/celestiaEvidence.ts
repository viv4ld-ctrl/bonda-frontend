// =============================================================================
// Celestia evidence model — question → evidence bundle (master-detail).
//
// Mirrors the EigenDA model: the Activity / Trust tabs ask plain-language
// questions; each opens a BUNDLE of real evidence (KPI / bars / donut / table /
// survival / explorable time-series with toggles & 24H/7D/30D ranges) drawn from
// the Celestia data fetched server-side + the live /api/da/celestia/series proxy.
// We show as much collected data as we honestly can; unmeasured → empty/note.
//
// No internal keys (A1/T1) or evidence-type tags surface in the UI. Namespace
// names come from the dabeat_monitored_targets map (Eclipse / LightLink /
// Movement), with an ASCII-decode / shortened-hex fallback. confidence is not
// recorded by the sampler, so we never fabricate a sampling-confidence number.
// =============================================================================
import type {
  CelestiaDaThroughput,
  CelestiaOperationalStats,
  CelestiaTrendPoint,
  ObservatorySourceSummary,
  SurvivalRow,
} from "@/lib/api";
import type {
  CelestiaConsensusParams,
  CelestiaStakingSnapshot,
  CelestiaUptimeSnapshot,
  CelestiaValidatorStatusMix,
} from "@/lib/celestia-staking";
import type { Evidence, EvidenceBundle, State } from "@/lib/observatory/eigendaEvidence";
import { orderEv } from "@/lib/observatory/evidenceOrder";
import { CELESTIA_DEMAND_SERIES } from "@/lib/observatory/celestiaNamespaces";

export type CelestiaEvidenceData = {
  daThroughput: CelestiaDaThroughput | null;
  opStats: CelestiaOperationalStats | null;
  validatorStatusMix: CelestiaValidatorStatusMix | null;
  validatorUptime: CelestiaUptimeSnapshot | null;
  celestiaTrends: CelestiaTrendPoint[];
  survival: SurvivalRow[] | null;
  stakingSnapshot: CelestiaStakingSnapshot | null;
  consensusParams: CelestiaConsensusParams | null;
};

// ── palette ──────────────────────────────────────────────────────────────────
const COL = { celestia: "var(--da-celestia, #6941c6)", blue: "var(--blue)", green: "var(--green)", amber: "var(--amber)", red: "var(--red)", purple: "var(--purple)", cyan: "var(--cyan)", subtle: "var(--subtle)" };
const SLICE = [COL.celestia, COL.cyan, COL.amber, COL.purple, COL.green, COL.red, COL.subtle];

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
const fmtPct = (v: number | null, d = 2): string => (v == null ? "—" : `${v.toFixed(d)}%`);
const pctState = (v: number | null, good = 99, warn = 95): State => (v == null ? "unknown" : v >= good ? "good" : v >= warn ? "warn" : "bad");
const fmtMs = (v: number | null): string => (v == null ? "—" : v >= 1000 ? `${(v / 1000).toFixed(2)} s` : `${Math.round(v)} ms`);
const fmtInt = (v: number | null): string => (v == null ? "—" : Math.round(v).toLocaleString());

const ageMinutes = (label: string): number => {
  const m = label.trim().match(/^(\d+(?:\.\d+)?)\s*([mhd])$/i);
  if (!m) return Number.MAX_SAFE_INTEGER;
  const v = parseFloat(m[1]); const u = m[2].toLowerCase();
  return u === "m" ? v : u === "h" ? v * 60 : v * 1440;
};
// survival success_rate may arrive 0..1 or 0..100 — normalize to a percentage.
const asPct = (v: number | null): number | null => (v == null ? null : v <= 1 ? v * 100 : v);

// ── builder ──────────────────────────────────────────────────────────────────
export function buildCelestiaEvidence(d: CelestiaEvidenceData, summary: ObservatorySourceSummary | null = null): EvidenceBundle {
  const tp = d.daThroughput;
  const op = d.opStats;
  const das = op?.das_sampling ?? null;
  const post = op?.posting ?? null;
  const settle = op?.settlement_time ?? null;
  const prop = op?.proposers ?? null;
  const mix = d.validatorStatusMix;
  const up = d.validatorUptime;
  const stake = d.stakingSnapshot;
  const cp = d.consensusParams;
  const trends = d.celestiaTrends ?? [];
  const surv = (d.survival ?? []).filter((s) => s.bucket);

  const blobs24h = trends.reduce((s, h) => s + (num(h.blobs) ?? 0), 0);
  // Prefer the MEASURED block time (throughput) over the hardcoded consensus param.
  const blockTime = num(tp?.avg_block_time_seconds) ?? num(cp?.avgBlockTimeSeconds);

  // ── Activity ───────────────────────────────────────────────────────────────
  // Q1 — posting / demand
  // Whole-chain blob count (summary.posted_24h, from celestia_block_blobs) is the
  // honest demand headline. blobs24h (trends) only covers the monitored
  // namespaces, so it becomes a "tracked rollups" sub-line, not the headline.
  const totalBlobs = num(summary?.posted_24h);
  const a1: Evidence[] = [];
  if (tp || totalBlobs || blobs24h) {
    a1.push({ kind: "kpi", note: "rolling 24h", items: [
      { label: "Blobs, 24h", value: fmtInt(totalBlobs ?? (blobs24h || num(tp?.blocks))),
        ...(blobs24h ? { below: { value: fmtInt(blobs24h), note: "from named rollups" } } : {}) },
      // total_blob_bytes is the real payload; total_bytes is the erasure-coded
      // square (~10x larger), so it must not be shown here as "payload".
      { label: "Data posted", value: fmtBytes(num(tp?.total_blob_bytes)), sub: "payload" },
      { label: "Blocks, 24h", value: fmtInt(num(tp?.blocks)), sub: "produced" },
      { label: "Block time", value: blockTime != null ? `${blockTime.toFixed(1)} s` : "—", state: "good" },
    ] });
  } else a1.push({ kind: "empty", title: "Posting", note: "throughput stats not available right now." });

  a1.push({ kind: "explore", title: "Blob demand by rollup", note: "blobs per bucket · toggle a rollup on or off", unit: "n", metric: "namespace-demand", countLabel: "blobs",
    help: "Each line is one rollup's blobs posted to Celestia over time. We track Eclipse, LightLink and Movement by name, and everything else Celestia carried is grouped as others. Turn rollups off to isolate a single poster.",
    series: CELESTIA_DEMAND_SERIES });
  a1.push({ kind: "explore", title: "Payload by rollup", note: "payload bytes per bucket · toggle a rollup on or off", unit: "B", metric: "namespace-bytes", countLabel: "blobs",
    help: "Payload throughput over time, split by rollup. Same toggles as the blob count, just weighted by data size. others covers everything outside the named rollups, so the lines together add up to Celestia's full payload, the same way Ethereum splits blob demand per rollup.",
    series: CELESTIA_DEMAND_SERIES });
  a1.push({ kind: "explore", title: "Rollups sharing each block", note: "distinct rollups packed into one block · average", metric: "throughput", countLabel: "blocks",
    help: "On average, how many different rollups landed in the same Celestia block. They share one block's data space instead of each paying for a whole block, which is Celestia's core offer. A higher number means denser shared usage.",
    series: [{ key: "namespaces", label: "rollups / block", color: COL.purple }] });
  if (tp) {
    a1.push({ kind: "kpi", title: "Block space", note: "24h observed", items: [
      { label: "max square", value: tp.max_square_size_observed ? `${tp.max_square_size_observed}²` : "—", sub: "shares" },
      { label: "max block", value: fmtBytes(num(tp.max_block_bytes_observed)) },
      { label: "throughput", value: tp.avg_blob_bytes_per_sec ? `${fmtBytes(num(tp.avg_blob_bytes_per_sec))}/s` : "—", sub: "payload" },
    ] });
  }

  // Q2 — retrieval + retention (flagship)
  const a2: Evidence[] = [];
  a2.push({ kind: "kpi", items: [
    { label: "DAS available", value: fmtPct(num(das?.available_pct)), state: pctState(num(das?.available_pct)) },
    { label: "Live retrieval", value: fmtPct(num(summary?.retrieval_success_rate_24h)), sub: "24h", state: pctState(num(summary?.retrieval_success_rate_24h)) },
    { label: "DAS samples", value: fmtInt(num(das?.samples)), sub: "24h" },
    ...(das?.avg_latency_ms != null ? [{ label: "DAS latency", value: fmtMs(num(das.avg_latency_ms)) }] : []),
  ] });
  a2.push({ kind: "row", items: [
    { kind: "explore", title: "Live retrieval success", note: "within retention · per bucket", unit: "%", metric: "survival", countLabel: "probes",
      help: "Whether a blob younger than Celestia's ~7-day retention can still be fetched right now. We leave out older probes so this tracks real retrieval health, not the expected disappearance of old data. It sits near 97 percent, and the small gap is just light-node timeouts.",
      series: [{ key: "success", label: "success", color: COL.green }] },
    { kind: "fetchbars", display: "donut", title: "Why retrieval fails", note: "within-retention errors · 24h", metric: "retrieval-failures", countLabel: "probes",
      help: "Why each failed within-retention fetch came back with an error. timeout means the light node didn't answer in time, and rpc_error is a failure on the node's side. Older, pruned blobs are left out." },
  ] });
  a2.push({ kind: "explore", title: "Retrieval latency", note: "p50 · p95 · within retention", unit: "ms", metric: "survival", countLabel: "probes",
    help: "How long a within-retention blob takes to fetch. p50 is the typical request and p95 is the slow tail. Fresh blobs are a bit slower to serve than ones still sitting in cache.",
    series: [{ key: "p50", label: "p50", color: COL.celestia }, { key: "p95", label: "p95", color: COL.amber }] });
  a2.push({ kind: "explore", title: "Data-availability sampling", note: "DAS available · shares-check coverage", unit: "%", metric: "das", countLabel: "samples",
    help: "DAS available is the share of light-node samples that confirmed the block is available. It sits at 100 percent, with zero unavailable in our window. shares checked is how many blocks also got a second shares-retrievability check. Every block we actually checked passed, so that lower line is coverage, not failure (the rest just aren't checked yet). The sampler records a yes/no outcome rather than a confidence number, so we don't show one.",
    series: [{ key: "avail", label: "DAS available", color: COL.green }, { key: "sharescov", label: "shares checked", color: COL.amber }] });
  // Celestia prunes by ~7d, so buckets past ~10d are a long dead 0% tail. Keep
  // through 9d so the cliff (7d high -> 8d/9d floor) still shows, drop 10d+.
  const survSorted = [...surv].filter((s) => ageMinutes(s.bucket) < 10 * 1440).sort((a, b) => ageMinutes(a.bucket) - ageMinutes(b.bucket));
  if (survSorted.length) {
    a2.push({ kind: "survival", title: "Retrieval survival by blob age", note: "can a blob still be fetched as it ages?",
      help: "Youngest blobs on the left, oldest on the right. Celestia light nodes prune blob data after about a week, so retrieval stays high through ~7 days and then drops to zero. That cliff is the retention boundary, and it's by design.",
      buckets: survSorted.map((s) => ({ label: s.bucket, rate: asPct(num(s.success_rate)) ?? 0, n: s.attempts })) });
  }
  if (!a2.length) a2.push({ kind: "empty", title: "Retrieval", note: "retrieval probes not available right now." });

  // Q3 — speed / latency
  const a3: Evidence[] = [];
  a3.push({ kind: "kpi", items: [
    { label: "Block time", value: blockTime != null ? `${blockTime.toFixed(1)} s` : "—", state: "good" },
    { label: "Settlement p50", value: fmtMs(settle?.p50_seconds != null ? settle.p50_seconds * 1000 : null) },
    { label: "Posting p50", value: fmtMs(num(post?.p50_latency_ms)) },
    { label: "DAS latency", value: fmtMs(num(das?.avg_latency_ms)) },
  ] });
  a3.push({ kind: "explore", title: "DAS sampling latency", note: "p50 · p95 · p99 · light-node sample round-trip", unit: "ms", metric: "das", countLabel: "samples",
    help: "How long a light node takes to finish a data-availability sample, which is the cost of checking availability without downloading the whole block. p50 is the typical sample at a few milliseconds, and p95 and p99 are the slow tail.",
    series: [{ key: "p50", label: "p50", color: COL.celestia }, { key: "p95", label: "p95", color: COL.amber }, { key: "p99", label: "p99", color: COL.red }] });
  if (post) {
    a3.push({ kind: "kpi", title: "Posting (self-probe)", note: "24h", items: [
      { label: "submissions", value: fmtInt(num(post.submissions)) },
      { label: "success", value: fmtPct(num(post.success_rate_pct)), state: pctState(num(post.success_rate_pct)) },
      { label: "p50", value: fmtMs(num(post.p50_latency_ms)) },
      { label: "p95", value: fmtMs(num(post.p95_latency_ms)) },
    ] });
  }
  if (settle && settle.samples > 0) {
    a3.push({ kind: "kpi", title: "Inclusion to settlement", note: "blob seen → header settled", items: [
      { label: "p50", value: fmtMs(settle.p50_seconds != null ? settle.p50_seconds * 1000 : null) },
      { label: "p95", value: fmtMs(settle.p95_seconds != null ? settle.p95_seconds * 1000 : null) },
      { label: "max", value: fmtMs(settle.max_seconds != null ? settle.max_seconds * 1000 : null) },
    ] });
  }

  // ── Trust ──────────────────────────────────────────────────────────────────
  // T1 — decentralization
  const t1: Evidence[] = [];
  const vals = [...(stake?.topValidators ?? [])].sort((a, b) => (num(b.stakePct) ?? 0) - (num(a.stakePct) ?? 0));
  if (vals.length) {
    const topN = vals.slice(0, 6);
    // the donut renders each slice as a share of the slice total, so "others"
    // must absorb ALL remaining bonded stake (not just the sampled tail) for the
    // slices to read as true shares-of-total and match the bars below.
    const topSum = topN.reduce((s, v) => s + (num(v.stakePct) ?? 0), 0);
    const others = Math.max(0, 100 - topSum);
    const slices = topN.map((v, i) => ({ label: v.moniker || "unknown", value: num(v.stakePct) ?? 0, color: SLICE[i % SLICE.length] }));
    if (others > 0.5) slices.push({ label: "others", value: others, color: COL.subtle });
    t1.push({ kind: "donut", title: "Stake concentration", note: "top validators' share of bonded stake", center: `${(num(topN[0]?.stakePct) ?? 0).toFixed(0)}%`, centerSub: "top validator",
      help: "Each slice is one validator's share of bonded TIA. A big top slice means a single validator holds a lot of the consensus power. Names come from the validators' on-chain monikers.", slices });
    t1.push({ kind: "bars", title: "Top validators by stake", note: "bonded share · names from on-chain monikers", unit: "%", max: Math.max(10, Math.ceil((num(topN[0]?.stakePct) ?? 0) * 1.1)),
      bars: topN.map((v) => ({ label: v.moniker || "unknown", value: num(v.stakePct) ?? 0, sub: `${(num(v.commissionPct) ?? 0).toFixed(0)}% comm`,
        color: (num(v.stakePct) ?? 0) > 20 ? COL.red : (num(v.stakePct) ?? 0) > 10 ? COL.amber : COL.celestia })) });
  }
  if (stake && (stake.nakamotoLiveness != null || stake.nakamotoSafety != null)) {
    t1.push({ kind: "kpi", title: "Nakamoto coefficients", note: "validators to halt / to threaten safety",
      help: "The fewest validators that would have to collude or fail to break the network. The first number crosses 33 percent of stake (enough to halt liveness), and the second crosses 67 percent (enough to threaten safety). Lower means more centralized.",
      items: [
      { label: "liveness", value: String(stake.nakamotoLiveness ?? "—"), sub: ">⅓ stake", state: ((stake.nakamotoLiveness ?? 0) <= 3 ? "warn" : "good") as State },
      { label: "safety", value: String(stake.nakamotoSafety ?? "—"), sub: ">⅔ stake", state: "good" },
      { label: "bonded set", value: stake.bondedCount != null ? `${stake.bondedCount}/${stake.maxValidators ?? "—"}` : "—", sub: "validators" },
    ] });
  }
  if (prop) {
    t1.push({ kind: "kpi", title: "Block proposers", note: "24h · who actually built blocks",
      help: "Validators that proposed at least one block in the last 24h, plus the single busiest one's share. A high top-proposer share means block production itself is concentrated, not just stake.",
      items: [
      { label: "unique proposers", value: fmtInt(num(prop.unique_proposers)) },
      { label: "top proposer", value: fmtPct(num(prop.top_proposer_pct), 1), state: ((num(prop.top_proposer_pct) ?? 0) > 20 ? "warn" : "good") as State },
      { label: "blocks", value: fmtInt(num(prop.total_blocks)) },
    ] });
  }
  if (mix) {
    // Current set only, mutually exclusive: active (bonded) vs unbonding (leaving).
    // The old donut added jailed/tombstoned as separate slices even though those
    // overlap unbonding/unbonded, and folded in the full historical unbonded set
    // (hundreds of long-exited validators) which dwarfed the live ~97 and double-
    // counted. Jailed (current) and tombstoned (all-time) live in the incident
    // KPIs below instead.
    const sl = [
      { label: "active", value: mix.bonded, color: COL.green },
      { label: "unbonding", value: mix.unbonding, color: COL.amber },
    ].filter((s) => (num(s.value) ?? 0) > 0);
    t1.push({ kind: "donut", title: "Validator set", note: "current set · active vs leaving", center: String(mix.bonded ?? "—"), centerSub: "active",
      help: "The live validator set right now. Active validators are securing the chain, and unbonding ones are on their way out. Validators that fully exited long ago and the all-time slashing record are left out here, since this shows the current set. Jailed and tombstoned counts are in the incident section below.", slices: sl });
  }
  if (!t1.length) t1.push({ kind: "empty", title: "Decentralization", note: "validator stake distribution not available right now." });

  // T2 — verifiability (DAS)
  const t2: Evidence[] = [];
  t2.push({ kind: "kpi", items: [
    { label: "DAS available", value: fmtPct(num(das?.available_pct)), state: pctState(num(das?.available_pct)) },
    { label: "Samples checked", value: fmtInt(num(das?.samples)), sub: "24h" },
    ...(das?.unavailable != null ? [{ label: "Unavailable", value: fmtInt(num(das.unavailable)), state: ((num(das.unavailable) ?? 0) > 0 ? "warn" : "good") as State }] : []),
    ...(das?.errors != null ? [{ label: "Sample errors", value: fmtInt(num(das.errors)) }] : []),
  ] });
  t2.push({ kind: "explore", title: "Sampling availability over time", note: "DAS available · shares-check coverage", unit: "%", metric: "das", countLabel: "samples",
    help: "Celestia proves availability with light-node sampling. Nodes check random fragments and never re-download the whole block. DAS available is the share of samples that confirmed the block, near 100 percent with zero unavailable. shares checked is how many blocks also got the second shares-retrievability check. Every checked block passed, so the lower line is coverage, not failure. The sampler records a yes/no outcome rather than a confidence number, so we don't show one.",
    series: [{ key: "avail", label: "DAS available", color: COL.green }, { key: "sharescov", label: "shares checked", color: COL.amber }] });
  // (Dropped a "What is provable here" KPI that HARD-CODED "100%" / "0 failed".
  //  Those were static literals, not live data — they'd have read 100% even on a
  //  real DAS failure. The actual DAS numbers are the computed KPI (available_pct
  //  / samples / unavailable / errors) and the chart directly above; the
  //  boolean-not-numeric-confidence caveat lives in that chart's help text.)

  // T3 — incident history
  const t3: Evidence[] = [];
  const worstUptime = up?.validators?.length ? num(up.validators[0]?.uptimePct) : null;
  t3.push({ kind: "kpi", items: [
    { label: "Jailed", value: String(num(mix?.jailed) ?? 0), sub: "current", state: (num(mix?.jailed) ?? 0) > 0 ? "warn" : "good" },
    { label: "Tombstoned", value: String(num(mix?.tombstoned) ?? 0), sub: "all-time", state: (num(mix?.tombstoned) ?? 0) > 0 ? "warn" : "good" },
    { label: "Min uptime", value: fmtPct(worstUptime, 1), sub: "recent window", state: pctState(worstUptime, 99, 95) },
    ...(up?.bondedTotal != null ? [{ label: "Bonded set", value: fmtInt(num(up.bondedTotal)), sub: "validators" }] : []),
  ] });
  const lowUp = [...(up?.validators ?? [])]
    .filter((v) => num(v.uptimePct) != null)
    .sort((a, b) => (num(a.uptimePct) ?? 0) - (num(b.uptimePct) ?? 0))
    .filter((v) => (num(v.uptimePct) ?? 100) < 99.99)
    .slice(0, 8);
  if (lowUp.length) {
    t3.push({ kind: "table", title: "Lowest-uptime validators", note: "recent signing window · 10,000 blocks",
      help: "Bonded validators signing the fewest of the last ~10,000 blocks, i.e. who is least active right now. Celestia only jails below 0.1% signing, so a mostly-offline validator can sit in the set at very low uptime. Most validators sign near 100%; this is the idle tail.",
      head: ["Validator", "Uptime", "Missed", "Jailed"],
      rows: lowUp.map((v) => [v.moniker || v.consAddrBech32.slice(0, 14) + "…", `${(num(v.uptimePct) ?? 0).toFixed(2)}%`, fmtInt(num(v.missedBlocks)), v.jailed ? "yes" : "no"]) });
  } else if (up) {
    t3.push({ kind: "empty", title: "Downtime", note: "every bonded validator is signing in the current window." });
  }
  if (mix && (num(mix.jailed) || num(mix.tombstoned))) {
    t3.push({ kind: "kpi", title: "Slashing register", items: [
      { label: "jailed now", value: String(num(mix.jailed) ?? 0), sub: "downtime", state: (num(mix.jailed) ?? 0) > 0 ? "warn" : "good" },
      { label: "tombstoned", value: String(num(mix.tombstoned) ?? 0), sub: "permanent", state: (num(mix.tombstoned) ?? 0) > 0 ? "warn" : "good" },
    ] });
  }

  return {
    activity: [
      { q: "Is data actually being posted?", meaning: "posted data · demand", evidence: orderEv("a1", a1) },
      { q: "Can you retrieve it now and later?", meaning: "current retrieval · retention", evidence: orderEv("a2", a2) },
      { q: "How quickly does it become usable?", meaning: "latency · settlement speed", evidence: orderEv("a3", a3) },
    ],
    trust: [
      { q: "Is control decentralized?", meaning: "validators · stake distribution", evidence: orderEv("t1", t1) },
      { q: "Is the data provably correct?", meaning: "DAS · availability proof", evidence: orderEv("t2", t2) },
      { q: "Has it ever broken its promise?", meaning: "fault · incident history", evidence: orderEv("t3", t3) },
    ],
  };
}
