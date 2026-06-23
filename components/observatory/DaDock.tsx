/**
 * <DaDock> — floating bottom-right palette for switching between DA detail
 * pages. Direct port of design_handoff_da_observatory/prototype/palette.jsx.
 *
 * Why it exists (handoff §1, item 5):
 *   The Detail page is deep — getting from one DA's Detail to another's
 *   normally means going back to Overview and clicking another card. The
 *   dock keeps all 4 DAs one click away plus a "Compare all" shortcut
 *   back to Overview. It only makes sense on Detail; never mount on
 *   Overview itself (the comparison board IS the switcher there).
 *
 * Collapsed state:
 *   Clicking the down-chevron collapses to a single round button showing
 *   the current DA's logo with an up-chevron badge. Clicking it expands.
 *   State is local to the component (URL state would survive reloads but
 *   feels heavy for an ephemeral UI affordance).
 *
 * Navigation:
 *   `useRouter().push('/da/<id>?tab=<activeTab>')` for DA buttons — the current
 *   tab is carried so switching DA keeps the same tab instead of snapping back
 *   to Summary (the detail page seeds its tab from `?tab=`). `'/'` for Compare
 *   all. No prefetching here on purpose — these are 5 routes and the page is
 *   already heavy enough that the user expects a fetch when switching.
 */

"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type CSSProperties } from "react";

import { DA_META, DA_ORDER, type DaId } from "@/lib/observatory/da-meta";

type Props = {
  /**
   * The DA currently being viewed (active-ring + collapsed icon). Omitted when
   * the dock is mounted on the Overview page — there is no "current" DA there,
   * so no DA button is ringed and the "Overview" shortcut is marked active.
   */
  current?: DaId;
  /**
   * The tab the user is currently on (summary/activity/trust/threat). Carried
   * into the destination URL so switching DA keeps the same tab instead of
   * resetting to Summary. Optional — omitted → navigate without a tab param.
   */
  activeTab?: string;
};

export function DaDock({ current, activeTab }: Props) {
  const router = useRouter();
  const t = useTranslations();
  const [open, setOpen] = useState(true);
  // No `current` → mounted on Overview (the comparison board itself is the
  // switcher there); ring the "Overview" shortcut instead of a DA button.
  const onOverview = !current;

  if (!open) {
    return (
      <div className="daDock collapsed">
        <button
          type="button"
          className="dockToggle"
          onClick={() => setOpen(true)}
          title={t("dock.switchDa")}
          aria-label={t("dock.openSwitcher")}
        >
          {current ? (
            <Image
              src={`/logos/da/${current}.png`}
              alt=""
              width={24}
              height={24}
              unoptimized
            />
          ) : (
            <Image
              src="/logos/brand/bonda.png"
              alt=""
              width={18}
              height={24}
              unoptimized
            />
          )}
          <span className="dockUp" aria-hidden="true">
            ⌃
          </span>
        </button>
      </div>
    );
  }

  return (
    <nav className="daDock" aria-label={t("dock.dockAria")}>
      <button
        type="button"
        className="dockToggle slim"
        onClick={() => setOpen(false)}
        title={t("dock.collapse")}
        aria-label={t("dock.collapseAria")}
      >
        <svg
          width="14"
          height="9"
          viewBox="0 0 14 9"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M1 2L7 7L13 2"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <span className="dockDivider" aria-hidden="true" />
      {DA_ORDER.map((id) => {
        const meta = DA_META[id];
        const on = id === current;
        // --ddc is the CSS var the .on rule reads to paint the brand-coloured
        // ring (box-shadow). Inlined here because the colour varies per DA
        // and we don't want 4 dedicated CSS rules for it.
        const style: CSSProperties | undefined = on
          ? ({ ["--ddc" as string]: meta.brand } as CSSProperties)
          : undefined;
        return (
          <button
            key={id}
            type="button"
            className={on ? "on" : ""}
            style={style}
            onClick={() =>
              router.push(activeTab ? `/da/${id}?tab=${activeTab}` : `/da/${id}`)
            }
            title={meta.name}
            aria-current={on ? "page" : undefined}
          >
            <Image
              src={`/logos/da/${id}.png`}
              alt={meta.name}
              width={21}
              height={21}
              unoptimized
            />
            <span className="dockLabel">{meta.name}</span>
          </button>
        );
      })}
      <span className="dockDivider" aria-hidden="true" />
      <button
        type="button"
        className={`dockHome${onOverview ? " on" : ""}`}
        onClick={() => router.push("/")}
        title={t("dock.compareAll")}
        aria-label={t("dock.compareAllAria")}
        aria-current={onOverview ? "page" : undefined}
      >
        <Image
          src="/logos/brand/bonda.png"
          alt=""
          width={16}
          height={21}
          unoptimized
        />
        <span className="dockLabel">{t("dock.compareAll")}</span>
      </button>
    </nav>
  );
}

/**
 * Page title — for tab discoverability. We don't currently use this as a
 * tooltip but keep the export so a future "DA dock" key shortcut can refer
 * to it without re-typing the strings.
 */
DaDock.displayName = "DaDock";
