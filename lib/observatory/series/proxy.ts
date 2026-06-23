/**
 * Shared plumbing for the /api/da/[da]/series proxy. Each DA contributes a
 * SeriesHandler that turns a metric name into a ready-to-plot payload
 * ({ buckets } for time-series, { reasons, total } for categorical breakdowns)
 * by fanning out to the backend's raw-table range-aggregation endpoints.
 */
import { getBackendUrl } from "@/lib/api";

export const num = (v: unknown): number | null =>
  v != null && Number.isFinite(Number(v)) ? Number(v) : null;

/** Bucket width that keeps the payload small as the window grows. */
export const bucketFor = (hours: number) => (hours <= 24 ? 60 : hours <= 168 ? 360 : 1440);

export type BackendResponse = { rows?: Record<string, unknown>[]; total?: unknown } | null;
export type FetchJson = (path: string) => Promise<BackendResponse>;

export const makeFetchJson = (): FetchJson => async (path) => {
  const res = await fetch(`${getBackendUrl()}${path}`, { headers: { accept: "application/json" }, cache: "no-store" });
  return res.ok ? ((await res.json()) as BackendResponse) : null;
};

export type SeriesCtx = { hours: number; bm: number; fetchJson: FetchJson };
export type SeriesHandler = (metric: string, ctx: SeriesCtx) => Promise<unknown>;

/** Collapse a raw gRPC / HTTP error string into a short, precise label.
 *  "502" is split out from the generic gRPC "unavailable" (the relay's load
 *  balancer returns a 502 Bad Gateway), and "not found" is matched before
 *  "internal" because a pruned chunk arrives as `Internal desc = ... not found`
 *  and is really a missing chunk, not a node fault. */
export function failCategory(reason: string): string {
  const r = reason.toLowerCase();
  if (r.includes("deadlineexceeded") || r.includes("deadline")) return "timeout";
  if (r.includes("502")) return "502 bad gateway";
  if (r.includes("unavailable") || r.includes("connection error")) return "unavailable";
  if (r.includes("rst_stream") || r.includes("reset")) return "stream reset";
  if (r.includes("kzg")) return "kzg mismatch";
  if (r.includes("notfound") || r.includes("not found")) return "not found";
  if (r.includes("internal")) return "internal error";
  return "other";
}

/** Pivot per-entity backend rows ([{bucket, <entity>, <field>}]) into per-bucket
 *  objects keyed by a resolved series key, e.g. {x, base, arbitrum, others}. */
export function pivotByEntity(
  rows: Record<string, unknown>[],
  entityField: string,
  valueField: string,
  keyOf: (entity: string) => string,
): { x: string }[] {
  const byBucket = new Map<string, Record<string, number>>();
  for (const r of rows) {
    const x = String(r.bucket);
    const key = keyOf(String(r[entityField] ?? ""));
    const v = num(r[valueField]) ?? 0;
    const o = byBucket.get(x) ?? {};
    o[key] = (o[key] ?? 0) + v;
    byBucket.set(x, o);
  }
  return [...byBucket.entries()].map(([x, o]) => ({ x, ...o }));
}
