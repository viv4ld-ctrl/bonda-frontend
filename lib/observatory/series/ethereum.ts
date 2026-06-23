/**
 * Ethereum series handler — maps explorable metrics to the backend's raw-table
 * range-aggregation endpoints (ethereum_blob_txs, ethereum_slots,
 * ethereum_sidecar_survival_checks, ethereum_finality_snapshots,
 * ethereum_node_health_snapshots, ethereum_blob_sidecars). History begins
 * mid-May 2026, so windows past ~30d return what exists.
 */
import { num, pivotByEntity, type SeriesHandler } from "./proxy";
import { ethRollupKey } from "@/lib/observatory/ethereumRollups";

export const ethereumSeries: SeriesHandler = async (metric, { hours, bm, fetchJson }) => {
  if (metric === "blob-demand-by-rollup" || metric === "blob-bytes-by-rollup") {
    const field = metric === "blob-bytes-by-rollup" ? "bytes" : "blobs";
    const j = await fetchJson(`/api/da/ethereum/blob-demand-by-rollup-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: pivotByEntity(j?.rows ?? [], "rollup", field, ethRollupKey) };
  }
  if (metric === "blobs-per-slot") {
    const j = await fetchJson(`/api/da/ethereum/blobs-per-slot-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: (j?.rows ?? []).map((r) => ({ x: String(r.bucket), avg: num(r.avg_blobs), max: num(r.max_blobs), n: num(r.slots) })) };
  }
  if (metric === "blob-fee") {
    const j = await fetchJson(`/api/da/ethereum/blob-fee-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: (j?.rows ?? []).map((r) => ({ x: String(r.bucket), p50: num(r.p50_wei), avg: num(r.avg_wei), n: num(r.n) })) };
  }
  if (metric === "sidecar-survival") {
    const j = await fetchJson(`/api/da/ethereum/sidecar-survival-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: (j?.rows ?? []).map((r) => ({ x: String(r.bucket), success: num(r.success_pct), p50: num(r.p50_ms), p95: num(r.p95_ms), n: num(r.probes) })) };
  }
  if (metric === "finality") {
    const j = await fetchJson(`/api/da/ethereum/finality-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: (j?.rows ?? []).map((r) => ({ x: String(r.bucket), gap: num(r.avg_gap), max: num(r.max_gap), n: num(r.n) })) };
  }
  if (metric === "node-health") {
    const j = await fetchJson(`/api/da/ethereum/node-health-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: (j?.rows ?? []).map((r) => ({ x: String(r.bucket), geth: num(r.geth_peers), lighthouse: num(r.lh_peers), sync: num(r.sync_distance), n: num(r.n) })) };
  }
  if (metric === "gossip") {
    const j = await fetchJson(`/api/da/ethereum/gossip-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: (j?.rows ?? []).map((r) => ({ x: String(r.bucket), p50: num(r.p50_ms), p95: num(r.p95_ms), kzg: num(r.kzg_pct), kzgcov: num(r.kzg_coverage_pct), avail: num(r.avail_pct), n: num(r.n) })) };
  }
  if (metric === "sidecar-failures") {
    // error_type is already a clean category (http_status, not_found, ReadError…)
    const j = await fetchJson(`/api/da/ethereum/sidecar-failures?hours=${hours}`);
    const reasons = (j?.rows ?? []).map((r) => ({ label: String(r.reason ?? "unknown"), n: num(r.n) ?? 0 })).sort((a, b) => b.n - a.n);
    return { reasons, total: num(j?.total) ?? 0 };
  }
  return { buckets: [] };
};
