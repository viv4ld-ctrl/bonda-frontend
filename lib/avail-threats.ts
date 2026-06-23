// =============================================================================
// Avail threat model — static research artifact (4-tier + CVSS 3.1 + PoC).
// Data: lib/data/avail-threats.json (12 threats). Shared logic lives in
// ./threat-model; this module only provides the data + the Avail repo context
// for reference linking.
// =============================================================================
import rawThreats from "./data/avail-threats.json";
import type { Threat, ReferenceContext } from "./threat-model";

export const AVAIL_THREATS = rawThreats as Threat[];

// Multi-repo reference context — Avail spans VectorX bridge + chain repos.
export const AVAIL_REPO = "availproject/sp1-vector";
export const AVAIL_REF = "main";

export const AVAIL_REF_CTX: ReferenceContext = {
  defaultRepo: AVAIL_REPO,
  defaultRef: AVAIL_REF,
};
