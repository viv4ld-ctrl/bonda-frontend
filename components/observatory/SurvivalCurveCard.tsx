/**
 * <SurvivalCurveCard> — blob data-survival (retrieval success) as a CURVE
 * across blob age, replacing the old per-bucket card grid (RetrievalByAge /
 * RetrievalByAgePanel / AvailRetrievalByAge).
 *
 * Why a curve: the bucket cards showed one tile per age but never the SHAPE,
 * so a user couldn't see "how long is data actually retained / when does it
 * fall off?". The curve plots every populated bucket in age order — including
 * the long-tail buckets (e.g. Celestia's 14d, which the old cards filtered
 * OUT), so the retention cliff / max-retained horizon is visible at a glance.
 *
 * Bottom-right: an "Archival Service ↗" link to where historical blobs for
 * this DA can still be retrieved after the protocol prunes them (see
 * lib/observatory/archival.ts). EigenDA carries an honest "no long-term
 * archive" caveat.
 */

"use client";

import { RoughArea, type RoughAreaPoint } from "@/components/observatory/RoughArea";
import { DA_META, type DaId } from "@/lib/observatory/da-meta";
import {
  archivalFor,
  RETENTION_CLAIM_DAYS,
  RETENTION_REGIME,
  SURVIVAL_DISPLAY_MAX_DAYS,
} from "@/lib/observatory/archival";

/** Minimal shape shared by SurvivalRow (eigenda/celestia) and Avail's row. */
export type SurvivalPoint = {
  bucket: string;
  success_rate: number | null;
  p50_latency_ms: number | null;
  p95_latency_ms: number | null;
  attempts: number;
  successes?: number | null;
};

// Canonical age ordering + compact axis labels for every bucket string the
// four collectors emit. Unknown buckets sort last and render their raw key.
// order = blob age in HOURS, so any bucket (sub-day, daily, or the ethereum
// 'immediate'/'10m'/'17d' labels) sorts onto one true age axis. Daily buckets
// (2d..30d) were added to the dabeat collectors so the retention cliff is
// pinpointed to the day rather than hidden in a 7d→14d gap.
const BUCKET_META: Record<string, { order: number; label: string }> = {
  immediate: { order: 0, label: "imm" },
  "5m": { order: 0.08, label: "5m" },
  "10m": { order: 0.17, label: "10m" },
  "15m": { order: 0.25, label: "15m" },
  "1h": { order: 1, label: "1h" },
  "6h": { order: 6, label: "6h" },
  "1d": { order: 24, label: "1d" },
  "2d": { order: 48, label: "2d" },
  "3d": { order: 72, label: "3d" },
  "4d": { order: 96, label: "4d" },
  "5d": { order: 120, label: "5d" },
  "6d": { order: 144, label: "6d" },
  "7d": { order: 168, label: "7d" },
  "8d": { order: 192, label: "8d" },
  "9d": { order: 216, label: "9d" },
  "10d": { order: 240, label: "10d" },
  "11d": { order: 264, label: "11d" },
  "12d": { order: 288, label: "12d" },
  "13d": { order: 312, label: "13d" },
  "14d": { order: 336, label: "14d" },
  "15d": { order: 360, label: "15d" },
  "16d": { order: 384, label: "16d" },
  "17d": { order: 408, label: "17d" },
  "18d": { order: 432, label: "18d" },
  "19d": { order: 456, label: "19d" },
  "20d": { order: 480, label: "20d" },
  "21d": { order: 504, label: "21d" },
  "25d": { order: 600, label: "25d" },
  "30d": { order: 720, label: "30d" },
};

const bucketOrder = (b: string) => BUCKET_META[b]?.order ?? 999;
const bucketLabel = (b: string) => BUCKET_META[b]?.label ?? b;

type Row = {
  bucket: string;
  age: string;
  rate: number | null;
  p50: number | null;
  p95: number | null;
  attempts: number;
};

export function SurvivalCurveCard({
  da,
  rows,
  title = "Retrieval by blob age",
}: {
  da: string;
  rows: SurvivalPoint[];
  title?: string;
}) {
  // Daily-only axis: drop the sub-day buckets (immediate/5m/10m/15m/1h/6h) the
  // collectors also emit, so every DA's curve starts at 1d. Retention is a
  // question of DAYS; the fresh-write minutes only add noise at the left edge.
  const ordered = [...rows]
    .filter((r) => /^\d+d$/.test(r.bucket))
    .sort((a, b) => bucketOrder(a.bucket) - bucketOrder(b.bucket));
  // Drop statistical-noise buckets so a single low-sample point can't draw a
  // false cliff (e.g. EigenDA's synthesized "2d" — a handful of spillover
  // probes at 0%, between 1d/3d at 100%). Median-relative so it ADAPTS: a
  // high-sample DA filters its outliers, while a DA whose buckets are all still
  // accumulating (low median) keeps everything and the real cliff stays visible.
  const counts = ordered.map((r) => r.attempts).filter((a) => a > 0).sort((a, b) => a - b);
  const median = counts.length ? counts[Math.floor(counts.length / 2)] : 0;
  const minAttempts = Math.max(5, median * 0.05);
  // Age-horizon cap: plot only up to (documented/measured retention + 2 days).
  // Beyond that a bucket's low rate is just "pruned as designed" (e.g. Celestia
  // 14d = 0%) — a misleading false-cliff on a *retrieval* chart — so we cut it
  // rather than draw it. null cap = no enforced expiry (Avail) → keep everything.
  const capDays = SURVIVAL_DISPLAY_MAX_DAYS[da] ?? null;
  const capHours = capDays != null ? capDays * 24 : Infinity;
  const sorted = ordered.filter(
    (r) => r.attempts >= minAttempts && bucketOrder(r.bucket) <= capHours,
  );

  const data: Row[] = sorted.map((r) => ({
    bucket: r.bucket,
    age: bucketLabel(r.bucket),
    rate: r.success_rate,
    p50: r.p50_latency_ms,
    p95: r.p95_latency_ms,
    attempts: r.attempts,
  }));

  // Max-retained horizon: the longest age still ≥90% retrievable, and whether
  // a later bucket cliffs (<50%) — that pair answers "최대 보관기간이 얼마지?".
  let lastGoodIdx = -1;
  for (let i = 0; i < sorted.length; i++) {
    const rr = sorted[i].success_rate;
    if (rr != null && rr >= 90) lastGoodIdx = i;
  }
  const hasCliff =
    lastGoodIdx >= 0 &&
    sorted.slice(lastGoodIdx + 1).some((r) => r.success_rate != null && r.success_rate < 50);
  const maxLabel = lastGoodIdx >= 0 ? bucketLabel(sorted[lastGoodIdx].bucket) : null;
  const maxCaption = maxLabel
    ? hasCliff
      ? `max retained ≈ ${maxLabel}`
      : `≥ ${maxLabel} retained`
    : null;

  const claimDays = RETENTION_CLAIM_DAYS[da] ?? null;
  const claimNote =
    claimDays != null ? `Documented retention: ${claimDays}d` : "Soft retention, no hard guarantee";

  const archival = archivalFor(da);
  const regime = RETENTION_REGIME[da] ?? null;

  if (data.length === 0) {
    return (
      <div className="gfa-panel">
        <div className="gfa-panel-label">{title}</div>
        <div className="gfa-feed-empty">no data</div>
      </div>
    );
  }

  const points: RoughAreaPoint<Row>[] = data.map((r) => ({
    label: r.age,
    value: r.rate,
    raw: r,
  }));
  const brand = DA_META[da as DaId]?.brand ?? "var(--green)";

  return (
    <div className="gfa-panel survCurveCard">
      <div className="gfa-panel-label">
        {title}
        {regime && <span className={`survRegime tone-${regime.tone}`}>{regime.badge}</span>}
        {maxCaption && <span className={`survCurveMax${hasCliff ? " cliff" : ""}`}>{maxCaption}</span>}
      </div>

      <div className="survCurveChart">
        <RoughArea
          data={points}
          color={brand}
          height={180}
          renderTip={(r) =>
            r ? (
              <>
                <div className="survCurveTipAge">blobs ≤ {r.age} old</div>
                <div className="survCurveTipRate">
                  {r.rate != null ? `${r.rate.toFixed(2)}%` : "—"} retrievable
                </div>
                <div className="survCurveTipRow">
                  <span>p50 {r.p50 != null ? `${r.p50} ms` : "—"}</span>
                  <span>p95 {r.p95 != null ? `${r.p95} ms` : "—"}</span>
                </div>
                <div className="survCurveTipMeta">{r.attempts.toLocaleString()} probes</div>
              </>
            ) : null
          }
        />
      </div>

      <div className="survCurveFoot">
        <span className="survCurveNote">{regime ? regime.caption : claimNote}</span>
        {archival && archival.kind !== "none" && archival.url ? (
          <a
            className="survArchivalLink"
            href={archival.url}
            target="_blank"
            rel="noopener noreferrer"
            title={`${archival.name} — ${archival.note}`}
          >
            {archival.kind === "archive" ? "Recover" : "Explorer"}: {archival.name}
            <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="M6 3.5h6.5V10M12 4L4 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
        ) : archival ? (
          // kind === "none" (EigenDA): no public recovery — warn, don't link.
          <span className="survArchivalNone" title={archival.note}>
            <span aria-hidden="true">⚠</span> No archive
          </span>
        ) : null}
      </div>
    </div>
  );
}
