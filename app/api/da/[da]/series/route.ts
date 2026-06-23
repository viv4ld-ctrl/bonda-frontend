/**
 * /api/da/[da]/series?metric=&hours= — same-origin proxy for explorable
 * time-series. Dispatches to a per-DA SeriesHandler that fans a metric out to
 * the backend's raw-table range-aggregation endpoints, returning a uniform
 * shape the ExploreChart / FetchBars consume:
 *   { buckets: [{ x, ...fields }] }       for time-series
 *   { reasons: [{ label, n }], total }    for categorical breakdowns
 * Add a DA by writing lib/observatory/series/<da>.ts and registering it below.
 */
import { NextResponse } from "next/server";
import { makeFetchJson, bucketFor, type SeriesHandler } from "@/lib/observatory/series/proxy";
import { eigendaSeries } from "@/lib/observatory/series/eigenda";
import { ethereumSeries } from "@/lib/observatory/series/ethereum";
import { celestiaSeries } from "@/lib/observatory/series/celestia";
import { availSeries } from "@/lib/observatory/series/avail";

export const dynamic = "force-dynamic";

const HANDLERS: Record<string, SeriesHandler> = {
  eigenda: eigendaSeries,
  ethereum: ethereumSeries,
  celestia: celestiaSeries,
  avail: availSeries,
};

export async function GET(req: Request, { params }: { params: { da: string } }) {
  const url = new URL(req.url);
  const metric = url.searchParams.get("metric") ?? "";
  const hours = Math.min(24 * 40, Math.max(1, Number(url.searchParams.get("hours")) || 24));
  const handler = HANDLERS[params.da];
  if (!handler) return NextResponse.json({ buckets: [] });
  try {
    const result = await handler(metric, { hours, bm: bucketFor(hours), fetchJson: makeFetchJson() });
    return NextResponse.json(result ?? { buckets: [] });
  } catch {
    return NextResponse.json({ buckets: [] });
  }
}
