/**
 * Activity tab — "is the network producing & posting data?" — evidence.
 *
 * EigenDA and Ethereum are recast as a question→evidence master-detail
 * (<QuestionExplorer>): plain-language questions on the left, a mixed bundle of
 * real evidence (KPI / bars / donut / survival / table / explorable time-series
 * with toggles and 24H/7D/30D ranges) on the right. The remaining DAs keep their
 * existing bespoke panel (mounted via `extras`) until they are migrated.
 */

import { getTranslations } from "next-intl/server";
import type { ObservatorySourceSummary, EthereumClientDiversity, SurvivalRow } from "@/lib/api";
import type { DaId } from "@/lib/observatory/da-meta";
import { DA_META } from "@/lib/observatory/da-meta";
import type { EigendaExtras } from "@/components/EigendaLivenessSafety";
import type { EthSecurityInitial } from "@/app/eth-da-security/_panels/EthDaSecurityPanels";
import type { AvailExtras } from "@/app/da/[da]/page";
import { buildEigendaEvidence } from "@/lib/observatory/eigendaEvidence";
import { buildEthereumEvidence } from "@/lib/observatory/ethereumEvidence";
import { buildCelestiaEvidence, type CelestiaEvidenceData } from "@/lib/observatory/celestiaEvidence";
import { buildAvailEvidence } from "@/lib/observatory/availEvidence";
import { QuestionExplorer } from "@/components/observatory/QuestionExplorer";

type Props = {
  da: DaId;
  summary: ObservatorySourceSummary | null;
  eigendaExtras?: EigendaExtras | null;
  ethereumSecurity?: Partial<EthSecurityInitial> | null;
  ethereumClientDiversity?: EthereumClientDiversity | null;
  celestiaData?: CelestiaEvidenceData | null;
  availExtras?: AvailExtras | null;
  survival?: SurvivalRow[] | null;
  extras?: React.ReactNode;
};

export async function LivenessTab({ da, summary, eigendaExtras = null, ethereumSecurity = null, ethereumClientDiversity = null, celestiaData = null, availExtras = null, survival = null, extras }: Props) {
  const meta = DA_META[da];
  const t = await getTranslations();

  if (da === "eigenda") {
    const bundle = buildEigendaEvidence(eigendaExtras, summary);
    return <div className="stack"><QuestionExplorer questions={bundle.activity} accent="var(--da-eigenda, #1f3a8a)" da={da} /></div>;
  }
  if (da === "ethereum") {
    const bundle = buildEthereumEvidence(ethereumSecurity, ethereumClientDiversity, summary);
    return <div className="stack"><QuestionExplorer questions={bundle.activity} accent="var(--da-ethereum, #475569)" da={da} /></div>;
  }
  if (da === "celestia" && celestiaData) {
    const bundle = buildCelestiaEvidence(celestiaData, summary);
    return <div className="stack"><QuestionExplorer questions={bundle.activity} accent="var(--da-celestia, #6941c6)" da={da} /></div>;
  }
  if (da === "avail" && availExtras) {
    const bundle = buildAvailEvidence(availExtras, survival, summary);
    return <div className="stack"><QuestionExplorer questions={bundle.activity} accent="var(--da-avail, #0891b2)" da={da} /></div>;
  }

  return (
    <div className="stack">
      <section className="panel">
        <header className="panelHd">
          <h2>{t("activity.extrasTitle")}</h2>
          <span className="panelHdSub">{t("activity.extrasSub", { name: meta.name })}</span>
        </header>
        <div className="panelBody">
          {extras ?? (
            <p className="evMutedNote">{t("activity.extrasFallback", { name: meta.name })}</p>
          )}
        </div>
      </section>
    </div>
  );
}
