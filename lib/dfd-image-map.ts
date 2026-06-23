/**
 * Threat SID → static DFD image reference (all 4 DAs).
 *
 * Each DA has two hand-drawn SVGs (Write path / Read path).
 * Each threat scenario points to ONE image, and to either:
 *   - a numbered flow step  (the arrow it concerns), or
 *   - a static node         (the entity it concerns — concentration, SPOF…).
 *
 * Node names and step numbers MUST match the SVG <tspan> text exactly.
 * Source of truth: dfd/DIAGRAM-INDEX.md
 */

export type DfdDiagramId =
  | "dispersal" | "retrieval"
  | "ethereum-write" | "ethereum-read" | "ethereum-l1"
  | "celestia-write" | "celestia-read" | "celestia-consensus" | "celestia-bridge"
  | "avail-write" | "avail-read" | "avail-l1" | "avail-light";

export type DfdImageRef = {
  diagram: DfdDiagramId;
  step?: number;
  node?: string;
  note: string;
  pos?: { x: number; y: number };
};

export const DFD_IMAGE_SRC: Record<DfdDiagramId, string> = {
  dispersal: "/dfd/eigenda-dispersal.svg",
  retrieval: "/dfd/eigenda-retrieval.svg",
  "ethereum-write": "/dfd/ethereum-write.svg",
  "ethereum-read": "/dfd/ethereum-read.svg",
  "celestia-write": "/dfd/celestia-write.svg",
  "celestia-read": "/dfd/celestia-read.svg",
  "avail-write": "/dfd/avail-write.svg",
  "avail-read": "/dfd/avail-read.svg",
  "ethereum-l1": "/dfd/ethereum-l1.svg",
  "celestia-consensus": "/dfd/celestia-consensus.svg",
  "celestia-bridge": "/dfd/celestia-bridge.svg",
  "avail-l1": "/dfd/avail-l1.svg",
  "avail-light": "/dfd/avail-light.svg",
};

const CIRCLED = ["", "①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩", "⑪", "⑫"];

const D = (diagram: DfdDiagramId, opts: Omit<DfdImageRef, "diagram">): DfdImageRef => ({
  diagram,
  ...opts,
});

// ─── EigenDA (13 threats) ────────────────────────────────────────────
export const DFD_STEP_POS: Record<string, Record<number, { x: number; y: number }>> = {
  dispersal: {
    1:  { x: 17.9, y: 44.1 },
    2:  { x: 37.6, y: 42.2 },
    3:  { x: 53.5, y: 57.2 },
    4:  { x: 58.4, y: 42.2 },
    5:  { x: 63.4, y: 29.9 },
    6:  { x: 58.4, y: 44.8 },
    7:  { x: 79.2, y: 43.9 },
    8:  { x: 79.1, y: 39.5 },
    9:  { x: 63.3, y: 57.2 },
    10: { x: 26.9, y: 56.9 },
    11: { x: 17.9, y: 39.7 },
    12: { x: 16.9, y: 75.5 },
  },
  retrieval: {
    1: { x: 22.9, y: 54.2 },
    2: { x: 34.7, y: 68.1 },
    3: { x: 49.8, y: 41.3 },
    4: { x: 47.7, y: 67.2 },
    5: { x: 73.9, y: 82.1 },
    6: { x: 22.9, y: 49.1 },
  },
};

export const EIGENDA_DFD_IMAGE_REFS: Record<string, DfdImageRef> = {
  "EDA-04": D("retrieval", { step: 4, node: "Relay", note: "Single relay registered on mainnet", pos: DFD_STEP_POS.retrieval[4] }),
  // Node-level threats also point at the single most-representative flow step so
  // the DFD highlights the entity AND a data flow (and the step legend lights up).
  "EDA-06": D("dispersal", { step: 8, node: "Operators", note: "Dead operators serving 0% chunks", pos: DFD_STEP_POS.dispersal[8] }),
  "EDA-07": D("dispersal", { step: 12, node: "Governance", note: "3-of-4 multisig controls 8 core contracts", pos: DFD_STEP_POS.dispersal[12] }),
  "EDA-08": D("dispersal", { step: 12, node: "Governance", note: "Ejector role force-removes honest operators", pos: DFD_STEP_POS.dispersal[12] }),
  "EDA-09": D("dispersal", { step: 9, node: "Operators", note: "Stake concentration enables minority collusion", pos: DFD_STEP_POS.dispersal[9] }),
  "EDA-10": D("dispersal", { step: 2, node: "Disperser", note: "DisableAnchorSignatureVerification bypasses validation", pos: DFD_STEP_POS.dispersal[2] }),
  "EDA-11": D("dispersal", { step: 9, node: "Operators", note: "No slashing — asymmetric honesty incentives", pos: DFD_STEP_POS.dispersal[9] }),
  "EDA-12": D("dispersal", { step: 10, node: "CertVerifier", note: "DAS absent — full quorum trust required", pos: DFD_STEP_POS.dispersal[10] }),
};

// ─── Ethereum (10 threats) ──────────────────────────────────────────
export const ETHEREUM_DFD_IMAGE_REFS: Record<string, DfdImageRef> = {
  "ETH-03": D("ethereum-read", { step: 1, node: "PeerDAS", note: "DataColumnsByRoot incorrect timeout" }),
  "ETH-04": D("ethereum-write", { step: 4, node: "KZG", note: "c-kzg Go binding thread safety race" }),
  "ETH-05": D("ethereum-read", { step: 3, node: "Reconstruction", note: "Reconstruction requires 64 of 128 columns" }),
  "ETH-06": D("ethereum-read", { step: 1, node: "PeerDAS", note: "Per-column subnet eclipse attack" }),
  "ETH-07": D("ethereum-read", { step: 1, node: "PeerDAS", note: "Self-reported cgc not verifiable" }),
  "ETH-08": D("ethereum-write", { step: 5, node: "CL Builder", note: "Builder/relay publication concentration" }),
  "ETH-09": D("ethereum-read", { step: 1, node: "PeerDAS", note: "Rising blob counts raise node resource floor" }),
  "ETH-10": D("ethereum-read", { step: 3, node: "Reconstruction", note: "One-dimensional erasure coding" }),
  "ETH-11": D("ethereum-read", { step: 2, node: "DA Checker", note: "Fork-choice DA uses custody, not sampling" }),
  "ETH-12": D("ethereum-write", { step: 1, node: "Blobpool", note: "Blob fee reserve relative to execution cost" }),
};

// ─── Celestia (10 threats) ──────────────────────────────────────────
export const CELESTIA_DFD_IMAGE_REFS: Record<string, DfdImageRef> = {
  "CEL-05": D("celestia-write", { step: 1, node: "Mempool", note: "Large PFB blockspace monopoly" }),
  "CEL-06": D("celestia-read", { step: 2, node: "Light Node", note: "EnableBlackListing disabled — sybil reconnection" }),
  "CEL-07": D("celestia-read", { step: 2, node: "Light Node", note: "DAS selective disclosure via sybil peers" }),
  "CEL-08": D("celestia-write", { step: 4, node: "Validators", note: "KYC validator concentration enables censorship" }),
  "CEL-09": D("celestia-write", { step: 5, node: "Blobstream", note: "SP1Blobstream 4-of-6 multisig instant upgrade" }),
  "CEL-10": D("celestia-write", { step: 3, node: "Validators", note: "Documentation drift — docs vs code mismatch" }),
  "CEL-11": D("celestia-read", { step: 2, node: "DAS", note: "DAS-only safety — fraud proof removed" }),
  "CEL-12": D("celestia-read", { step: 3, node: "Bridge Node", note: "ShrEx client unbounded response size" }),
};

// ─── Avail (11 threats) ─────────────────────────────────────────────
export const AVAIL_DFD_IMAGE_REFS: Record<string, DfdImageRef> = {
  "AVL-04": D("avail-write", { step: 7, node: "VectorX Relayer", note: "Single relayer bridges commitments with no backup" }),
  "AVL-05": D("avail-write", { step: 8, node: "Ethereum L1", note: "VectorX upgradeable without timelock" }),
  "AVL-06": D("avail-write", { step: 8, node: "Ethereum L1", note: "Deployer EOA retains DEFAULT_ADMIN_ROLE" }),
  "AVL-07": D("avail-write", { step: 7, node: "SP1 Prover", note: "SP1VerifierGateway 2/3 multisig verifier manipulation" }),
  "AVL-09": D("avail-write", { step: 8, node: "Ethereum L1", note: "Unlimited AVAIL minting via bridge upgrade" }),
  "AVL-10": D("avail-write", { step: 3, node: "BABE", note: "105/1200 validator slots — low utilization" }),
  "AVL-11": D("avail-write", { step: 3, node: "BABE", note: "Slashing infrastructure present but never triggered" }),
  "AVL-12": D("avail-read", { step: 3, node: "DHT/RPC Fetch", note: "Incomplete block reconstruction limits DAS" }),
};

// ─── Lookup functions ───────────────────────────────────────────────

export function dfdImageRef(da: string, sid: string): DfdImageRef | null {
  if (da === "eigenda") return EIGENDA_DFD_IMAGE_REFS[sid] ?? null;
  if (da === "ethereum") return ETHEREUM_DFD_IMAGE_REFS[sid] ?? null;
  if (da === "celestia") return CELESTIA_DFD_IMAGE_REFS[sid] ?? null;
  if (da === "avail") return AVAIL_DFD_IMAGE_REFS[sid] ?? null;
  return null;
}

const DIAGRAM_LABEL: Record<DfdDiagramId, string> = {
  dispersal: "Dispersal",
  retrieval: "Retrieval",
  "ethereum-write": "Write",
  "ethereum-read": "Read",
  "ethereum-l1": "L1 TB",
  "celestia-write": "Write",
  "celestia-read": "Read",
  "celestia-consensus": "Consensus",
  "celestia-bridge": "Bridge",
  "avail-write": "Write",
  "avail-read": "Read",
  "avail-l1": "L1 TB",
  "avail-light": "Light Client",
};

export function dfdImageLabel(ref: DfdImageRef): string {
  const diagram = DIAGRAM_LABEL[ref.diagram] ?? ref.diagram;
  const stepStr = ref.step ? ` ${CIRCLED[ref.step] ?? `#${ref.step}`}` : "";
  const nodeStr = ref.node ? ` · ${ref.node}` : "";
  return `${diagram}${stepStr}${nodeStr}`;
}

export function dfdImageFor(
  da: string,
  sid: string,
): { src: string; label: string; ref: DfdImageRef } | null {
  const ref = dfdImageRef(da, sid);
  if (!ref) return null;
  return { src: DFD_IMAGE_SRC[ref.diagram], label: dfdImageLabel(ref), ref };
}
