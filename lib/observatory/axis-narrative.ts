/**
 * Per-axis question — the one-line prompt shown under the pentagon for each
 * axis. This is the only narrative field the Reality tab renders; the older
 * whyThisMatters / howItBreaks prose was never displayed and has been dropped.
 *
 * Localized: the active locale (`en` / `ko`) picks the question. Facts mirror
 * the GitBook baseline; `ko` follows TRANSLATION-GLOSSARY (protocol keywords
 * kept in English, no em-dash).
 */
import type { Locale } from "@/i18n/locale";
import type { AxisId } from "./axes";
import type { DaId } from "./da-meta";

export const AXIS_QUESTION: Record<Locale, Record<DaId, Record<AxisId, string>>> = {
  en: {
    eigenda: {
      retrievability: "Can you actually get data back from this DA layer?",
      verifiability: "Can a third party independently verify DA claims?",
      liveness: "Can this DA service keep processing submissions?",
      decentralization: "Can a small group break retrievability, verifiability, or liveness?",
      cost: "Can EigenDA carry rollup-scale throughput at a workable cost and latency?",
    },
    ethereum: {
      retrievability: "Can you actually get blob data back out of Ethereum after a rollup posts it?",
      verifiability: "Can a node check for itself that the blob data behind a block is really there and correct?",
      liveness: "Does Ethereum keep accepting and serving blob data without a single party that can halt it?",
      decentralization: "Is control over Ethereum's data layer spread widely, or does it funnel into a few hands?",
      cost: "Do Ethereum blobs give rollups enough throughput at a workable cost and latency?",
    },
    celestia: {
      retrievability: "Can you actually get rollup data back out of Celestia once it's posted?",
      verifiability: "Can anyone independently prove the data is really there and correctly formed without trusting the validators?",
      liveness: "Will Celestia keep producing blocks and accepting data even under stress or attack?",
      decentralization: "Is control over Celestia spread across many independent parties, or concentrated in a few hands?",
      cost: "Does Celestia deliver the throughput, cost, and confirmation speed rollups need?",
    },
    avail: {
      retrievability: "If a rollup needs its data back from Avail, can it actually get the whole thing?",
      verifiability: "Can a rollup independently prove its data was really committed, all the way to Ethereum?",
      liveness: "Will Avail keep producing blocks and keep its bridge flowing, or can it stall?",
      decentralization: "Is control over Avail and its bridge actually spread out, or does it funnel to a few keys?",
      cost: "Can Avail carry the data volume rollups need at a workable cost and speed?",
    },
  },
};
