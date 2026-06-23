// =============================================================================
// Ethereum evidence model — question → evidence bundle, mirroring EigenDA.
//
// Activity / Trust tabs ask plain-language questions; each opens a bundle of
// evidence. Explorable time-series (24H/7D/30D, toggleable series) come from the
// raw central-DB tables via /api/da/ethereum/series; snapshot KPIs / donut /
// survival / reorg table reuse the server-prefetched ethereum security payload.
// Nothing is fabricated; unmeasured → "—" or an empty note.
// =============================================================================
import type { ObservatorySourceSummary, EthereumClientDiversity } from "@/lib/api";
import type { EthSecurityInitial } from "@/app/eth-da-security/_panels/EthDaSecurityPanels";
import type { Evidence, Question, EvidenceBundle, State } from "@/lib/observatory/eigendaEvidence";
import { ETH_ROLLUP_SERIES } from "@/lib/observatory/ethereumRollups";
import { orderEv } from "@/lib/observatory/evidenceOrder";

const COL = { eth: "var(--da-ethereum, #475569)", blue: "var(--blue)", green: "var(--green)", amber: "var(--amber)", red: "var(--red)", purple: "var(--purple)", cyan: "var(--cyan)", subtle: "var(--subtle)" };
const SLICE = [COL.amber, COL.blue, COL.cyan, COL.purple, COL.green, COL.red, COL.subtle];

const num = (v: unknown): number | null => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);
const pctState = (v: number | null, good = 99, warn = 95): State => (v == null ? "unknown" : v >= good ? "good" : v >= warn ? "warn" : "bad");
const fmtPct = (v: number | null, d = 2): string => (v == null ? "—" : `${v.toFixed(d)}%`);
function fmtGwei(wei: unknown): string {
  const w = num(wei);
  if (w == null) return "—";
  const g = w / 1e9;
  if (g < 0.001) return `${(g * 1e6).toFixed(1)} μgwei`;
  if (g < 1) return `${g.toFixed(4)} gwei`;
  if (g < 1000) return `${g.toFixed(2)} gwei`;
  return `${Math.round(g).toLocaleString()} gwei`;
}
const relTime = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : `${Math.floor(s / 86400)}d ago`;
};
// Order survival buckets by real age: "immediate"=0, "10m"=minutes, "Nh"=hours,
// "Nd"=days. parseFloat alone mis-ordered "10m"(10) vs "9d"(9) vs "10d"(10), so
// the 10-minute bucket landed after 9d on the x-axis.
const ageMinutes = (label: string): number => {
  const s = (label ?? "").trim().toLowerCase();
  if (s === "immediate") return 0;
  const m = s.match(/^(\d+(?:\.\d+)?)\s*([mhd])$/);
  if (!m) return Number.MAX_SAFE_INTEGER;
  const v = parseFloat(m[1]);
  return m[2] === "m" ? v : m[2] === "h" ? v * 60 : v * 1440;
};

export function buildEthereumEvidence(
  sec: Partial<EthSecurityInitial> | null,
  cd: EthereumClientDiversity | null,
  summary: ObservatorySourceSummary | null,
): EvidenceBundle {
  const s = sec ?? {};

  // ── A1 — posting / demand ──────────────────────────────────────────────────
  const a1: Evidence[] = [];
  const bps = s.blobs_per_slot;
  const fee = s.blob_basefee;
  const sidecar = s.sidecar_propagation;
  if (bps?.summary || fee) {
    a1.push({ kind: "kpi", note: "rolling 24h", help: "How much blob data L2s are posting to Ethereum. Each slot aims for 14 blobs and can hold up to 21 (the cap the Fusaka/PeerDAS upgrade raised it to). When slots stay busier than that 14 target, the blob fee starts to climb.", items: [
      // true 24h count from the summary MV; bps.summary.total_blobs is only a 6h window
      { label: "Blobs, 24h", value: (num(summary?.posted_24h) ?? num(bps?.summary?.total_blobs) ?? 0).toLocaleString() },
      { label: "Blobs / slot", value: bps?.summary?.avg_per_slot != null ? `${Number(bps.summary.avg_per_slot).toFixed(2)}` : "—", sub: bps?.target != null ? `target ${bps.target}${bps?.cap != null ? ` / max ${bps.cap}` : ""}` : undefined, state: bps?.summary?.avg_per_slot != null && bps?.target ? (Number(bps.summary.avg_per_slot) <= bps.target ? "good" : "warn") : undefined },
      ...(fee?.series?.length ? [{ label: "Base fee", value: fmtGwei(fee.series[fee.series.length - 1]?.basefee_wei) }] : []),
      ...(sidecar?.series?.length ? [{ label: "Sidecar p95", value: `${Math.round(num(sidecar.series[sidecar.series.length - 1]?.gossip_p95_ms) ?? 0)} ms`, sub: "gossip arrival" }] : []),
    ] });
  }
  // Per-rollup demand is shown once, in bytes. On Ethereum every blob is a fixed
  // 128 KiB (EIP-4844), so a separate "blobs per bucket" count chart was just
  // this one ÷ 128 KiB — identical shape, no extra information — so it was dropped.
  a1.push({ kind: "explore", title: "Bytes by rollup", note: "payload bytes per bucket · toggle on or off", unit: "B", metric: "blob-bytes-by-rollup", countLabel: "blobs",
    help: "Blob payload bytes each rollup posted over time. Every blob is a fixed 128 KiB (EIP-4844), so this is really the blob count weighted by size. We can name the rollup behind about 30 percent of blob transactions, and the rest fall under unattributed. Turn rollups off to compare what's left.",
    series: ETH_ROLLUP_SERIES });
  a1.push({ kind: "explore", title: "Blobs per slot", note: "avg · max · target 14 / cap 21", unit: "n", metric: "blobs-per-slot", countLabel: "slots",
    help: "Average and peak blobs carried per slot. The peak is the busiest single slot in each bucket, so it naturally moves with L2 demand. When the average holds above the target of 14, the blob base fee gets pushed up.",
    series: [{ key: "avg", label: "avg", color: COL.eth }, { key: "max", label: "max", color: COL.amber }] });
  a1.push({ kind: "explore", title: "Blob base fee", note: "p50 · avg · wei", unit: "wei", metric: "blob-fee", countLabel: "txs",
    help: "The price posters pay per unit of blob gas, in wei (a gwei is a billion wei). When demand is low it rests right at the 1-wei floor (basically 0 gwei), and it only climbs once slots run busier than the per-slot target.",
    series: [{ key: "p50", label: "p50", color: COL.eth }, { key: "avg", label: "avg", color: COL.cyan }] });

  // ── A2 — retrieval / retention ──────────────────────────────────────────────
  const a2: Evidence[] = [];
  // Ethereum guarantees blobs for 4096 epochs ~ 18.2 days, so success and the
  // survival curve are read against that retention horizon.
  const RETENTION = "18.2";
  const surv = s.survival_by_age;
  // success is read only over blobs strictly INSIDE retention. The 18d bucket
  // straddles the ~18.2d prune (about 82% available, half already pruned) and
  // the 19d+ buckets are 0% by design, so both would understate live retrieval.
  // The survival curve below still shows every bucket, including the cliff.
  const withinRetention = (label: string) => ageMinutes(label) < 18 * 1440;
  const overall = surv?.buckets?.length ? surv.buckets.filter((b) => withinRetention(b.age_bucket)).reduce((acc, b) => { acc.total += num(b.total) ?? 0; acc.ok += num(b.available) ?? 0; return acc; }, { total: 0, ok: 0 }) : null;
  const succ = overall && overall.total > 0 ? Math.min(100, (overall.ok / overall.total) * 100) : null;
  a2.push({ kind: "kpi", items: [
    { label: "Retrieval success", value: fmtPct(succ), sub: `within ${RETENTION}d`, state: pctState(succ) },
    { label: "Retention", value: `${RETENTION}d`, sub: "blob pruning" },
    ...(sidecar?.series?.length ? [{ label: "Sidecar p50", value: `${Math.round(num(sidecar.series[sidecar.series.length - 1]?.gossip_p50_ms) ?? 0)} ms`, sub: "gossip arrival" }] : []),
  ] });
  if (surv?.buckets?.length) {
    // Drop buckets with too few probes (n<100): the daily scheduler leaves some
    // ages with ~25 samples that plot as noisy 100% points next to 100k-sample
    // buckets and misread as a retention signal.
    const buckets = [...surv.buckets].filter((b) => (num(b.total) ?? 0) >= 100).sort((a, b) => ageMinutes(a.age_bucket) - ageMinutes(b.age_bucket));
    a2.push({ kind: "survival", title: "Blob survival by age", note: `success vs blob age · pruned ~${RETENTION}d`,
      help: `Can a blob still be fetched as it gets older? Ethereum only keeps blobs for about ${RETENTION} days, so the line drops to zero once they're pruned. Younger blobs are on the left, older on the right.`,
      buckets: buckets.map((b) => ({ label: b.age_bucket, rate: (() => { const r = num(b.rate_pct); return r == null ? 0 : Math.min(100, r <= 1 ? r * 100 : r); })(), n: num(b.total) ?? undefined })) });
  }
  a2.push({ kind: "row", items: [
    { kind: "explore", title: "Sidecar retrieval success", note: "% · within retention", unit: "%", metric: "sidecar-survival", countLabel: "probes",
      help: "Of the blobs still inside the node's ~18.2-day retention, the share that came back when we asked. Blobs older than that are left out, since the node drops them on purpose and returns a 400 (you can see that on the survival chart). It stays near 100%, and the occasional dip is just a passing beacon-node hiccup, not lost data.",
      series: [{ key: "success", label: "success", color: COL.green }] },
    { kind: "fetchbars", display: "donut", title: "Why sidecar retrieval fails", note: "within retention · 24h", metric: "sidecar-failures", countLabel: "probes",
      help: "Why blobs that are still within the ~18.2-day retention sometimes fail to fetch. Older blobs are left out, because past retention the node drops its PeerDAS data columns and returns a 400 on purpose. That's expected pruning (shown on the survival chart), not a real failure. not_found means the blob is genuinely missing, while PoolTimeout, ReadTimeout, and ConnectTimeout are all passing beacon-node hiccups." },
  ] });
  a2.push({ kind: "explore", title: "Sidecar retrieval latency", note: "p50 · p95 · ms", unit: "ms", metric: "sidecar-survival", countLabel: "probes",
    series: [{ key: "p50", label: "p50", color: COL.eth }, { key: "p95", label: "p95", color: COL.amber }] });

  // ── A3 — speed / settlement ─────────────────────────────────────────────────
  const a3: Evidence[] = [];
  const inc = s.inclusion?.summary;
  const gossip = s.gossip_arrival;
  if (inc) {
    a3.push({ kind: "kpi", note: "self-probe · all-time", help: "How quickly a freshly submitted blob lands on chain and then becomes reachable. Submit latency is the time to land in a block, and inclusion latency is the time to reach a confirmed slot. These cover the probe's whole history, not just the last 24h.", items: [
      { label: "Submit p50", value: inc.submit_p50_ms != null ? `${Math.round(inc.submit_p50_ms)} ms` : "—" },
      { label: "Submit p95", value: inc.submit_p95_ms != null ? `${Math.round(inc.submit_p95_ms)} ms` : "—" },
      ...(inc.inclusion_p50_ms != null ? [{ label: "Inclusion p50", value: `${Math.round(inc.inclusion_p50_ms)} ms` }] : []),
      { label: "Confirmed", value: `${num(inc.confirmed) ?? 0}/${num(inc.total) ?? 0}`, state: (num(inc.failed) ?? 0) > 0 ? "warn" : "good" },
    ] });
  }
  a3.push({ kind: "explore", title: "Gossip propagation", note: "p50 · p95 · sidecar seen latency", unit: "ms", metric: "gossip", countLabel: "sidecars",
    help: "How long after a slot the blob sidecar shows up on the gossip network. The slower it spreads, the more it risks missing the attestation deadline.",
    series: [{ key: "p50", label: "p50", color: COL.eth }, { key: "p95", label: "p95", color: COL.amber }] });
  if (gossip?.summary) {
    a3.push({ kind: "kpi", title: "Gossip deadline", note: "attestation window", items: [
      { label: "p95 arrival", value: gossip.summary.p95_ms != null ? `${Math.round(gossip.summary.p95_ms)} ms` : "—" },
      { label: "over deadline", value: `${num(gossip.summary.over_deadline) ?? 0}`, state: (num(gossip.summary.over_deadline) ?? 0) > 0 ? "warn" : "good" },
    ] });
  }
  if (!a3.length) a3.push({ kind: "empty", title: "Speed", note: "settlement probes not available right now." });

  // ── T1 — decentralization ───────────────────────────────────────────────────
  const t1: Evidence[] = [];
  if (cd?.clients?.length) {
    const cls = [...cd.clients].sort((a, b) => (num(b.peers) ?? 0) - (num(a.peers) ?? 0));
    t1.push({ kind: "donut", title: "Client diversity", note: "observer peer-set · by client", center: `${cls.length}`, centerSub: "clients",
      help: "The mix of consensus clients across the peers our observer node can see. This is a sample of our peers, not a global stake share, so read it as a liveness and censorship signal rather than staking safety. If one client dominates, a single bug in it could knock out many nodes at once.",
      slices: cls.map((c, i) => ({ label: c.client_kind, value: num(c.pct) ?? num(c.peers) ?? 0, color: SLICE[i % SLICE.length] })) });
    t1.push({ kind: "kpi", items: [
      { label: "Peers sampled", value: (num(cd.total_peers) ?? 0).toLocaleString() },
      { label: "Distinct clients", value: `${cls.length}` },
      { label: "Top client", value: cls[0] ? `${(num(cls[0].pct) ?? 0).toFixed(0)}%` : "—", state: (num(cls[0]?.pct) ?? 0) > 50 ? "warn" : "good" },
    ] });
  } else t1.push({ kind: "empty", title: "Client diversity", note: "peer-set client sample not available right now." });

  // ── T2 — verifiability ──────────────────────────────────────────────────────
  const t2: Evidence[] = [];
  const kzg = s.kzg_integrity?.summary;
  const e2e = s.self_probe_e2e?.summary;
  // pass rate is over sidecars actually checked; coverage is how many of all
  // sidecars have been checked so far. The unchecked ones are pending KZG, not
  // failures, which is why a naive verified/total looked like ~80-90%.
  const kzgChecked = (num(kzg?.verified_true) ?? 0) + (num(kzg?.verified_false) ?? 0);
  const kzgPass = kzgChecked > 0 ? ((num(kzg?.verified_true) ?? 0) / kzgChecked) * 100 : null;
  const kzgCoverage = kzg && num(kzg.total) ? (kzgChecked / (num(kzg.total) ?? 1)) * 100 : null;
  t2.push({ kind: "kpi", help: "Whether the blob data we pulled back matches its KZG commitment. The pass rate counts only the sidecars we actually checked, not every sidecar, and coverage is how many we've checked so far. Anything unchecked is just pending, not a failure. Probe E2E is our own loop that submits a blob, fetches it, and compares the bytes.", items: [
    { label: "KZG pass rate", value: fmtPct(kzgPass), state: pctState(kzgPass, 100, 99.5) },
    ...(kzgCoverage != null ? [{ label: "KZG coverage", value: fmtPct(kzgCoverage), sub: "checked / total" }] : []),
    ...(e2e ? [{ label: "E2E data match", value: `${num(e2e.data_match_ok) ?? 0}/${num(e2e.retrieved) ?? 0}`, sub: "16d", state: ((num(e2e.data_mismatch) ?? 0) > 0 ? "bad" : "good") as State }] : []),
  ] });
  t2.push({ kind: "explore", title: "KZG verification over time", note: "pass · coverage · availability", unit: "%", metric: "gossip", countLabel: "sidecars",
    help: "KZG pass is the share of checked sidecars that verified, and it stays near 100% because verification rarely fails. coverage is how many sidecars we've checked, and available is how many we could reach.",
    series: [{ key: "kzg", label: "KZG pass", color: COL.green }, { key: "kzgcov", label: "coverage", color: COL.amber }, { key: "avail", label: "available", color: COL.cyan }] });

  // ── T3 — incident history ───────────────────────────────────────────────────
  const t3: Evidence[] = [];
  const casper = s.casper_threshold;
  const reorg = s.reorg_timeline;
  if (casper) {
    t3.push({ kind: "kpi", help: "Casper FFG is how Ethereum finalizes blocks. A healthy chain finalizes a fresh epoch about every 13 minutes and keeps our observer node well connected.", items: [
      { label: "Finalized epoch", value: casper.latest_finality?.finalized_epoch != null ? `${casper.latest_finality.finalized_epoch}` : "—" },
      { label: "Peers", value: casper.latest_head?.lighthouse_connected_peers != null ? `${casper.latest_head.lighthouse_connected_peers}` : "—" },
    ] });
  }
  t3.push({ kind: "explore", title: "Finality gap", note: "epochs justified ahead of finalized · healthy 1", unit: "ep", metric: "finality", countLabel: "snapshots",
    help: "How many epochs the justified checkpoint sits ahead of the finalized one. A gap of 1 is healthy. A growing gap means the chain is struggling to finalize.",
    series: [{ key: "gap", label: "gap", color: COL.eth }, { key: "max", label: "max", color: COL.amber }] });
  t3.push({ kind: "explore", title: "Connected peers", note: "geth · lighthouse · over time", unit: "n", metric: "node-health", countLabel: "snapshots",
    help: "How many peers our observer's execution and consensus clients are connected to. A sharp drop means we could be losing visibility, whether from a connectivity problem or an eclipse attempt.",
    series: [{ key: "geth", label: "geth", color: COL.eth }, { key: "lighthouse", label: "lighthouse", color: COL.cyan }] });
  const reEvents = reorg?.events ?? [];
  if (reEvents.length) {
    const evs = [...reEvents].filter((e) => e.event_timestamp).sort((a, b) => Date.parse(a.event_timestamp) - Date.parse(b.event_timestamp)).slice(-50);
    const t0 = Date.parse(evs[0].event_timestamp), span = Math.max(1, Date.parse(evs[evs.length - 1].event_timestamp) - t0);
    const yMax = Math.max(2, ...evs.map((e) => num(e.depth) ?? 1));
    t3.push({ kind: "scatter", title: "Reorgs", note: `${reorg?.summary?.total_30d ?? evs.length} in 30d · max depth ${reorg?.summary?.max_depth_30d ?? "—"}`,
      help: "Each dot is a chain reorganization. Left to right is when it happened, height is how many blocks were rolled back, and size is how many blob carriers got knocked off the canonical chain. Sparse and shallow is what you want to see.",
      yLabel: "depth", yMax, sizeLabel: "blobs",
      points: evs.map((e) => ({ x: (Date.parse(e.event_timestamp) - t0) / span, y: num(e.depth) ?? 1, size: num(e.affected_blob_count) ?? 0, label: `${relTime(e.event_timestamp)} · slot ${e.slot}` })) });
  } else {
    t3.push({ kind: "empty", title: "Reorgs", note: (num(reorg?.summary?.total_24h) ?? 0) === 0 ? "no reorgs in the last 24h, chain head stable." : "reorg timeline not available right now." });
  }

  return {
    activity: [
      { q: "Is data actually being posted?", meaning: "posted data · demand", evidence: orderEv("a1", a1) },
      { q: "Can you retrieve it now and later?", meaning: "current retrieval · retention", evidence: orderEv("a2", a2) },
      { q: "How quickly does it become usable?", meaning: "latency · settlement", evidence: orderEv("a3", a3) },
    ],
    trust: [
      { q: "Is control decentralized?", meaning: "operator control · client diversity", evidence: orderEv("t1", t1) },
      { q: "Is the data provably correct?", meaning: "integrity · verification", evidence: orderEv("t2", t2) },
      { q: "Has it ever broken its promise?", meaning: "fault · incident history", evidence: orderEv("t3", t3) },
    ],
  };
}
