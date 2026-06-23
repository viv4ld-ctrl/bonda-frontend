/**
 * Overview — 4-DA comparison board (handoff PR #2 / §3.1).
 *
 * What changed vs the pre-PR-#2 home page:
 *   - Hero rebranded to the handoff copy ("DA Reliability Observatory" /
 *     "Data availability" / lede). The page is the product surface; the
 *     wordmark already lives in the topbar.
 *   - Per-DA `<DARow>` list (a horizontal row of metric tiles) replaced by
 *     a 4-card `.cmpRow` board, each card carrying a pentagon `<Radar>`.
 *     The radar is THE signature — every DA is comparable at one glance.
 *   - "Honest empty" note (handoff Q1 / AP1): Cel/Avail render with
 *     `scores = null`, so we call out the prereq (methodology PR) explicitly
 *     instead of letting their hatched radars feel like a bug.
 *
 * Backend behaviour is unchanged — we still call `getObservatorySummary()`
 * to fetch per-DA heartbeat/freshness for the card footers, and we still
 * sort the cards by TVS desc so the largest DA leads.
 *
 * Note: the legacy `?intro=1` link to re-open the welcome overlay is gone
 * from this hero (the eyebrow now matches the prototype). If you need it
 * back, wire `<WelcomeOverlay>` to a separate trigger in the topbar.
 */

import { getTranslations } from "next-intl/server";
import { AutoRefresh } from "@/components/AutoRefresh";
import { RoughBars } from "@/components/observatory/RoughBars";
import { ErrorState } from "@/components/ErrorState";
import { WelcomeOverlay } from "@/components/WelcomeOverlay";
import { DaCard } from "@/components/observatory/DaCard";
import { DaDock } from "@/components/observatory/DaDock";
import { DA_META, DA_ORDER, type DaId } from "@/lib/observatory/da-meta";
import {
  getObservatorySummary,
  type ObservatorySourceSummary,
} from "@/lib/api";
import { DA_TVS_SNAPSHOT } from "@/lib/da-tvs";
import { formatTvsUsd } from "@/lib/observatory/format";
import { computeReality } from "@/lib/observatory/reality";

export const revalidate = 10;
export const dynamic = "force-dynamic";

function formatCount(v: number): string {
  return v.toLocaleString();
}

// Donut segments — order follows DA_ORDER so the colour story is consistent
// with every other place in the Observatory (radar, cards, DA palette dock).
//
// We trim the trailing " DA" from the donut legend (matches the prototype's
// `name.replace(" DA", "")` hack in overview.jsx). The full "Ethereum DA"
// reads as repetitive next to "EigenDA" / "Celestia" / "Avail"; "Ethereum"
// alone is unambiguous in the DA-layers context.
const trimDa = (n: string) => n.replace(/ DA$/, "");

const TVS_SEGMENTS = DA_ORDER.map((id) => ({
  label: trimDa(DA_META[id].name),
  value: DA_TVS_SNAPSHOT[id].tvs_usd,
  color: DA_META[id].brand,
  valueLabel: formatTvsUsd(DA_TVS_SNAPSHOT[id].tvs_usd),
}));

const L2_ADOPTION_SEGMENTS = DA_ORDER.map((id) => ({
  label: trimDa(DA_META[id].name),
  value: DA_TVS_SNAPSHOT[id].l2s.length,
  color: DA_META[id].brand,
  valueLabel: formatCount(DA_TVS_SNAPSHOT[id].l2s.length),
}));

const TVS_TOTAL = TVS_SEGMENTS.reduce((s, x) => s + x.value, 0);
const L2_TOTAL = L2_ADOPTION_SEGMENTS.reduce((s, x) => s + x.value, 0);

export default async function OverviewPage() {
  // Server-side translator. next-intl resolves the locale via i18n/request.ts
  // (cookie-based) so the same call returns EN or KO depending on the
  // visitor — no separate code path per locale.
  const t = await getTranslations();
  let summaries: ObservatorySourceSummary[] = [];
  let fetchError: unknown = null;
  try {
    const resp = await getObservatorySummary();
    summaries = resp.sources;
  } catch (e) {
    fetchError = e;
  }

  // Index by source so cards can look up their per-DA heartbeat in O(1).
  const byId = new Map<string, ObservatorySourceSummary>(
    summaries.map((s) => [s.source, s])
  );

  // Render the 4 DAs in the canonical DA_ORDER (TVS desc) — handoff §3.1.
  // The board is a stable 4-up grid, so a backend hiccup that returns
  // fewer summaries must NOT collapse the board to 3 cards.
  const cards = DA_ORDER.map((id, idx) => ({
    da: id as DaId,
    rank: idx + 1,
    summary: byId.get(id) ?? null,
  }));

  const degraded = summaries.filter(
    (s) => s.heartbeat_status === "degraded" || s.heartbeat_status === "down"
  );
  // Surface the "honest" callout when ANY DA has null scores — that's the
  // case we want users to understand, regardless of whether the backend
  // returned a summary for those DAs or not.
  const partial = DA_ORDER.filter(
    (id) => computeReality(id, { summary: byId.get(id) ?? null }) == null
  ).map((id) => DA_META[id].name);

  // Fetch failed AND we have nothing cached → fall back to the global error
  // surface. The 4-DA board can't say anything useful without per-card data,
  // and showing 4 cards with "unknown" heartbeat is worse than admitting
  // the dashboard is down.
  if (fetchError && summaries.length === 0) {
    // The guide is a static primer, not backend data, so keep it reachable even
    // when the dashboard itself can't load (otherwise the topbar Guide link
    // dead-ends on the error screen).
    return (
      <>
        <WelcomeOverlay />
        <ErrorState error={fetchError} />
      </>
    );
  }

  return (
    <div className="stack">
      <WelcomeOverlay />
      <AutoRefresh intervalMs={15000} />

      <section className="pageHero">
        <div className="overviewIntro">
          {/* Hero title — the 24h comparison table that used to live here was
           * removed (24h volume understates a layer's worth). The page title
           * now headlines the left column; the per-DA "why use it" facts moved
           * onto each DaCard (max capacity + fee model). */}
          <h1>{t("overview.headline")}</h1>
          <p>{t("overview.lede")}</p>
        </div>
        <div className="heroShares">
          <div className="shareCard">
            <p className="shareEyebrow">{t("overview.donutTvsTitle")}</p>
            <div className="shareTotal">
              <strong>{formatTvsUsd(TVS_TOTAL)}</strong>
              <span>{t("overview.donutTvsTotal")}</span>
            </div>
            <RoughBars bars={TVS_SEGMENTS} labelWidth={86} valueWidth={86} rowHeight={27} scale="sqrt" minFraction={0.05} showPct />
          </div>
          <div className="shareCard">
            <p className="shareEyebrow">{t("overview.donutL2Title")}</p>
            <div className="shareTotal">
              <strong>{formatCount(L2_TOTAL)}</strong>
              <span>{t("overview.donutL2Total")}</span>
            </div>
            <RoughBars bars={L2_ADOPTION_SEGMENTS} labelWidth={86} valueWidth={52} rowHeight={27} showPct />
          </div>
        </div>
      </section>

      {/* The comparison board — 4 DAs side by side, each a pentagon radar. */}
      <div className="cmpRow">
        {cards.map(({ da, rank, summary }) => (
          <DaCard
            key={da}
            da={da}
            rank={rank}
            heartbeat={summary?.heartbeat_status ?? null}
            summary={summary}
          />
        ))}
      </div>

      {/* Honest scenario-B note — only when at least one DA is unscored.
       * Headline + body live in messages JSON; we pass partial DA names +
       * the relevant code file as ICU placeholders so KO/EN keep parity.
       * The body string contains the literal "lib/thresholds.ts" because
       * file paths aren't translatable — same placeholder both languages. */}
      {partial.length > 0 && (
        <div className="honestNote" role="note">
          <span className="hi" aria-hidden="true">
            ◐
          </span>
          <span className="ht">
            <b>
              {t("overview.honestNoteHeadline", {
                names: partial.join(" & "),
              })}
            </b>{" "}
            {t("overview.honestNoteBody", { file: "lib/thresholds.ts" })}
          </span>
        </div>
      )}

      {/*
       * Degraded-source banner stays (operationally useful) but we no longer
       * footer the "manual snapshot 2026-05-20, L2BEAT" line — the snapshot
       * date moved to a comment in lib/da-tvs.ts where it belongs, and the
       * dashboard surface should read as today's data unless a source is
       * actually degraded.
       */}
      {degraded.length > 0 && (
        <p className="overviewMeta">
          <span style={{ color: "var(--risk-elev, #b54708)" }}>
            {t("overview.degradedBanner", {
              names: degraded.map((d) => d.source).join(", "),
            })}
          </span>
        </p>
      )}

      {/* Floating bottom-right DA switcher — mounted here too so users can jump
       * straight into any DA's detail page without first clicking a card. No
       * `current` prop → the dock rings its "Overview" shortcut (you are here). */}
      <DaDock />
    </div>
  );
}
