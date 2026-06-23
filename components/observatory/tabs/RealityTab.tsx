/**
 * Reality tab — BONDA's 5-axis verdict. The default tab (handoff Q4).
 *
 * Master-detail layout, uniform across all four DAs (structural scores come
 * from baselines.ts, so every DA is scored):
 *   - Left (sticky): pentagon Radar (band-colored stars at each vertex) +
 *     the 5-axis breakdown (band color + stars, no raw digits).
 *   - Right: <AxisDetail> — one anchored section per axis with a plain
 *     question, the stakes, why it matters, and a step-by-step walkthrough
 *     of how it breaks. Clicking an axis (radar vertex or breakdown row)
 *     anchor-scrolls to its detail section.
 */

import { getTranslations } from "next-intl/server";
import { RealityExplorer } from "@/components/observatory/RealityExplorer";
import { RoughRadar } from "@/components/observatory/RoughRadar";
import { SignalCard, type SignalState } from "@/components/observatory/SignalCard";
import type { EigendaExtras } from "@/components/EigendaLivenessSafety";
import { localizeAxes, localizeRadarAxes } from "@/lib/observatory/axes";
import { DA_META, type DaId } from "@/lib/observatory/da-meta";
import { computeReality } from "@/lib/observatory/reality";
import type { ObservatorySourceSummary } from "@/lib/api";

export type RealitySignal = {
  /** Axis this signal will eventually feed once methodology lands. */
  axisId: string;
  /** Short value (e.g. "99.8%", "8.1% of blocks"). */
  value: string;
  /** Provenance ("Retrieval rate (24h)", "DAS sampling available"). */
  source: string;
  state: SignalState;
};

type Props = {
  da: DaId;
  /** Live backend summary (feeds computeReality's track-3 metrics). */
  summary?: ObservatorySourceSummary | null;
  /** EigenDA-specific extras — accepted for caller compatibility; unused here. */
  eigendaExtras?: EigendaExtras | null;
  /**
   * Live signals to display when no axis scores exist yet. Order does not
   * matter — we group by axis on render.
   */
  liveSignals?: readonly RealitySignal[];
};

export async function RealityTab({
  da,
  summary = null,
  liveSignals = [],
}: Props) {
  const meta = DA_META[da];
  // All four DAs are scored from the structural baseline (baselines.ts);
  // `scores` is only null for an unknown DA id — the empty branch below is a
  // defensive fallback.
  const scores = computeReality(da, { summary });
  // Server-side translator — resolves locale from i18n/request.ts cookie.
  // RealityTab is server-rendered (no "use client") so this is a single
  // synchronous read per request; the inner AxisBreakdown is "use client"
  // and calls useTranslations() on its own.
  const t = await getTranslations();
  // Pre-compute the i18n strings the inner Radar needs so it stays
  // server-safe (no useTranslations) — see Radar prop defaults.
  const radarLabels = {
    ariaFilledLabel: t("radar.ariaFilled"),
    ariaEmptyLabel: t("radar.ariaEmpty"),
    emptyLabelFull: t("radar.notMeasuredFull"),
    emptyLabelShort: t("radar.notMeasuredShort"),
  };
  // Localized axis definitions for the Radar (pentagon vertex order) and
  // for the live-signal label lookup further down. Built once per render.
  const radarAxes = localizeRadarAxes(t);
  const axesById = localizeAxes(t);

  if (scores) {
    return (
      <div className="stack">
        <RealityExplorer da={da} scores={scores} />
      </div>
    );
  }

  // Honest empty state — Celestia / Avail (Q1, AP1).
  return (
    <div className="stack">
      <div className="realityGrid">
        <section className="notMeasured">
          <h2>
            <span className="nmDot" aria-hidden="true" />
            {t("reality.notMeasuredHeadline", { name: meta.name })}
          </h2>
          <p>
            {t("reality.notMeasuredBody", { name: meta.name })}
          </p>
          <div className="nmPills">
            <span className="nmPill">{t("reality.notMeasuredPillPending")}</span>
            <span className="nmPill">{t("reality.notMeasuredPillLive")}</span>
          </div>
        </section>
        <section className="panel radarPanel">
          <header className="panelHd">
            <h2>{t("reality.shapeTitle")}</h2>
            <span className="panelHdSub">{t("reality.shapeAwaiting")}</span>
          </header>
          <div className="radarWrap">
            <RoughRadar
              axes={radarAxes}
              scores={null}
              brand={meta.brand}
              size={320}
              animate={false}
              ariaLabel={radarLabels.ariaEmptyLabel}
              emptyLabel={radarLabels.emptyLabelFull}
            />
          </div>
        </section>
      </div>
      {liveSignals.length > 0 && (
        <section className="panel">
          <header className="panelHd">
            <h2>{t("reality.liveSignalsTitle")}</h2>
            <span className="panelHdSub">{t("reality.liveSignalsSub")}</span>
          </header>
          <div className="panelBody">
            <div className="evGrid">
              {liveSignals.map((s, i) => {
                const ax = axesById.find((a) => a.id === s.axisId);
                return (
                  <SignalCard
                    key={`${s.axisId}-${i}`}
                    label={ax?.label ?? t("reality.signalLabelFallback")}
                    value={s.value}
                    state={s.state}
                    hint={s.source}
                  />
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
