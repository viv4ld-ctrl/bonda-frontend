/**
 * EigenDA series handler — maps explorable metrics to the backend's raw-table
 * range-aggregation endpoints (eigenda_relay_retrievals, eigenda_blobs,
 * eigenda_operator_chunk_probes). History begins 2026-05-09, so windows past
 * ~30d simply return what exists.
 */
import { num, failCategory, pivotByEntity, type SeriesHandler } from "./proxy";
import { eigendaAcctKey } from "@/lib/observatory/eigendaAccounts";

export const eigendaSeries: SeriesHandler = async (metric, { hours, bm, fetchJson }) => {
  if (metric === "relay-latency") {
    const j = await fetchJson(`/api/da/eigenda/relay-latency-series?hours=${hours}&bucket_minutes=${bm}`);
    const rows = j?.rows ?? [];
    return { buckets: rows.map((r) => ({ x: String(r.bucket), p50: num(r.p50_ms), p95: num(r.p95_ms), p99: num(r.p99_ms), success: num(r.success_pct), kzg: num(r.kzg_pass_pct), n: num(r.probes) })) };
  }
  if (metric === "signing") {
    const j = await fetchJson(`/api/da/eigenda/signing-timeseries?minutes_per_bucket=${bm}&hours=${hours}`);
    const rows = j?.rows ?? [];
    return { buckets: rows.map((r) => ({ x: String(r.bucket), signing: num(r.avg_signing_pct), min: num(r.min_signing_pct), n: num(r.samples) })) };
  }
  if (metric === "throughput") {
    const j = await fetchJson(`/api/da/eigenda/throughput-series?hours=${hours}&bucket_minutes=${bm}`);
    const rows = j?.rows ?? [];
    return { buckets: rows.map((r) => ({ x: String(r.bucket), blobs: num(r.blobs), bytes: num(r.bytes), self: num(r.self_blobs), dp50: num(r.disperse_p50_ms), dp95: num(r.disperse_p95_ms), n: num(r.blobs) })) };
  }
  if (metric === "chunk-probe") {
    const j = await fetchJson(`/api/da/eigenda/chunk-probe-series?hours=${hours}&bucket_minutes=${bm}`);
    const rows = j?.rows ?? [];
    return { buckets: rows.map((r) => ({ x: String(r.bucket), success: num(r.success_pct), p50: num(r.p50_ms), p95: num(r.p95_ms), n: num(r.probes) })) };
  }
  if (metric === "throughput-by-account" || metric === "throughput-bytes-by-account") {
    const field = metric === "throughput-bytes-by-account" ? "bytes" : "n";
    const j = await fetchJson(`/api/da/eigenda/throughput-by-account-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: pivotByEntity(j?.rows ?? [], "acct", field, eigendaAcctKey) };
  }
  if (metric === "relay-failures" || metric === "chunk-failures") {
    const j = await fetchJson(`/api/da/eigenda/${metric}?hours=${hours}`);
    const rows = j?.rows ?? [];
    const agg = new Map<string, number>();
    for (const r of rows) { const cat = failCategory(String(r.reason ?? "")); agg.set(cat, (agg.get(cat) ?? 0) + (num(r.n) ?? 0)); }
    const reasons = [...agg.entries()].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n);
    return { reasons, total: num(j?.total) ?? 0 };
  }
  return { buckets: [] };
};
