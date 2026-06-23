// =============================================================================
// EigenDA threat model — static research artifact (4-tier + CVSS 3.1 + PoC).
// Data: BONDA/docs/final/threats.json (42 threats). Shared logic lives in
// ./threat-model; this module only provides the data + the EigenDA repo context
// for reference linking.
// =============================================================================
import rawThreats from "./data/eigenda-threats.json";
import type { Threat, ReferenceContext } from "./threat-model";

export const EIGENDA_THREATS = rawThreats as Threat[];

// Threat references were captured against this exact EigenDA commit, so line
// numbers in `code:` refs map 1:1. Pin to the SHA (not a branch) for permanence.
export const EIGENDA_REPO = "Layr-Labs/eigenda";
export const EIGENDA_REF = "ec2ce8ab020f00df0748c78676e44ef45c3cc8f8";

export const EIGENDA_REF_CTX: ReferenceContext = {
  defaultRepo: EIGENDA_REPO,
  defaultRef: EIGENDA_REF,
};
