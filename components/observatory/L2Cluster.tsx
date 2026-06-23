/**
 * L2 customer cluster (Detail-page identity-header slot).
 *
 * Renders the first 5 L2 logos as direct links to each L2's official block
 * explorer (handoff §3.2). Any remaining L2s collapse behind a "+N" pill that
 * opens a popover on hover/focus.
 *
 * Popover opens **left** (anchored to the right edge of `+N`) because this
 * cluster lives in the right side of the identity header — opening right
 * would clip outside the viewport.
 *
 * i18n: marked "use client" so `useTranslations()` works (DaDetailShell, the
 * only call site, is already a client component — no SSR cost added). The
 * inner L2Link receives the formatted title via prop instead of calling
 * `t()` directly per item — keeps it a dumb leaf.
 */

"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { DA_TVS_SNAPSHOT, type L2Customer } from "@/lib/da-tvs";
import type { DaId } from "@/lib/observatory/da-meta";
import { l2ExplorerUrl } from "@/lib/observatory/l2-explorer";

function L2Link({ l, title }: { l: L2Customer; title: string }) {
  return (
    <a
      className="l2link"
      href={l2ExplorerUrl(l.slug)}
      target="_blank"
      rel="noopener noreferrer"
      title={title}
    >
      <Image
        src={`/logos/l2/${l.slug}.png`}
        alt={l.name}
        width={20}
        height={20}
        unoptimized
      />
    </a>
  );
}

export function L2Cluster({ da }: { da: DaId }) {
  const t = useTranslations();
  const all = DA_TVS_SNAPSHOT[da]?.l2s ?? [];
  if (all.length === 0) return null;
  const visible = all.slice(0, 5);
  const overflow = all.slice(5);

  return (
    <div className="dhL2">
      <div className="dhL2Label">{t("cluster.label")}</div>
      <div className="dhL2Row">
        {visible.map((l) => (
          <L2Link
            key={l.slug}
            l={l}
            title={t("card.explorerTitle", { name: l.name })}
          />
        ))}
        {overflow.length > 0 && (
          <span
            className="idL2more"
            tabIndex={0}
            aria-label={t("cluster.moreAria", { n: overflow.length })}
            role="button"
          >
            +{overflow.length}
            <span className="l2pop" role="tooltip">
              <span className="l2popHd">
                {t("cluster.moreHeader", { n: overflow.length })}
              </span>
              <span className="l2popGrid">
                {overflow.map((l) => (
                  <L2Link
                    key={l.slug}
                    l={l}
                    title={t("card.explorerTitle", { name: l.name })}
                  />
                ))}
              </span>
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
