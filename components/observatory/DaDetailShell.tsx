/**
 * <DaDetailShell> — the common Detail-page skeleton.
 *
 * Slots, every DA, same order:
 *   1. Identity header (logo + name + type · TVS/L2 stats · L2Cluster)
 *   2. Tab bar — Summary / Activity / Trust / Threat (Summary = verdict; the
 *      other three are evidence). One tab shown at a time.
 *   3. The active tab's body (caller passes pre-built ReactNodes).
 *
 * Tab state is LOCAL useState seeded from a server-read `?tab=` param
 * (initialTabParam) — no useSearchParams here (avoids the task#4 dehydrated-
 * suspense crash). The chrome is intentionally flat/box-free (globals.css);
 * the tab bar carries section identity.
 */

"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { DaDock } from "@/components/observatory/DaDock";
import { L2Cluster } from "@/components/observatory/L2Cluster";
import { DA_TVS_SNAPSHOT } from "@/lib/da-tvs";
import type { DaId } from "@/lib/observatory/da-meta";
import { DA_META } from "@/lib/observatory/da-meta";
import { formatTvsUsd } from "@/lib/observatory/format";

type TabKey = "summary" | "activity" | "trust" | "threat";

const TABS: { key: TabKey; messageKey: string }[] = [
  { key: "summary", messageKey: "shell.tabSummary" },
  { key: "activity", messageKey: "shell.tabActivity" },
  { key: "trust", messageKey: "shell.tabTrust" },
  { key: "threat", messageKey: "shell.tabThreat" },
];

// Legacy `?tab=` slugs → keys (Reality→Summary, Liveness→Activity, Safety→Trust).
function normalizeTab(v: string | null): TabKey {
  switch (v) {
    case "summary":
    case "activity":
    case "trust":
    case "threat":
      return v;
    case "reality":
      return "summary";
    case "liveness":
    case "liveness-safety":
      return "activity";
    case "safety":
      return "trust";
    default:
      return "summary";
  }
}

export type DaDetailShellProps = {
  da: DaId;
  /** Raw `?tab=` value read on the SERVER (page.tsx); seeds the initial tab. */
  initialTabParam?: string;
  /** Accepted for caller compatibility; not rendered. */
  heartbeat?: string | null;
  /** Accepted for caller compatibility; not rendered. */
  freshnessLagSeconds?: number | null;
  summary: ReactNode;
  activity: ReactNode;
  trust: ReactNode;
  threat: ReactNode;
};

export function DaDetailShell({
  da,
  initialTabParam,
  summary,
  activity,
  trust,
  threat,
}: DaDetailShellProps) {
  const t = useTranslations();
  const [activeTab, setActiveTab] = useState<TabKey>(() =>
    normalizeTab(initialTabParam ?? null),
  );

  const meta = DA_META[da];
  const tvs = DA_TVS_SNAPSHOT[da];
  const l2Count = tvs?.l2s.length ?? 0;
  const tvsLabel = formatTvsUsd(tvs?.tvs_usd ?? null);

  return (
    <div className="stack">
      <header className="detailHead">
        <div className="dhLeft">
          <Image
            src={`/logos/da/${meta.id}.png`}
            alt=""
            width={44}
            height={44}
            unoptimized
            className="dhLogo"
          />
          <div className="dhName">
            <h1>{meta.name}</h1>
            <div className="dhMeta">
              <span>{meta.type}</span>
            </div>
          </div>
        </div>
        <div className="dhStats">
          <div className="dhStat">
            <div className="dhStatK">TVS</div>
            <div className="dhStatV mono">{tvsLabel}</div>
          </div>
          <div className="dhStat">
            <div className="dhStatK">L2s</div>
            <div className="dhStatV mono">{l2Count}</div>
          </div>
          <L2Cluster da={da} />
        </div>
      </header>

      <div className="observTabRow">
        <nav className="observTabBar" aria-label={t("shell.tabsAria")}>
          {TABS.map((tab) => {
            const active = tab.key === activeTab;
            return (
              <button
                key={tab.key}
                type="button"
                className={active ? "observTab on" : "observTab"}
                onClick={() => setActiveTab(tab.key)}
                aria-current={active ? "page" : undefined}
              >
                {t(tab.messageKey)}
              </button>
            );
          })}
        </nav>
      </div>

      <div key={activeTab}>
        {activeTab === "summary"
          ? summary
          : activeTab === "activity"
            ? activity
            : activeTab === "trust"
              ? trust
              : threat}
      </div>

      <DaDock current={da} activeTab={activeTab} />
    </div>
  );
}
