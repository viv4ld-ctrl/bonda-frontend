// =============================================================================
// EigenDA evidence model — question → evidence bundle (master-detail).
//
// The Activity / Trust tabs ask plain-language questions; each question opens a
// BUNDLE of evidence drawn from the real per-DA data already fetched server-side
// (EigendaExtras + summary). Evidence is a MIX — KPI tiles, bars, donut, matrix,
// table, time-series, survival — not just charts. We show as much collected data
// as we honestly can and let the reader judge; unmeasured → empty state.
//
// No internal keys (A1/T1) or evidence-type tags surface in the UI; those live
// only in code. Entity names come from the EigenDA blob-explorer label map +
// the operator `name` column, with honest shortened-address fallback.
// =============================================================================
import type { EigendaExtras } from "@/components/EigendaLivenessSafety";
import type { ObservatorySourceSummary } from "@/lib/api";
import { eigendaAccountLabel, EIGENDA_DEMAND_SERIES } from "@/lib/observatory/eigendaAccounts";
import { orderEv } from "@/lib/observatory/evidenceOrder";

export type State = "good" | "warn" | "bad" | "unknown";
export type Pt = { x: string; y: number };

export type Evidence =
  | { kind: "kpi"; title?: string; note?: string; help?: string; items: { label: string; value: string; sub?: string; below?: { value: string; note?: string }; state?: State }[] }
  | { kind: "bars"; title: string; note?: string; help?: string; unit?: string; max?: number; bars: { label: string; value: number; sub?: string; color?: string }[] }
  | { kind: "donut"; title: string; note?: string; help?: string; center: string; centerSub?: string; slices: { label: string; value: number; color?: string }[] }
  | { kind: "matrix"; title: string; note?: string; help?: string; rows: string[]; cols: string[]; cells: { v: number | null; t: string; sub?: string }[][] }
  | { kind: "table"; title: string; note?: string; help?: string; head: string[]; rows: string[][] }
  | { kind: "timeseries"; title: string; note?: string; unit?: string; metric: string; ranged?: boolean; band?: { value: number; label: string }; fill?: boolean; decimals?: number; series: { name: string; color: string; pts: Pt[] }[] }
  | { kind: "explore"; title: string; note?: string; help?: string; unit?: string; metric: string; countLabel?: string; series: { key: string; label: string; color: string }[] }
  | { kind: "fetchbars"; title: string; note?: string; help?: string; metric: string; countLabel?: string; display?: "bars" | "donut" }
  | { kind: "survival"; title: string; note?: string; help?: string; buckets: { label: string; rate: number; n?: number }[] }
  | { kind: "scatter"; title: string; note?: string; help?: string; yLabel: string; yMax: number; sizeLabel?: string; points: { x: number; y: number; size: number; label: string }[] }
  | { kind: "row"; items: Evidence[] }
  | { kind: "empty"; title: string; note: string };

export type Question = { q: string; meaning: string; evidence: Evidence[] };
export type EvidenceBundle = { activity: Question[]; trust: Question[] };

// ── palette (chart series) ──────────────────────────────────────────────────
const COL = { eigenda: "var(--eigenda, #1f3a8a)", blue: "var(--blue)", green: "var(--green)", amber: "var(--amber)", red: "var(--red)", purple: "var(--purple)", cyan: "var(--cyan)", subtle: "var(--subtle)" };
const SLICE = [COL.eigenda, COL.cyan, COL.amber, COL.purple, COL.green, COL.red, COL.subtle];

// entity-name resolution lives in eigendaAccounts.ts (shared with the proxy).
function shortAddr(a: string): string { return a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a; }

// ── formatting ───────────────────────────────────────────────────────────────
const num = (v: unknown): number | null => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);
const KIB = 1024, MIB = KIB * 1024, GIB = MIB * 1024;
function fmtBytes(n: number | null): string {
  if (n == null) return "—";
  if (n < KIB) return `${Math.round(n)} B`;
  if (n < MIB) return `${(n / KIB).toFixed(1)} KiB`;
  if (n < GIB) return `${(n / MIB).toFixed(1)} MiB`;
  return `${(n / GIB).toFixed(2)} GiB`;
}
function fmtGwei(weiStr: string | null | undefined): string {
  const w = num(weiStr);
  if (w == null) return "—";
  const g = w / 1e9;
  if (g < 0.001) return `${(g * 1e6).toFixed(1)} μgwei`;
  if (g < 1) return `${g.toFixed(4)} gwei`;
  if (g < 1000) return `${g.toFixed(2)} gwei`;
  return `${Math.round(g).toLocaleString()} gwei`;
}
const pctState = (v: number | null, good = 99, warn = 95): State => (v == null ? "unknown" : v >= good ? "good" : v >= warn ? "warn" : "bad");
const fmtPct = (v: number | null, d = 2): string => (v == null ? "—" : `${v.toFixed(d)}%`);

// ── builder ──────────────────────────────────────────────────────────────────
export function buildEigendaEvidence(x: EigendaExtras | null, summary: ObservatorySourceSummary | null): EvidenceBundle {
  const ov = x?.overview ?? null;
  const st = ov?.stats ?? null;
  const cost = x?.costSummary ?? null;
  const dec = x?.operatorDecode ?? null;
  const hourly = x?.trends?.hourly ?? [];
  const sig = x?.signingTimeseries ?? [];
  const sr = x?.signingRetrieval ?? [];
  const tops = x?.topOps ?? [];
  const nak = x?.nakamoto ?? [];
  const relays = x?.relayLatency ?? [];

  // operator id/address → entity name. signingRetrieval keys by operator_id,
  // topOps carries both operator_id and eth_address, so index BOTH to maximize
  // the join (else matrix / per-operator rows fall back to bare addresses).
  const nameByAddr = new Map<string, string>();
  for (const o of tops) {
    if (!o.name) continue;
    for (const k of [o.operator_id, o.eth_address]) {
      if (k) nameByAddr.set(k.toLowerCase(), o.name);
    }
  }
  const opName = (id: string): string => nameByAddr.get(id.toLowerCase()) ?? shortAddr(id);

  const relaySuccess = st && st.relay_probes_24h > 0 ? (st.relay_success_24h / st.relay_probes_24h) * 100 : null;
  // KZG pass is measured on the RELAY path (relay_retrievals.kzg_verified ≈ 100%).
  // Operator-direct decode does NOT run KZG (kzg_verified is always null there —
  // SRS too small to verify), so dec.kzg_pass_rate read 0%; use the relay rate.
  const relayKzg = st && st.relay_probes_24h > 0 ? (st.relay_kzg_ok_24h / st.relay_probes_24h) * 100 : null;

  // ── Activity ───────────────────────────────────────────────────────────────
  // Q1 — posting / demand
  const a1: Evidence[] = [];
  if (st) {
    a1.push({ kind: "kpi", note: "rolling 24h", items: [
      { label: "Blobs, 24h", value: (num(st.blobs_24h) ?? 0).toLocaleString(), below: { value: (num(st.organic_blobs_24h) ?? 0).toLocaleString(), note: "excl. stress test" } },
      { label: "Data posted", value: fmtBytes(num(st.bytes_24h)), sub: "blob bytes", below: { value: fmtBytes(num(st.organic_bytes_24h)), note: "excl. stress test" } },
      ...(cost?.avg_cost_per_mb_wei ? [{ label: "Cost / MiB", value: fmtGwei(cost.avg_cost_per_mb_wei), sub: `${(num(cost.blob_count_24h) ?? 0).toLocaleString()} paid blobs`, state: "good" as State }] : []),
      { label: "Confirmed", value: fmtPct(num(st.confirmed_pct_24h), 1), state: pctState(num(st.confirmed_pct_24h)) },
    ] });
  } else a1.push({ kind: "empty", title: "Posting", note: "dispersal stats not available right now." });
  const accts = (ov?.top_accounts ?? []).filter((a) => a && a.total_bytes > 0).sort((a, b) => b.total_bytes - a.total_bytes).slice(0, 8);
  if (accts.length) {
    a1.push({ kind: "bars", title: "Organic L2 demand", note: "24h · by blob bytes", unit: "B",
      help: "Rollups posting real blobs to EigenDA in the last 24h, sized by their blob bytes. EigenDA pads blobs to a fixed size, so this is the dispersed blob size, not raw payload (some rollups post uniform max-size blobs). We leave out EigenDA's own stress test and our probe, so this is genuine L2 demand. Names come from the EigenDA blob explorer.",
      bars: accts.map((a) => ({ label: eigendaAccountLabel(a.account_id), value: a.total_bytes, sub: `${a.blob_count.toLocaleString()} blobs` })) });
  }
  a1.push({ kind: "explore", title: "Blob demand by poster", note: "blobs per bucket · toggle a poster on or off", unit: "n", metric: "throughput-by-account", countLabel: "blobs",
    help: "Each line is one poster's dispersed blobs over time. self stress-test is EigenDA's own load test and BonDA probe is our heartbeat write, so turn those two off to see organic L2 demand. Names come from the EigenDA blob explorer, and posters we can't match fall under others.",
    series: EIGENDA_DEMAND_SERIES });
  a1.push({ kind: "explore", title: "Bytes dispersed by poster", note: "blob bytes per bucket · toggle a poster on or off", unit: "B", metric: "throughput-bytes-by-account", countLabel: "blobs",
    help: "Blob bytes dispersed over time, split by poster. EigenDA pads blobs to a fixed size, so this is the dispersed blob size, not raw payload. Same toggles as the blob count, just weighted by size. Turn off the self stress test to see real L2 demand.",
    series: EIGENDA_DEMAND_SERIES });
  // "Dispersal latency" chart removed: dispersal_latency_ms is recorded only for
  // OUR ~4 self-dispersed probe blobs/day (6h WRITE_PROBER), so the per-bucket
  // series was empty/unplottable — EigenDA exposes no per-blob dispersal time for
  // organic blobs. (Self-probe latency is still implied by the KPI row above.)
  // "Blob status" donut removed: central blob_status is re-poll-lagged (the
  // prober can't re-poll ~87k blobs/day to a terminal state), so it showed ~0%
  // complete and contradicted the attestation-based Confirmed KPI. True
  // confirmation lives in that KPI; lifecycle disposition isn't trustworthy here.
  if (cost) {
    a1.push({ kind: "kpi", title: "Dispersal cost", note: "24h", items: [
      { label: "avg / blob", value: fmtGwei(cost.avg_cost_per_blob_wei) },
      { label: "min", value: fmtGwei(cost.min_cost_wei) },
      { label: "max", value: fmtGwei(cost.max_cost_wei) },
    ] });
  }

  // Q2 — retrieval + retention
  const a2: Evidence[] = [];
  a2.push({ kind: "kpi", items: [
    { label: "Relay retrieval", value: fmtPct(relaySuccess), sub: "cached", state: pctState(relaySuccess) },
    { label: "Operator decode", value: fmtPct(num(dec?.decode_success_rate)), sub: "full blob · ≤14d", state: pctState(num(dec?.decode_success_rate)) },
    { label: "KZG pass", value: fmtPct(relayKzg), sub: "relay path", state: pctState(relayKzg, 100, 99.5) },
    ...(dec?.probes_24h != null ? [{ label: "Decode probes", value: (num(dec.probes_24h) ?? 0).toLocaleString() }] : []),
  ] });
  a2.push({ kind: "explore", title: "Operator chunk retrieval", note: "direct-from-operator success · per bucket · ≤14d", unit: "%", metric: "chunk-probe", countLabel: "probes",
    help: "Whether an operator hands back its chunk when we ask it directly, skipping the relay. This runs well below 100 percent because a lot of operators time out or error on direct requests. The relay smooths over that, which is why relay success looks near-perfect while operator-direct doesn't. We only count blobs inside the 14-day operator window here. Past it, operators prune the data, and that drop-off is the retrieval-by-age curve below.",
    series: [{ key: "success", label: "success", color: COL.green }] });
  a2.push({ kind: "explore", title: "Chunk retrieval latency", note: "p50 · p95 · operator-direct", unit: "ms", metric: "chunk-probe", countLabel: "probes",
    series: [{ key: "p50", label: "p50", color: COL.eigenda }, { key: "p95", label: "p95", color: COL.amber }] });
  a2.push({ kind: "fetchbars", title: "Why chunk retrieval fails", note: "operator-direct errors · grouped · 24h", metric: "chunk-failures", countLabel: "probes",
    help: "Why each failed operator-direct chunk request came back with an error. timeout means the operator didn't answer in time, unavailable is a gRPC Unavailable (the connection couldn't be opened), internal error is an operator-side error, and not found means it no longer has that chunk." });
  // youngest blobs first, oldest last — sorted by numeric age, not the label string
  const decSurv = [...(dec?.survival ?? [])].filter((s) => s.bucket).sort((a, b) => (parseFloat(a.bucket) || 0) - (parseFloat(b.bucket) || 0));
  if (decSurv.length) {
    a2.push({ kind: "survival", title: "Retrieval survival by blob age", note: "operator-direct decode · success vs blob age",
      help: "Can a blob still be rebuilt straight from operators as it gets older? Younger blobs sit on the left, older ones on the right. A drop at the tail means operators have stopped serving chunks for old blobs.",
      buckets: decSurv.map((s) => ({ label: s.bucket, rate: (num(s.success_rate) ?? 0) <= 1 ? (num(s.success_rate) ?? 0) * 100 : num(s.success_rate) ?? 0, n: s.attempts })) });
  }
  // Pin the most-populated quorum (like the stake views): sr rows are per
  // (operator, quorum) and retrieval_pct is per-operator (chunk probes run on
  // quorum 0 only), so mixing quorums duplicated operators and pushed the stake
  // column past 100%. Fixing one quorum dedups and normalises it.
  const srByQ = new Map<number, typeof sr>();
  for (const o of sr) { const q = num(o.quorum_id) ?? 0; const arr = srByQ.get(q) ?? []; arr.push(o); srByQ.set(q, arr); }
  let srQ = 0, srQBest = -1;
  for (const [q, arr] of srByQ) if (arr.length > srQBest) { srQBest = arr.length; srQ = q; }
  const srRows = (srByQ.get(srQ) ?? []).slice().sort((a, b) => (num(b.stake_pct) ?? 0) - (num(a.stake_pct) ?? 0)).slice(0, 14);
  if (srRows.length) {
    a2.push({ kind: "bars", title: "Per-operator retrieval", note: `quorum ${srQ} · by stake · ≤14d`, unit: "%", max: 100,
      bars: srRows.map((o) => ({ label: opName(o.operator_id), value: num(o.retrieval_pct) ?? 0, sub: `${(num(o.stake_pct) ?? 0).toFixed(1)}% stake`,
        color: (num(o.retrieval_pct) ?? 0) >= 99 ? COL.green : (num(o.retrieval_pct) ?? 0) >= 90 ? COL.amber : COL.red })) });
  }
  if (dec && (dec.avg_operators_ok != null || dec.chunk_margin != null)) {
    a2.push({ kind: "kpi", title: "Reconstruction headroom",
      help: "EigenDA only needs some of the operators' chunks to rebuild a blob, not all of them. operators ok is how many returned a valid chunk on average, and chunk margin is how many times over the minimum-needed chunks were collected (e.g. 5x = 5x headroom). Above 1x means the blob still rebuilds even if many operators drop out.",
      items: [
      { label: "operators ok", value: dec.avg_operators_ok != null && dec.avg_operators_total != null ? `${dec.avg_operators_ok.toFixed(0)}/${dec.avg_operators_total.toFixed(0)}` : "—" },
      { label: "chunk margin", value: dec.chunk_margin != null ? `${dec.chunk_margin.toFixed(1)}×` : "—", state: (num(dec.chunk_margin) ?? 0) > 1 ? "good" : "warn" },
    ] });
  }
  if (!a2.length) a2.push({ kind: "empty", title: "Retrieval", note: "retrieval probes not available right now." });

  // Q3 — speed / latency. Flagship explorable charts: relay latency + reliability
  // are computed live from the raw eigenda_relay_retrievals table (24H/7D/30D).
  const a3: Evidence[] = [
    { kind: "explore", title: "Relay retrieval latency", note: "p50 · p95 · p99 · from raw probes", unit: "ms", metric: "relay-latency",
      help: "How long the EigenDA relay takes to hand back a blob. p50 is the typical request, while p95 and p99 are the slow tail that shapes the worst-case reader experience.",
      series: [{ key: "p50", label: "p50", color: COL.eigenda }, { key: "p95", label: "p95", color: COL.amber }, { key: "p99", label: "p99", color: COL.red }] },
    { kind: "explore", title: "Relay reliability", note: "retrieval success · KZG pass", unit: "%", metric: "relay-latency",
      help: "success is the share of relay requests that returned a blob, and KZG pass is the share whose data matched its commitment. Both sit near 100 percent, since the relay is the reliable retrieval path, unlike going operator-direct.",
      series: [{ key: "success", label: "success", color: COL.green }, { key: "kzg", label: "KZG pass", color: COL.cyan }] },
    { kind: "fetchbars", title: "Why relay retrieval fails", note: "relay errors · grouped · 24h", metric: "relay-failures", countLabel: "probes",
      help: "Why each failed relay request failed, and these are rare. stream reset is an RST_STREAM from the relay (it dropped the stream mid-request), and 502 bad gateway is the relay's load balancer failing to reach its backend. Both are transient relay-side blips, not data loss. The next probe gets the blob." },
  ];
  const rl = [...relays].filter((r) => num(r.probes_24h)).sort((a, b) => (num(b.probes_24h) ?? 0) - (num(a.probes_24h) ?? 0));
  if (rl.length) {
    a3.push({ kind: "table", title: "By relay", note: "24h split across relays", head: ["Relay", "p50", "p95", "success", "probes"],
      rows: rl.map((r) => [`relay ${r.relay_key}`, r.p50_ms != null ? `${Math.round(r.p50_ms)} ms` : "—", r.p95_ms != null ? `${Math.round(r.p95_ms)} ms` : "—", fmtPct(num(r.success_pct)), (num(r.probes_24h) ?? 0).toLocaleString()]) });
  }
  if (dec && (dec.p50_decode_ms != null || dec.p95_decode_ms != null)) {
    a3.push({ kind: "kpi", title: "Operator-direct decode", items: [
      { label: "decode p50", value: dec.p50_decode_ms != null ? `${Math.round(dec.p50_decode_ms)} ms` : "—" },
      { label: "decode p95", value: dec.p95_decode_ms != null ? `${Math.round(dec.p95_decode_ms)} ms` : "—" },
    ] });
  }

  // ── Trust ────────────────────────────────────────────────────────────────
  // T1 — decentralization
  const t1: Evidence[] = [];
  // stake_pct is a per-quorum share that sums to ~100% WITHIN each quorum, so we
  // render one concentration view per security quorum (0 = ETH, 1 = EIGEN) instead
  // of collapsing to a single one. (The old "most-populated quorum" heuristic
  // actually picked the EIGEN quorum and hid quorum 0 — restaked ETH, EigenDA's
  // primary economic security and usually the more concentrated side.) Niche
  // quorums with too few operators to form a meaningful distribution are skipped.
  const QUORUM_ASSET: Record<number, string> = { 0: "ETH", 1: "EIGEN" };
  const byQ = new Map<number, typeof tops>();
  for (const o of tops) { const q = num(o.quorum_id) ?? 0; const arr = byQ.get(q) ?? []; arr.push(o); byQ.set(q, arr); }
  const stakeQuorums = [...byQ.keys()].filter((q) => (byQ.get(q)?.length ?? 0) >= 10).sort((a, b) => a - b);
  for (const q of stakeQuorums) {
    const qOps = (byQ.get(q) ?? []).slice().sort((a, b) => (num(b.stake_pct) ?? 0) - (num(a.stake_pct) ?? 0));
    if (!qOps.length) continue;
    const qLabel = QUORUM_ASSET[q] ? `quorum ${q} · ${QUORUM_ASSET[q]}` : `quorum ${q}`;
    const topN = qOps.slice(0, 6);
    const rest = qOps.slice(6).reduce((s, o) => s + (num(o.stake_pct) ?? 0), 0);
    const slices = topN.map((o, i) => ({ label: o.name ?? shortAddr(o.operator_id), value: num(o.stake_pct) ?? 0, color: SLICE[i % SLICE.length] }));
    if (rest > 0.5) slices.push({ label: "others", value: rest, color: COL.subtle });
    t1.push({ kind: "donut", title: `Stake concentration · ${qLabel}`, note: "top operators' share", center: `${(num(topN[0]?.stake_pct) ?? 0).toFixed(0)}%`, centerSub: "top operator",
      help: "Each slice is one operator's share of the stake in this quorum. EigenDA has separate quorums — quorum 0 is restaked ETH (its primary economic security) and quorum 1 is restaked EIGEN — so concentration is shown for each. A big top slice means a single operator could stall liveness on its own. Names come from the EigenDA operator registry, and operators we can't match show a shortened address.", slices });
    t1.push({ kind: "bars", title: `Top operators by stake · ${qLabel}`, note: "names where known", unit: "%", max: 100,
      bars: topN.map((o) => ({ label: o.name ?? shortAddr(o.operator_id), value: num(o.stake_pct) ?? 0, color: (num(o.stake_pct) ?? 0) > 33 ? COL.red : (num(o.stake_pct) ?? 0) > 15 ? COL.amber : COL.eigenda })) });
  }
  if (nak.length) {
    t1.push({ kind: "kpi", title: "Nakamoto coefficients", note: "operators to halt liveness / safety",
      help: "The fewest operators that would have to collude or fail to break a quorum. The first number is how many it takes to cross 33 percent of stake (enough to halt liveness), and the second is to cross 67 percent (enough to threaten safety). Lower means more centralized.",
      items: nak.slice(0, 3).map((q) => ({
      label: `quorum ${q.quorum_id}`, value: `${q.nakamoto_33 ?? "—"} / ${q.nakamoto_67 ?? "—"}`, sub: `${q.total_operators} ops`,
      state: ((num(q.nakamoto_33) ?? 0) <= 2 ? "warn" : "good") as State })) });
  }
  if (!t1.length) t1.push({ kind: "empty", title: "Decentralization", note: "operator stake distribution not available right now." });

  // Per-operator signing + retrieval, deduped to unique operators (an operator
  // can sit in several quorums but its signing/retrieval stats repeat across
  // those rows, so keep the largest-stake row). Shared by the T2 matrix and the
  // T3 non-signer tail.
  const signedPct = (o: { unsigned_blobs: number; total_observed_blobs: number }) => { const t = num(o.total_observed_blobs) ?? 0; const u = num(o.unsigned_blobs) ?? 0; return t > 0 ? Math.max(0, ((t - u) / t) * 100) : null; };
  const sigByOp = new Map<string, (typeof sr)[number]>();
  for (const o of sr) {
    const prev = sigByOp.get(o.operator_id);
    if (!prev || (num(o.stake_pct) ?? 0) > (num(prev.stake_pct) ?? 0)) sigByOp.set(o.operator_id, o);
  }
  const sigOps = [...sigByOp.values()];

  // T2 — verifiability
  const t2: Evidence[] = [];
  t2.push({ kind: "kpi", items: [
    { label: "KZG pass rate", value: fmtPct(relayKzg, 2), sub: "relay path", state: pctState(relayKzg, 100, 99.5) },
    ...(x?.integrity?.checked_24h != null ? [{ label: "Commitments checked", value: (num(x.integrity.checked_24h) ?? 0).toLocaleString(), sub: "24h" }] : []),
    ...(x?.integrity?.coverage_pct_24h != null ? [{ label: "Coverage", value: fmtPct(num(x.integrity.coverage_pct_24h)), sub: "of all posted" }] : []),
  ] });
  // Signing vs retrieval per operator — the honest rebuild of the old matrix.
  // Both columns are real PER-OPERATOR measurements (the old one faked per-quorum
  // columns by repeating quorum-0 values). Signing = share of observed blobs the
  // operator attested. Retrieval = share of direct chunk probes it served. The
  // gap is EigenDA's core trust question: an operator can sign a certificate yet
  // not serve the data.
  const sigMx = sigOps.slice().sort((a, b) => (num(b.stake_pct) ?? 0) - (num(a.stake_pct) ?? 0)).slice(0, 12);
  if (sigMx.length) {
    t2.push({ kind: "matrix", title: "Signing vs retrieval by operator", note: "top operators by stake · 24h · ≤14d retrieval",
      help: "Each operator's signing rate next to its retrieval rate. Signing is the share of blobs it should have attested that it actually signed. Retrieval is the share of direct chunk probes it answered, operator-direct and within the 14-day window. A high-signing but low-retrieval operator attested to data it does not readily serve, which is the gap the relay smooths over.",
      rows: sigMx.map((o) => opName(o.operator_id)),
      cols: ["Signing", "Retrieval"],
      cells: sigMx.map((o) => {
        const s = signedPct(o);
        const rRaw = num(o.retrieval_pct);
        const r = rRaw != null && rRaw >= 0 ? rRaw : null;
        return [
          { v: s, t: s != null ? fmtPct(s, 1) : "—" },
          { v: r, t: r != null ? fmtPct(r, 1) : "—" },
        ];
      }) });
  }

  // T3 — incident history
  const t3: Evidence[] = [];
  // Prefer the canonical 24h figure from the summary MV; fall back to the
  // unweighted mean of signing-timeseries buckets only if it is absent.
  const avgSign = num(summary?.eigenda_avg_signing_pct) ?? (sig.length ? sig.reduce((s, b) => s + (num(b.avg_signing_pct) ?? 0), 0) / sig.length : (hourly.length ? hourly.reduce((s, h) => s + (num(h.avg_signing_pct) ?? 0), 0) / hourly.length : null));
  // chronic non-signers = registered operators that miss most blobs (the long
  // tail behind a stake-weighted avg), counted over unique operators (sigOps).
  const nonSigners = sigOps.filter((o) => { const s = signedPct(o); return s != null && s < 50; }).length;
  t3.push({ kind: "kpi", items: [
    { label: "Avg signing", value: fmtPct(avgSign), state: pctState(avgSign, 99, 95) },
    { label: "Ejections, 7d", value: String(num(st?.ejections_7d) ?? 0), state: (num(st?.ejections_7d) ?? 0) > 0 ? "warn" : "good" },
    { label: "Chronic non-signers", value: String(nonSigners), sub: `of ${sigOps.length} ops`, state: nonSigners > 0 ? "warn" : "good" },
  ] });
  t3.push({ kind: "explore", title: "Tracked signing %", note: "attested stake over time · avg · min", unit: "%", metric: "signing",
    series: [{ key: "signing", label: "avg", color: COL.eigenda }, { key: "min", label: "min", color: COL.amber }] });
  const faulty = sigOps.filter((o) => { const s = signedPct(o); return s != null && s < 99; }).sort((a, b) => (signedPct(a) ?? 0) - (signedPct(b) ?? 0)).slice(0, 8);
  if (faulty.length) {
    t3.push({ kind: "table", title: "Lowest-signing operators", note: "stake-weighted avg hides this tail · 24h", head: ["Operator", "Signed", "Observed", "Stake"],
      rows: faulty.map((o) => [opName(o.operator_id), `${(signedPct(o) ?? 0).toFixed(1)}%`, (num(o.total_observed_blobs) ?? 0).toLocaleString(), `${(num(o.stake_pct) ?? 0).toFixed(1)}%`]) });
  }

  return {
    activity: [
      { q: "Is data actually being posted?", meaning: "posted data · demand", evidence: orderEv("a1", a1) },
      { q: "Can you retrieve it now and later?", meaning: "current retrieval · retention", evidence: orderEv("a2", a2) },
      { q: "How quickly does it become usable?", meaning: "latency · decode speed", evidence: orderEv("a3", a3) },
    ],
    trust: [
      { q: "Is control decentralized?", meaning: "operator control · stake distribution", evidence: orderEv("t1", t1) },
      { q: "Is the data provably correct?", meaning: "integrity · verification", evidence: orderEv("t2", t2) },
      { q: "Has it ever broken its promise?", meaning: "fault · incident history", evidence: orderEv("t3", t3) },
    ],
  };
}
