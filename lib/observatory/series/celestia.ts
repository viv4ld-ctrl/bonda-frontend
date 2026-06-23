/**
 * Celestia series handler — maps explorable metrics to the backend's raw-table
 * range-aggregation endpoints (celestia_block_blobs, celestia_namespace_
 * observations, celestia_block_availability_samples + headers, celestia_
 * retrieval_survival_checks). Header/DAS history is ~7d; survival probes ~30d,
 * so longer windows return what exists.
 */
import { num, pivotByEntity, type SeriesHandler } from "./proxy";
import { celestiaNsKey } from "@/lib/observatory/celestiaNamespaces";

export const celestiaSeries: SeriesHandler = async (metric, { hours, bm, fetchJson }) => {
  if (metric === "throughput") {
    const j = await fetchJson(`/api/da/celestia/throughput-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: (j?.rows ?? []).map((r) => ({ x: String(r.bucket), blobs: num(r.blobs), bytes: num(r.bytes), namespaces: num(r.avg_namespaces), n: num(r.blocks) })) };
  }
  if (metric === "namespace-demand" || metric === "namespace-bytes") {
    const field = metric === "namespace-bytes" ? "bytes" : "blobs";
    const j = await fetchJson(`/api/da/celestia/namespace-demand-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: pivotByEntity(j?.rows ?? [], "ns", field, celestiaNsKey) };
  }
  if (metric === "das") {
    const j = await fetchJson(`/api/da/celestia/das-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: (j?.rows ?? []).map((r) => ({ x: String(r.bucket), avail: num(r.avail_pct), sharescov: num(r.shares_cov_pct), sharesok: num(r.shares_ok_pct), p50: num(r.p50_ms), p95: num(r.p95_ms), p99: num(r.p99_ms), n: num(r.n) })) };
  }
  if (metric === "survival") {
    const j = await fetchJson(`/api/da/celestia/survival-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: (j?.rows ?? []).map((r) => ({ x: String(r.bucket), success: num(r.success_pct), p50: num(r.p50_ms), p95: num(r.p95_ms), n: num(r.n) })) };
  }
  if (metric === "retrieval-failures") {
    const j = await fetchJson(`/api/da/celestia/retrieval-failures?hours=${hours}`);
    const reasons = (j?.rows ?? []).map((r) => ({ label: String(r.reason ?? "unknown"), n: num(r.n) ?? 0 })).sort((a, b) => b.n - a.n);
    return { reasons, total: num(j?.total) ?? 0 };
  }
  return { buckets: [] };
};
