/**
 * Threat tab — structural risk catalog + DFD visualization.
 *
 * Vulnerability-tier threats produce Layer 3 deductions in the 5-axis model
 * (see reality.ts). This tab displays the full threat catalog per DA.
 * The page's server component picks the right threat dataset per DA and
 * passes a pre-built panel as `children`.
 */

import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import type { DaId } from "@/lib/observatory/da-meta";
import { DA_META } from "@/lib/observatory/da-meta";

type Props = {
  da: DaId;
  children?: ReactNode;
};

export async function ThreatTab({ da, children }: Props) {
  const meta = DA_META[da];
  if (!children) {
    const t = await getTranslations();
    return (
      <section className="panel">
        <header className="panelHd">
          <h2>{t("threat.modelTitle")}</h2>
          <span className="panelHdSub">{t("threat.modelSub")}</span>
        </header>
        <div className="panelBody">
          <p className="evMutedNote">
            {t("threat.fallback", { name: meta.name })}
          </p>
        </div>
      </section>
    );
  }
  return <div className="stack">{children}</div>;
}
