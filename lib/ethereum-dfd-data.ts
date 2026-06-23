/**
 * EthereumDA DFD (Data Flow Diagram) data
 * Architecture: Spec (EIPs) → Crypto (c-kzg-4844) → EL (go-ethereum) → CL (Lighthouse/Prysm)
 * Fulu fork baseline
 */

import type { DfdSchema, DfdDiagram, NodeThreatInfo } from "@/lib/eigenda-dfd-data";

// ─── Edge Color Map (Trust Boundary crossings) ───
export const ETHEREUM_EDGE_COLOR_MAP: Record<string, { boundary: string; meaning: string }> = {
  "#333": { boundary: "Internal", meaning: "Internal data flow" },
  "#FF0000": { boundary: "TB-1", meaning: "User ↔ EL untrusted input" },
  "#0066CC": { boundary: "TB-2", meaning: "EL ↔ CL Engine API (JWT)" },
  "#FF8C00": { boundary: "TB-3", meaning: "CL ↔ Peers P2P gossip" },
  "#9933FF": { boundary: "TB-4", meaning: "CL ↔ Crypto FFI boundary" },
};

export const ETHEREUM_DFD: DfdSchema = {
  diagrams: [
    // ─── Level 0: Context Diagram ───
    {
      id: "level0",
      level: "L0",
      title: "Context Diagram",
      subtitle: "EthereumDA system boundary (Fulu fork)",
      nodes: [
        { id: "EE1", type: "external_entity", label: "EE1: User/L2 Rollup", position: { x: 80, y: 300 }, width: 210, height: 90, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "EE2", type: "external_entity", label: "EE2: Ethereum Validators", position: { x: 1020, y: 300 }, width: 220, height: 90, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "P0", type: "process", label: "0\nEthereumDA\nSystem", position: { x: 530, y: 240 }, width: 220, height: 220, fillColor: "#d5e8d4", strokeColor: "#82b366" },
      ],
      edges: [
        { id: "f1", source: "EE1", target: "P0", label: "Blob Transaction (Type-3 EIP-4844)", strokeColor: "#6c8ebf", strokeWidth: 2 },
        { id: "f2", source: "P0", target: "EE2", label: "Block proposal (blobs included)", strokeColor: "#82b366", strokeWidth: 2 },
        { id: "f3", source: "EE2", target: "P0", label: "Attestations", strokeColor: "#6c8ebf", strokeWidth: 2 },
        { id: "f4", source: "P0", target: "EE1", label: "DA confirmed (blob retrievable)", strokeColor: "#82b366", strokeWidth: 2 },
      ],
      trustBoundaries: [],
      notes: [
        "TB-1: User ↔ EL (untrusted input — blob tx submission)",
        "TB-2: EL ↔ CL (Engine API, JWT-authenticated)",
        "TB-3: CL ↔ CL Peers (P2P gossip, untrusted)",
        "TB-4: CL ↔ Crypto (c-kzg-4844 FFI boundary)",
        "TB-5: Cross-Client (Lighthouse ↔ Prysm)",
      ],
    },

    // ─── Level 1: Trust Boundaries ───
    {
      id: "level1",
      level: "L1",
      title: "Trust Boundaries",
      subtitle: "EthereumDA inter-component trust boundaries (Fulu)",
      nodes: [
        { id: "EE1", type: "external_entity", label: "EE1: User/L2", position: { x: 50, y: 250 }, width: 160, height: 70, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "EE2", type: "external_entity", label: "EE2: Beacon Chain", position: { x: 1080, y: 250 }, width: 180, height: 70, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "P1", type: "process", label: "P1\nBlobpool", position: { x: 280, y: 230 }, width: 140, height: 110, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P2", type: "process", label: "P2\nEngine API", position: { x: 480, y: 100 }, width: 140, height: 110, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P3", type: "process", label: "P3\nCL Block\nBuilder", position: { x: 480, y: 350 }, width: 140, height: 110, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P4", type: "process", label: "P4\nKZG Library", position: { x: 700, y: 100 }, width: 140, height: 110, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "P5", type: "process", label: "P5\nGossip/\nPeerDAS", position: { x: 700, y: 350 }, width: 140, height: 110, fillColor: "#f8cecc", strokeColor: "#b85450" },
        { id: "P6", type: "process", label: "P6\nDA Checker", position: { x: 900, y: 100 }, width: 140, height: 110, fillColor: "#e1d5e7", strokeColor: "#9673a6" },
        { id: "P7", type: "process", label: "P7\nReconstruction", position: { x: 900, y: 350 }, width: 160, height: 110, fillColor: "#e1d5e7", strokeColor: "#9673a6" },
        { id: "DS1", type: "datastore", label: "DS1\nBlob Storage", position: { x: 280, y: 430 }, width: 140, height: 60, fillColor: "#f5f5f5", strokeColor: "#666" },
      ],
      edges: [
        { id: "e1", source: "EE1", target: "P1", label: "Blob TX", strokeColor: "#FF0000", strokeWidth: 2 },
        { id: "e2", source: "P1", target: "DS1", label: "Store", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "e3", source: "P1", target: "P2", label: "Valid blobs", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "e4", source: "P2", target: "P3", label: "engine_getBlobs", strokeColor: "#0066CC", strokeWidth: 2 },
        { id: "e5", source: "P3", target: "P4", label: "KZG commit/proof", strokeColor: "#9933FF", strokeWidth: 2 },
        { id: "e6", source: "P3", target: "P5", label: "Data columns", strokeColor: "#FF8C00", strokeWidth: 2 },
        { id: "e7", source: "P5", target: "P6", label: "Verified columns", strokeColor: "#FF8C00", strokeWidth: 2 },
        { id: "e8", source: "P6", target: "P7", label: "Reconstruct", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "e9", source: "P7", target: "P4", label: "verify_cell_kzg", strokeColor: "#9933FF", strokeWidth: 2 },
        { id: "e10", source: "P6", target: "EE2", label: "DA vote", strokeColor: "#333", strokeWidth: 1.5 },
      ],
      trustBoundaries: [
        { id: "TB1", label: "TB-1: User ↔ EL", color: "#FF0000", position: { x: 230, y: 200 }, width: 200, height: 170 },
        { id: "TB2", label: "TB-2: EL ↔ CL", color: "#0066CC", position: { x: 430, y: 70 }, width: 200, height: 420 },
        { id: "TB3", label: "TB-3: CL ↔ Peers", color: "#FF8C00", position: { x: 650, y: 310 }, width: 200, height: 180 },
        { id: "TB4", label: "TB-4: CL ↔ Crypto", color: "#9933FF", position: { x: 650, y: 70 }, width: 200, height: 170 },
      ],
      notes: [],
    },

    // ─── Level 2: EL Detail ───
    {
      id: "level2-el",
      level: "L2",
      title: "EL Internals",
      subtitle: "Execution Layer blob handling detail (go-ethereum)",
      nodes: [
        { id: "EE1", type: "external_entity", label: "User/L2", position: { x: 50, y: 200 }, width: 130, height: 60, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "POOL", type: "process", label: "Blobpool\nValidation", position: { x: 250, y: 150 }, width: 150, height: 120, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "STORE", type: "datastore", label: "Billy DB\n(blob storage)", position: { x: 250, y: 350 }, width: 150, height: 60, fillColor: "#f5f5f5", strokeColor: "#666" },
        { id: "ENGINE", type: "process", label: "Engine API\n(JWT auth)", position: { x: 500, y: 150 }, width: 150, height: 120, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "CL", type: "external_entity", label: "CL Node", position: { x: 720, y: 200 }, width: 130, height: 60, fillColor: "#e1d5e7", strokeColor: "#9673a6" },
      ],
      edges: [
        { id: "el1", source: "EE1", target: "POOL", label: "Type-3 TX\n(blob + KZG)", strokeColor: "#FF0000", strokeWidth: 2 },
        { id: "el2", source: "POOL", target: "STORE", label: "Store valid\nblobs", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "el3", source: "POOL", target: "ENGINE", label: "Blob refs", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "el4", source: "ENGINE", target: "CL", label: "engine_getBlobs\n(JWT)", strokeColor: "#0066CC", strokeWidth: 2 },
        { id: "el5", source: "STORE", target: "ENGINE", label: "Blob data", strokeColor: "#333", strokeWidth: 1.5 },
      ],
      trustBoundaries: [
        { id: "TB1-EL", label: "TB-1: Untrusted Input", color: "#FF0000", position: { x: 200, y: 120 }, width: 170, height: 180 },
        { id: "TB2-EL", label: "TB-2: EL↔CL JWT", color: "#0066CC", position: { x: 450, y: 120 }, width: 170, height: 180 },
      ],
      notes: [
        "maxTxsPerAccount=16, EIP-7918 fee floor",
        "engine_getBlobsV2/V3 with cell proofs (Fulu)",
      ],
    },
  ],
};

// ─── L1 Node → Threat Mapping ───
// Only includes the 11 Fulu-valid threats (FP/Info/Dead Code excluded)
export const ETHEREUM_L1_NODE_THREATS: Record<string, NodeThreatInfo[]> = {
  P1: [
    {
      id: "ETH-D01",
      severity: "low",
      score: 2.1,
      title: "Per-Account Blobpool Exhaustion (1-Wei Fee)",
      oneLiner: "Denial of legitimate blob TXs via blobpool capacity exhaustion",
      status: "code-verified",
      description:
        "go-ethereum blobpool.go L86 caps this at maxTxsPerAccount=16. An attack that occupies the blobpool with minimal, 1-Wei-level fees. Already mitigated by the EIP-7918 fee floor and fee-based eviction.",
      attackVector: [
        "Attacker creates a large volume of blob TXs at the minimum blob fee",
        "Exhausts blobpool capacity (maxBlobsPerAccount, poolSize)",
        "Legitimate users' blob TXs are rejected because the pool is full",
      ],
      impact: [
        "Delay or rejection of legitimate blob TX submissions",
        "Temporary blocking of L2 rollup DA submissions",
        "Mitigated by the EIP-7918 fee floor + fee-based eviction",
      ],
      recommendations:
        "Because the blobpool eviction policy operates on a fee basis, the current mechanism provides sufficient defense. Enhanced monitoring is recommended.",
      asset: "go-ethereum/core/txpool/blobpool",
    },
  ],
  P2: [
    {
      id: "ETH-S01",
      severity: "medium",
      score: 3.5,
      title: "Testing API Without JWT Authentication",
      oneLiner: "JWT authentication not applied to the testing Engine API endpoints",
      status: "code-verified",
      description:
        "In go-ethereum/eth/catalyst/api_testing.go L37-44, the testing_ namespace is configured with Authenticated:false. If the Engine API port (8551) is exposed externally due to a missing firewall configuration, the testing API can be accessed without authentication. It remains active even after the Fulu fork.",
      attackVector: [
        "Testing RPC endpoints are not disabled in production",
        "Bypass JWT authentication to access the Engine API directly",
        "Ability to call sensitive APIs such as engine_forkchoiceUpdated",
      ],
      impact: [
        "Unauthenticated querying of EL node state",
        "Potential forkchoice manipulation (requires validator privileges)",
        "Bypass of the CL-EL trust boundary (TB-2)",
      ],
      recommendations:
        "Verify that testing endpoints are disabled in production deployments. Validate that JWT authentication is applied to all Engine API endpoints.",
      asset: "go-ethereum/eth/catalyst/api_testing.go",
    },
  ],
  P3: [
    {
      id: "ETH-R01",
      severity: "low",
      score: 2.5,
      title: "Blob/DataColumn Equivocation Detection Failure",
      oneLiner: "Equivocation with different blobs in the same slot goes undetected",
      status: "code-verified",
      description:
        "When a blob or data column with different content is received for the same (slot, index) pair, the second message is handled as IGNORE and no slashing evidence is generated. Because data columns are the primary path in Fulu, the importance of equivocation detection increases.",
      attackVector: [
        "A validator proposes two different blocks in the same slot",
        "Each block includes a different blob set",
        "Peer nodes receive different blocks, causing a temporary fork",
      ],
      impact: [
        "Temporary network disruption (resolved within a few slots)",
        "The equivocating validator is penalized by slashing",
        "Temporary uncertainty about DA availability",
      ],
      recommendations:
        "Verify that the equivocation detection logic operates correctly. Relies on the slashing mechanism.",
      asset: "CL Block Builder / Gossip validation",
    },
    {
      id: "ETH-T01",
      severity: "low",
      score: 1.5,
      title: "Fork-Dependent Blob Fee Denominator Formula",
      oneLiner: "Potential fee calculation mismatch due to the BPO2 updateFraction change",
      status: "code-verified",
      description:
        "In BPO2, updateFraction is set to 11684671. The blob fee calculation formula uses a different denominator depending on the fork, and this is covered by the consensus-spec-tests.",
      attackVector: [
        "Fee denominator mismatch at the fork transition point",
        "Differences in fee calculation results across clients",
      ],
      impact: [
        "Theoretical fee mismatch — covered by the consensus-spec-tests",
      ],
      recommendations:
        "Verify that fee calculation is synchronized across all clients before the fork transition.",
      asset: "consensus-specs / CL clients",
    },
  ],
  P4: [
    {
      id: "ETH-T02",
      severity: "low",
      score: 2.0,
      title: "KZG Trusted Setup File Replacement",
      oneLiner: "Integrity dependency on the KZG trusted setup file",
      status: "code-verified",
      description:
        "The KZG trusted setup file is protected by go:embed + sync.Once. Replacement is only possible if an attacker gains local filesystem access. Because it is embedded at binary build time, runtime replacement is not possible.",
      attackVector: [
        "Gain access to the build environment or deployment chain",
        "Replace the trusted setup file and rebuild",
        "Ability to generate forged KZG proofs",
      ],
      impact: [
        "Theoretical risk — runtime replacement is prevented by go:embed protection",
        "Only a build-time attack is feasible",
      ],
      recommendations:
        "Harden the build environment. Maintain the go:embed + sync.Once protection.",
      asset: "c-kzg-4844 / trusted setup parameters",
    },
    {
      id: "ETH-T04",
      severity: "low",
      score: 1.5,
      title: "Asymmetric Cell Index Bounds Check",
      oneLiner: "Incorrect verification results when cell index range checking is insufficient",
      status: "code-verified",
      description:
        "recover_cells_and_kzg_proofs checks num_cells > CELLS_PER_EXT_BLOB, but verify_cell_kzg_proof_batch does not perform this check. Because cell operations become the primary path in Fulu, this gains importance from a defense-in-depth perspective.",
      attackVector: [
        "A crafted data_column_sidecar includes a cell index outside the valid range",
        "Bypass the CL client's pre-validation and pass it to c-kzg",
      ],
      impact: [
        "Incorrect KZG verification results (false positive/negative)",
        "Low likelihood of actually being reached due to CL pre-validation",
      ],
      recommendations:
        "Maintain the cell index range validation logic in CL clients. Verify the c-kzg upstream bounds check.",
      asset: "c-kzg-4844 / verify_cell_kzg_proof_batch",
    },
  ],
  P5: [
    {
      id: "ETH-S02",
      severity: "medium",
      score: 4.2,
      title: "Custody Group Node ID Grinding",
      oneLiner: "Pre-empting specific custody columns by manipulating the Node ID",
      status: "code-verified",
      description:
        "In PeerDAS, each node's custody column assignment is derived from its node_id. If an attacker repeatedly generates node_ids (grinding) to monopolize custody of a specific column, they can threaten that column's data availability. PeerDAS is enabled in the Fulu fork, so this acts as a real security boundary.",
      attackVector: [
        "Attacker generates a large number of node_ids to secure custody of a specific subnet",
        "Reduces the number of honest nodes holding custody of that column",
        "Attacker refuses to propagate the data column sidecar for that column",
      ],
      impact: [
        "Degraded DA availability for a specific column",
        "Reconstruction is required when DA sampling fails",
        "Monopolizing custody is difficult, requiring a large-scale attack",
      ],
      pocDetail:
        "The Node ID is derived from a secp256k1 key pair. Assignment is done via custody_columns = get_custody_columns(node_id, custody_subnet_count). The number of grinding attempts required to monopolize a specific column depends on custody_subnet_count and NUMBER_OF_COLUMNS.",
      recommendations:
        "Monitor the distribution of the custody column assignment algorithm. Consider introducing a node registration cost to strengthen Sybil resistance.",
      asset: "PeerDAS / custody column assignment",
    },
  ],
  P6: [
    {
      id: "ETH-D02",
      severity: "medium",
      score: 4.5,
      title: "Discarding All Columns on Reconstruction Failure (Lighthouse)",
      oneLiner: "Lighthouse DA checker deletes all columns when reconstruction fails",
      status: "code-verified",
      description:
        "In Lighthouse overflow_lru_cache.rs L1360-1396, when data column reconstruction fails, a single bad column causes all 64+ already-verified valid columns to be discarded. This requires an O(N/2) re-download. Because reconstruction is the core DA mechanism (PRIMARY PATH) in Fulu, the impact is high.",
      attackVector: [
        "Delayed/failed propagation of the data column sidecar for a specific column on the network",
        "The DA checker attempts reconstruction after detecting insufficient custody columns",
        "All columns are deleted when reconstruction fails",
      ],
      impact: [
        "Delayed DA confirmation of the block",
        "Requires an O(N/2) column re-download",
        "Finality delay in severe cases",
      ],
      pocDetail:
        "In Lighthouse's overflow_lru_cache.rs, reconstruction failure deletes everything via verified_data_columns = vec![].",
      recommendations:
        "Preserve verified columns on reconstruction failure. Add logic to selectively remove only the bad columns.",
      asset: "Lighthouse / data_availability_checker",
    },
    {
      id: "ETH-E01",
      severity: "medium",
      score: 4.8,
      title: "Reconstruction Failure Mode Mismatch (Lighthouse↔Prysm)",
      oneLiner: "Potential reconstruction result mismatch across clients",
      status: "code-verified",
      description:
        "Lighthouse deletes all columns on reconstruction failure, while Prysm marks reconstructed columns as verified without re-verification. This behavioral mismatch between clients can trigger network-level consensus issues. Reconstruction is the core DA mechanism (PRIMARY PATH) in Fulu.",
      attackVector: [
        "Perform reconstruction on both clients with the same partial column set",
        "Differences in input cell ordering or error handling produce different results",
        "One client succeeds at reconstruction while the other fails",
      ],
      impact: [
        "Cross-client mismatch causes attestation forking",
        "Network finality delay",
        "Client diversity may itself become a risk factor (TB-5)",
      ],
      pocDetail:
        "LH: deletes all columns (scorched earth). Prysm: marks as verified without re-verification (optimistic). Opposite behavior under the same conditions → consensus divergence risk.",
      recommendations:
        "Add reconstruction edge cases to cross-client interop tests. Verify consistency between the two clients' c-kzg wrapper behavior.",
      asset: "Lighthouse vs Prysm / c-kzg-4844 FFI wrappers",
    },
  ],
  P7: [
    {
      id: "ETH-D02",
      severity: "medium",
      score: 4.5,
      title: "Reconstruction Failure → Discarding All Columns",
      oneLiner: "Insufficient failure handling in the reconstruction module",
      status: "code-verified",
      description:
        "In the reconstruction process (P7), when the recover_cells_and_kzg_proofs call fails, all columns are discarded during error propagation to the DA Checker (P6). A failed reconstruction result may be partially used.",
      attackVector: [
        "The minimum number of cells required for reconstruction is not met",
        "recover_cells_and_kzg_proofs returns an error",
        "The DA Checker attempts DA confirmation with partial data",
      ],
      impact: [
        "Incorrect DA confirmation state (false positive)",
        "Impacts attestation — an incorrect DA vote",
        "At the network level, the honest majority of nodes provides defense",
      ],
      recommendations:
        "Return clear error codes on reconstruction failure and strengthen the DA Checker's fallback handling.",
      asset: "Lighthouse / reconstruction module",
    },
    {
      id: "ETH-E01",
      severity: "medium",
      score: 4.8,
      title: "Reconstruction Divergence (P7 Perspective)",
      oneLiner: "Cross-client mismatch in reconstruction results",
      status: "code-verified",
      description:
        "The reconstruction module (P7) is implemented differently in Lighthouse and Prysm. If different reconstruction results are produced for the same input, the DA Checker (P6) judgment differs across clients.",
      attackVector: [
        "Induce reconstruction with a boundary-condition partial column set",
        "Behavioral differences arise between Lighthouse's and Prysm's c-kzg FFI wrappers",
        "Only one client confirms DA while the other fails",
      ],
      impact: [
        "Inconsistent DA judgment across clients",
        "Attestation forking causes finality delay",
      ],
      recommendations:
        "Expand the cross-client reconstruction interop test suite. Verify identical results are guaranteed for edge-case inputs.",
      asset: "Lighthouse vs Prysm / reconstruction implementation",
    },
    {
      id: "ETH-T03",
      severity: "low",
      score: 1.8,
      title: "Gloas Data Column Inclusion Proof Omission",
      oneLiner: "Data column inclusion proof not implemented in the Gloas fork",
      status: "partial",
      description:
        "Gloas (a future feature) is designed to omit the data column inclusion proof. There is no immediate impact since it is currently unscheduled. Re-evaluation is required upon future activation.",
      attackVector: [
        "When the Gloas fork is activated, columns are accepted without an inclusion proof",
        "Forged columns can pass without verification",
      ],
      impact: [
        "No current impact — Gloas is unscheduled",
        "DA integrity risk upon activation",
      ],
      recommendations:
        "The inclusion proof mechanism must be fully implemented before Gloas activation.",
      asset: "consensus-specs / Gloas fork",
    },
    {
      id: "ETH-T05",
      severity: "low",
      score: 1.5,
      title: "Gloas Column Proof Verification",
      oneLiner: "Column proof verification mechanism undecided in the Gloas fork",
      status: "partial",
      description:
        "The column proof verification mechanism in Gloas is not yet finalized. There is no immediate impact since it is currently unscheduled. Re-evaluation of the verification logic is required upon future activation.",
      attackVector: [
        "Incomplete proof verification after the Gloas fork is activated",
      ],
      impact: [
        "No current impact — Gloas is unscheduled",
      ],
      recommendations:
        "The verification mechanism must be fully implemented before Gloas activation.",
      asset: "consensus-specs / Gloas fork",
    },
  ],
};
