/**
 * Per-DA architecture summary — the "how this layer actually works" overview
 * shown on the Reality tab before any axis is selected. Plain-language data
 * flow, sourced from the canonical docs. No scores, no live data.
 * Localized: pick the paragraph set by the active locale.
 */
import type { Locale } from "@/i18n/locale";
import type { DaId } from "./da-meta";

export const DA_ARCHITECTURE: Record<Locale, Record<DaId, string[]>> = {
  en: {
    eigenda: [
      "Rollups disperse blobs to a set of restaked operators, who sign a certificate confirming they hold the data.",
      "Retrieval runs through a relay, and there is no data availability sampling, so verification leans on the operator quorum staying honest.",
      "Eight core contracts sit behind a single 3-of-4 multisig, and there is no slashing for operators who sign a certificate but never serve the data.",
    ],
    ethereum: [
      "Rollups post data as blobs through EIP-4844. PeerDAS then splits each blob into 128 columns with redundancy, so a node only custodies a small slice of each one.",
      "Across roughly a million validators, each node checks the columns it custodies, and fork choice binds to those custody-column checks rather than independent random sampling.",
      "There is no separate bridge or multisig for the data layer: it is the base chain, secured by its own consensus, and changes go through the open EIP process across several independent clients.",
    ],
    celestia: [
      "Rollups publish blobs that validators erasure-code into a data square with more than 50% redundancy. Light nodes confirm availability by sampling 16 random pieces.",
      "Block production rotates across ~94 validators under two-thirds finality, but the top 8 cross the one-third censorship threshold and most are KYC-regulated institutions.",
      "A proof-based bridge governed by a 4-of-6 multisig carries commitments to Ethereum, and the fraud proof that used to catch a badly-encoded block was removed.",
    ],
    avail: [
      "Rollups submit data that validators erasure-code and commit to with cryptographic proofs. Light clients sample pieces to confirm availability, though full block reconstruction is not finished yet.",
      "Consensus is spread evenly across 105 validators, so it would take around 34 colluding before finality could be blocked.",
      "A single relayer carries commitments to Ethereum through VectorX with no backup. The verifier's admin was never handed off, so the deployer's key can still grant itself upgrade rights and swap the contract, bypassing the multisig.",
    ],
  },
};
