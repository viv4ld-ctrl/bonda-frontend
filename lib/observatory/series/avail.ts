/**
 * Avail series handler — maps explorable metrics to the backend's raw-table
 * range-aggregation endpoints (avail_block_blobs, avail_block_availability_
 * samples, avail_retrieval_survival_checks). Avail's per-app_id byte data is
 * empty, so demand is aggregate (no per-rollup split); DAS reports a numeric
 * confidence (~99.9%) rather than a usable boolean; retrieval survives at ~100%
 * across all probed ages (no retention cliff in our window).
 */
import { num, type SeriesHandler } from "./proxy";

export const availSeries: SeriesHandler = async (metric, { hours, bm, fetchJson }) => {
  if (metric === "throughput") {
    const j = await fetchJson(`/api/da/avail/throughput-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: (j?.rows ?? []).map((r) => ({ x: String(r.bucket), blobs: num(r.blobs), bytes: num(r.bytes), apps: num(r.avg_apps), n: num(r.blocks) })) };
  }
  if (metric === "das") {
    const j = await fetchJson(`/api/da/avail/das-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: (j?.rows ?? []).map((r) => ({ x: String(r.bucket), conf: num(r.conf_pct), complete: num(r.complete_pct), p50: num(r.p50_ms), p95: num(r.p95_ms), p99: num(r.p99_ms), n: num(r.n) })) };
  }
  if (metric === "survival") {
    const j = await fetchJson(`/api/da/avail/survival-series?hours=${hours}&bucket_minutes=${bm}`);
    return { buckets: (j?.rows ?? []).map((r) => ({ x: String(r.bucket), success: num(r.success_pct), p50: num(r.p50_ms), p95: num(r.p95_ms), n: num(r.n) })) };
  }
  if (metric === "retrieval-failures") {
    const j = await fetchJson(`/api/da/avail/retrieval-failures?hours=${hours}`);
    const reasons = (j?.rows ?? []).map((r) => ({ label: String(r.reason ?? "unknown"), n: num(r.n) ?? 0 })).sort((a, b) => b.n - a.n);
    return { reasons, total: num(j?.total) ?? 0 };
  }
  return { buckets: [] };
};
