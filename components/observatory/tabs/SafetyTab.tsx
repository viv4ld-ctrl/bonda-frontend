/**
 * Trust tab — "is posted data decentralized, correct & dependable?" — evidence.
 *
 * EigenDA and Ethereum render the question→evidence master-detail
 * (<QuestionExplorer>), sharing the Activity tab's pattern; the remaining DAs
 * keep their bespoke safety panel via `extras` until migrated.
 */

import { getTranslations } from "next-intl/server";
import type { ObservatorySourceSummary, EthereumClientDiversity, SurvivalRow } from "@/lib/api";
import type { DaId } from "@/lib/observatory/da-meta";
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

export async function SafetyTab({ da, summary, eigendaExtras = null, ethereumSecurity = null, ethereumClientDiversity = null, celestiaData = null, availExtras = null, survival = null, extras }: Props) {
  const t = await getTranslations();

  if (da === "eigenda") {
    const bundle = buildEigendaEvidence(eigendaExtras, summary);
    return <div className="stack"><QuestionExplorer questions={bundle.trust} accent="var(--da-eigenda, #1f3a8a)" da={da} /></div>;
  }
  if (da === "ethereum") {
    const bundle = buildEthereumEvidence(ethereumSecurity, ethereumClientDiversity, summary);
    return <div className="stack"><QuestionExplorer questions={bundle.trust} accent="var(--da-ethereum, #475569)" da={da} /></div>;
  }
  if (da === "celestia" && celestiaData) {
    const bundle = buildCelestiaEvidence(celestiaData, summary);
    return <div className="stack"><QuestionExplorer questions={bundle.trust} accent="var(--da-celestia, #6941c6)" da={da} /></div>;
  }
  if (da === "avail" && availExtras) {
    const bundle = buildAvailEvidence(availExtras, survival, summary);
    return <div className="stack"><QuestionExplorer questions={bundle.trust} accent="var(--da-avail, #0891b2)" da={da} /></div>;
  }

  return (
    <div className="stack">
      {extras && (
        <section className="panel">
          <header className="panelHd">
            <h2>{t("trust.drillTitle")}</h2>
            <span className="panelHdSub">{t("trust.drillSub")}</span>
          </header>
          <div className="panelBody">{extras}</div>
        </section>
      )}
    </div>
  );
}
