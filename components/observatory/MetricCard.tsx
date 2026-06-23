/**
 * MetricCard — the canonical metric tile for Phase 4 (§6.2).
 *
 * Every metric on the DA detail tabs renders through this so the visual
 * vocabulary + epistemics are uniform across the four DAs:
 *
 *   value + state color
 *   + coverage badge      (what fraction of the population this measures)
 *   + source badge        (BONDA-probed "ours" vs network-reported)
 *   + 3-layer progressive disclosure:
 *       Layer 1 `plain`  — one plaintext line (L2 user, always visible)
 *       Layer 2 `basis`  — live evidence rows (operator, behind "Evidence")
 *       Layer 3 `method` — calc / vector / formula (researcher, nested fold)
 *
 * Progressive disclosure REPLACES the old Easy/Pro global mode: each reader
 * opens only the depth they need, per-card, instead of a page-wide toggle.
 *
 * Dead / unmeasurable metrics pass `state="unmeasured"` → renders an honest
 * "Not measured" instead of a fake value. Never fabricate a green.
 *
 * Presentational only — call-sites supply value/coverage/source from whatever
 * evidence they have (the backend evidence contract is per-metric, not yet
 * universal), so this component makes no API assumptions.
 */

"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

export type MetricState = "good" | "warn" | "bad" | "unknown" | "unmeasured";

/** Provenance: did BONDA probe this ("ours"), or is it network-reported? */
export type MetricSource = "bonda" | "network" | "mixed";

export type MetricCardProps = {
  /** Short uppercase metric name. */
  label: string;
  /** Formatted display value. Ignored when state==="unmeasured". */
  value?: React.ReactNode;
  /** Small caption under the value (e.g. "p95 1.2s", "of 88K blobs"). */
  sub?: React.ReactNode;
  state?: MetricState;
  /**
   * Coverage of the measured population. `pct` renders as "{pct}% coverage";
   * `label` overrides with custom text (e.g. "81% verified / 19% not attempted").
   */
  coverage?: { pct?: number | null; label?: string } | null;
  /** Provenance badge. `sourceLabel` overrides the default ours/network text. */
  source?: MetricSource | null;
  sourceLabel?: string;
  /** Layer 1 — one plaintext line for the L2 user. Always visible. */
  plain?: React.ReactNode;
  /** Layer 2 — live evidence rows. Use <MetricRow> children. */
  basis?: React.ReactNode;
  /** Layer 3 — calc / formula / threat vector. Nested fold under Evidence. */
  method?: React.ReactNode;
  /** Optional inline viz (sparkline, mini chart) shown under the value. */
  spark?: React.ReactNode;
  /** Reason shown when state==="unmeasured" (why we can't measure it). */
  unmeasuredReason?: React.ReactNode;
  className?: string;
};

export function MetricCard({
  label,
  value,
  sub,
  state = "unknown",
  coverage,
  source,
  sourceLabel,
  plain,
  basis,
  method,
  spark,
  unmeasuredReason,
  className,
}: MetricCardProps) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const unmeasured = state === "unmeasured";
  const hasEvidence = !unmeasured && (basis != null || method != null);

  return (
    <div
      className={`mc${className ? ` ${className}` : ""}`}
      data-state={state}
    >
      <div className="mc-head">
        <span className="mc-label">{label}</span>
        <span className="mc-badges">
          {source ? (
            <span className={`mc-badge mc-src mc-src-${source}`}>
              {sourceLabel ?? t(`metric.${source}`)}
            </span>
          ) : null}
          {coverage ? (
            <span className="mc-badge mc-cov">
              {coverage.label ??
                t("metric.coverage", { pct: fmtPct(coverage.pct) })}
            </span>
          ) : null}
        </span>
      </div>

      {unmeasured ? (
        <div className="mc-unmeasured">
          <span className="mc-unmeasured-tag">{t("metric.notMeasured")}</span>
          {unmeasuredReason ? (
            <span className="mc-unmeasured-why">{unmeasuredReason}</span>
          ) : null}
        </div>
      ) : (
        <>
          <div className="mc-value-row">
            <span className="mc-value">{value ?? "—"}</span>
            {sub ? <span className="mc-sub">{sub}</span> : null}
          </div>
          {spark ? <div className="mc-spark">{spark}</div> : null}
          {plain ? <p className="mc-plain">{plain}</p> : null}
        </>
      )}

      {hasEvidence ? (
        <>
          <button
            type="button"
            className="mc-toggle"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
          >
            <span className="mc-toggle-caret" aria-hidden="true">
              {open ? "▾" : "▸"}
            </span>
            {open ? t("metric.hideEvidence") : t("metric.showEvidence")}
          </button>
          {open ? (
            <div className="mc-evidence">
              {basis ? <div className="mc-basis">{basis}</div> : null}
              {method ? (
                <details className="mc-method">
                  <summary>{t("metric.method")}</summary>
                  <div className="mc-method-body">{method}</div>
                </details>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/** A key/value evidence row for use inside MetricCard `basis` / `method`. */
export function MetricRow({
  k,
  v,
}: {
  k: React.ReactNode;
  v: React.ReactNode;
}) {
  return (
    <div className="mc-row">
      <span className="mc-row-k">{k}</span>
      <span className="mc-row-v">{v}</span>
    </div>
  );
}

function fmtPct(pct?: number | null): string {
  if (pct == null || !Number.isFinite(pct)) return "—";
  return pct >= 99.95 ? "100" : pct.toFixed(pct < 10 ? 1 : 0);
}
