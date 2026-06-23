/**
 * Operational Risk → axis mapping for the Summary drilldown.
 *
 * The threat JSON only carries an axis mapping for Vulnerabilities, so the
 * Operational-Risk tier is mapped to axes here, by hand, from the canonical
 * threat docs. Each item is refined to one digestible line for a general
 * audience and links to its full GitBook page.
 *
 * Localized: `title` / `summary` carry both locales; the active locale picks
 * the text. `ko` follows TRANSLATION-GLOSSARY (protocol keywords kept in
 * English, no em-dash).
 */
import { gitbookThreatUrl } from "@/lib/gitbook";
import type { Locale } from "@/i18n/locale";
import type { DaId } from "./da-meta";
import type { AxisId } from "./axes";

export type OpRisk = {
  sid: string;
  axis: AxisId;
  title: string;
  summary: string;
  severity: "High" | "Medium" | "Low";
  docUrl: string;
};

type Raw = {
  axis: AxisId;
  severity: OpRisk["severity"];
  title: Record<Locale, string>;
  summary: Record<Locale, string>;
};

const DATA: Record<DaId, Record<string, Raw>> = {
  eigenda: {
    "EDA-04": {
      axis: "liveness",
      severity: "High",
      title: { en: "Single relay dependence" },
      summary: {
        en: "Mainnet runs only one registered relay, so if it goes down every reader is forced onto a slower fallback path until it recovers.",
      },
    },
    "EDA-06": {
      axis: "retrievability",
      severity: "Medium",
      title: { en: "Dead operators still sign attestations" },
      summary: {
        en: "Some operators serve zero data chunks while still signing attestations to look alive, eroding retrieval quality with no penalty to stop them.",
      },
    },
  },
  ethereum: {
    "ETH-05": {
      axis: "retrievability",
      severity: "Medium",
      title: { en: "Reconstruction leans on well-stocked nodes" },
      summary: {
        en: "Rebuilding missing data needs over half the columns, which only well-stocked or full nodes hold, so retrieval suffers if too many of them go offline at once.",
      },
    },
    "ETH-06": {
      axis: "liveness",
      severity: "Medium",
      title: { en: "Targeted column eclipse" },
      summary: {
        en: "An attacker who fills a node's peer slots for one data column can withhold that column, leaving the node unable to obtain or sample it.",
      },
    },
  },
  celestia: {
    "CEL-05": {
      axis: "cost",
      severity: "Medium",
      title: { en: "Cheap blockspace monopoly attack" },
      summary: {
        en: "Just four max-size blob transactions can fill an entire block cheaply, delaying normal transactions and rollup finality during short bursts.",
      },
    },
    "CEL-06": {
      axis: "liveness",
      severity: "Medium",
      title: { en: "Peer blacklisting off by default" },
      summary: {
        en: "Peer blacklisting ships disabled, so a misbehaving peer that sends bad data is only logged and can keep retrying or reconnecting without penalty.",
      },
    },
    "CEL-07": {
      axis: "verifiability",
      severity: "Low",
      title: { en: "Selective disclosure fools light nodes" },
      summary: {
        en: "By controlling a target's peers, an attacker can answer all of its samples while hiding data from the network, tricking it into attesting that unavailable data is available.",
      },
    },
  },
  avail: {
    "AVL-04": {
      axis: "liveness",
      severity: "High",
      title: { en: "Single-relayer bridge dependence" },
      summary: {
        en: "One approved relayer posts Avail's header commitments to Ethereum, with no automatic failover. If it stops, the bridge stops verifying on Ethereum until the 4-of-7 guardian multisig rotates in a new relayer by hand.",
      },
    },
  },
};

export function opRisksForAxis(da: DaId, axis: AxisId, locale: Locale): OpRisk[] {
  return Object.entries(DATA[da] ?? {})
    .filter(([, r]) => r.axis === axis)
    .map(([sid, r]) => ({
      sid,
      axis: r.axis,
      severity: r.severity,
      title: r.title[locale],
      summary: r.summary[locale],
      docUrl: gitbookThreatUrl(da, sid),
    }));
}
