/**
 * <DaCard> — single-DA comparison card for the Overview 4-DA board.
 *
 * Handoff PR #2 (§3.1 / §8 row 2). Direct TSX translation of the prototype's
 * `DaCard` (prototype/overview.jsx). The visual signature is the pentagon
 * radar — that's what makes the 4 DAs comparable at a glance.
 *
 * Card-as-button pattern:
 *   The whole card is clickable (navigates to `/da/{id}`), but the L2 logos
 *   inside MUST stay clickable as their own external `<a>` links. We can't
 *   nest <a> inside <a>, so we use `role="link"` + onClick + onKeyDown on
 *   the outer <article>, and the L2 anchors stop event propagation.
 *
 * Top-right facts (handoff: 24h table removed):
 *   The old overview ranked DAs on measured 24h throughput/cost, but 24h
 *   volume understates a layer's worth (EigenDA posts little yet has a huge
 *   ceiling). We now surface two static "why use it" facts in the stats row:
 *   the protocol MAX throughput (capacity, not demand) and the fee model.
 *
 * Empty-state contract:
 *   `computeReality` scores all four DAs, so `scores` is never null here and
 *   the "not yet scored" footer pill is currently inert. We keep the branch
 *   so a future DA that genuinely lacks a score degrades gracefully rather
 *   than rendering a misleading zero-filled radar.
 */

"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { CSSProperties, KeyboardEvent, MouseEvent } from "react";

import { Radar } from "@/components/observatory/Radar";
import { localizeAxes } from "@/lib/observatory/axes";
import { DA_META, type DaId } from "@/lib/observatory/da-meta";
import { computeReality } from "@/lib/observatory/reality";
import type { ObservatorySourceSummary } from "@/lib/api";
import { DA_TVS_SNAPSHOT, TOP_L2_VISIBLE } from "@/lib/da-tvs";
import { l2ExplorerUrl } from "@/lib/observatory/l2-explorer";
import { formatTvsUsd } from "@/lib/observatory/format";

type DaCardProps = {
  da: DaId;
  rank: number;
  /** Heartbeat string from `ObservatorySourceSummary` ("healthy" / "degraded" / "down"). */
  heartbeat: string | null;
  /** Full summary row — feeds the live radar score (Phase 2). */
  summary: ObservatorySourceSummary | null;
};

export function DaCard({ da, rank, summary }: DaCardProps) {
  const router = useRouter();
  const t = useTranslations();
  const meta = DA_META[da];
  const tvs = DA_TVS_SNAPSHOT[da];
  // Structural radar score for all four DAs. eth/eigenda blend a live signal
  // from `summary`; cel/avail use static constants (see reality.ts).
  const scores = computeReality(da, { summary });
  // Pricing-model copy is keyed by DaId (card.feeEthereum / feeEigenda / …).
  const feeByDa: Record<DaId, string> = {
    ethereum: t("card.feeEthereum"),
    eigenda: t("card.feeEigenda"),
    celestia: t("card.feeCelestia"),
    avail: t("card.feeAvail"),
  };
  const all = tvs?.l2s ?? [];
  const visible = all.slice(0, TOP_L2_VISIBLE);
  const overflowCount = Math.max(0, all.length - TOP_L2_VISIBLE);
  const empty = scores == null;
  // Defer the "+N" overflow popover's logo <img>s until the user first opens it
  // (hover/focus). They sit in a visibility:hidden popover the browser would
  // otherwise still fetch on first paint — ~50 extra logo requests across the
  // 4 Overview cards, the bulk of the "logos render slowly" cost.
  const [l2PopOpen, setL2PopOpen] = useState(false);

  const open = () => router.push(`/da/${da}`);

  const onCardClick = (e: MouseEvent<HTMLElement>) => {
    // Ignore clicks that bubbled up from inner interactive elements
    // (L2 logo links, the "+N" overflow pill).
    if ((e.target as HTMLElement).closest("a, .idL2more")) return;
    open();
  };

  const onCardKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open();
    }
  };

  // CSS var --accent powers the 3px brand-coloured border-top on the card.
  // Inlined via `style` because the brand color varies per-card and we don't
  // want to multiply CSS classes for the 4 known DAs.
  const cardStyle: CSSProperties = { ["--accent" as string]: meta.brand };

  return (
    <article
      className="daCard"
      style={cardStyle}
      role="link"
      tabIndex={0}
      aria-label={t("card.openAria", { name: meta.name })}
      onClick={onCardClick}
      onKeyDown={onCardKeyDown}
    >
      <div className="dcTop">
        <Image
          src={`/logos/da/${da}.png`}
          alt=""
          width={32}
          height={32}
          unoptimized
          className="idLogo"
        />
        <div className="dcName">
          <b>{meta.name}</b>
          <span>{meta.type}</span>
        </div>
        <span className="idRank">#{rank}</span>
      </div>

      {/* Left column (TVS/L2s + L2 logos) and right column (Max/Fee facts)
       * sit side-by-side, top-aligned, so the L2 logo strip lands on the same
       * line as the fee value rather than dropping below the facts block. */}
      <div className="dcMeta">
        <div className="dcMetaMain">
          <div className="dcStats">
            <div className="dcStat">
              <div className="dcStatK">TVS</div>
              <div className="dcStatV mono">{formatTvsUsd(tvs?.tvs_usd ?? null)}</div>
            </div>
            <div className="dcStat">
              <div className="dcStatK">L2s</div>
              <div className="dcStatV mono">{all.length}</div>
            </div>
          </div>

          {visible.length > 0 && (
            <div className="idL2s">
          {visible.map((l) => (
            <a
              key={l.slug}
              className="l2link"
              href={l2ExplorerUrl(l.slug)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              title={t("card.explorerTitle", { name: l.name })}
              aria-label={t("card.explorerAria", { name: l.name })}
            >
              <Image
                src={`/logos/l2/${l.slug}.png`}
                alt=""
                width={19}
                height={19}
                unoptimized
              />
            </a>
          ))}
          {overflowCount > 0 && (
            // Hover popover on "+N" — reveals every remaining L2 with the
            // same click-to-explorer behaviour as the visible ones. Same
            // `.idL2more` / `.l2pop` markup the L2Cluster (Detail header)
            // already uses, so the CSS is shared.
            //
            // Wrapped in tabIndex={0} + role="button" so keyboard users
            // can open it via focus (`:focus-within` is on the CSS rule).
            // onClick stops propagation so opening the popover doesn't
            // also navigate the card to the Detail route.
            <span
              className="idL2more"
              tabIndex={0}
              role="button"
              aria-label={t("card.moreL2sAria", { n: overflowCount })}
              onMouseEnter={() => setL2PopOpen(true)}
              onFocus={() => setL2PopOpen(true)}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                // Don't let the Enter/Space inside the pill trigger the
                // outer card-as-button navigation.
                if (e.key === "Enter" || e.key === " ") e.stopPropagation();
              }}
            >
              +{overflowCount}
              <span className="l2pop" role="tooltip">
                <span className="l2popHd">
                  {t("cluster.moreHeader", { n: overflowCount })}
                </span>
                <span className="l2popGrid">
                  {l2PopOpen && all.slice(TOP_L2_VISIBLE).map((l) => (
                    <a
                      key={l.slug}
                      className="l2link"
                      href={l2ExplorerUrl(l.slug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      title={t("card.explorerTitle", { name: l.name })}
                      aria-label={t("card.explorerAria", { name: l.name })}
                    >
                      <Image
                        src={`/logos/l2/${l.slug}.png`}
                        alt={l.name}
                        width={22}
                        height={22}
                        unoptimized
                      />
                    </a>
                  ))}
                </span>
              </span>
            </span>
          )}
            </div>
          )}
        </div>

        {/* Right column: protocol MAX capacity (not measured demand) + fee
         * model. data-tip drives the hover note (card tooltip). */}
        <div className="dcFacts">
          <div className="dcFact" aria-label={t("card.maxNote")}>
            <div className="dcFactK">{t("card.maxLabel")}</div>
            <div className="dcFactV">
              {meta.maxThroughput}
              <span className="dcFactU"> {t("card.throughputUnitGbh")}</span>
            </div>
          </div>
          <div className="dcFact" aria-label={t("card.feeNote")}>
            <div className="dcFactK">{t("card.feeLabel")}</div>
            <div className="dcFactV dcFactFee">{feeByDa[da]}</div>
          </div>
        </div>
      </div>

      <div className="dcRadar">
        <Radar
          axes={localizeAxes(t)}
          scores={scores}
          brand={meta.brand}
          size={230}
          labels="name"
          ariaFilledLabel={t("radar.ariaFilled")}
          ariaEmptyLabel={t("radar.ariaEmpty")}
          emptyLabelShort={t("radar.notMeasuredShort")}
        />
      </div>

      <div className="dcFoot">
        {empty ? (
          <span className="dcNotMeasured">{t("card.notYetScored")}</span>
        ) : (
          <span className="dcArrow">
            {t("card.open")} <span aria-hidden="true">→</span>
          </span>
        )}
      </div>
    </article>
  );
}
