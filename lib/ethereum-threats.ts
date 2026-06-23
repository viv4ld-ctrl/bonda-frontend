// =============================================================================
// EthereumDA threat model — static research artifact (4-tier + CVSS 3.1).
// Data: lib/data/ethereum-threats.json (30 threats). Shared logic lives in
// ./threat-model; this module only provides the data + the multi-repo context
// for reference linking.
// =============================================================================
import rawThreats from "./data/ethereum-threats.json";
import type { Threat, ReferenceContext } from "./threat-model";

export const ETHEREUM_THREATS = rawThreats as Threat[];

// Multi-repo reference context — EthereumDA spans 6 repositories.
// Pin to the exact commits audited for permanent line-number references.
export const ETHEREUM_REF_CTX: ReferenceContext = {
  defaultRepo: "ethereum/go-ethereum",
  defaultRef: "d3edc58",
  repoMap: {
    "consensus-specs": { repo: "ethereum/consensus-specs", ref: "b8cf07f4d" },
    "c-kzg-4844": { repo: "ethereum/c-kzg-4844", ref: "e1c5705" },
    lighthouse: { repo: "sigp/lighthouse", ref: "176cce5" },
    prysm: { repo: "prysmaticlabs/prysm", ref: "ca3bed0" },
    EIPs: { repo: "ethereum/EIPs", ref: "be9148d" },
  },
};
