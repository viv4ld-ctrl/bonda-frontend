/**
 * EigenDA DFD (Data Flow Diagram) data
 * Extracted from eigenda_dfd_v2_full.drawio — 5 diagrams
 * Positions pre-computed from draw.io mxGeometry coordinates
 */

export type DfdNodeType = "process" | "external_entity" | "datastore";

export type DfdNode = {
  id: string;
  type: DfdNodeType;
  label: string;
  sublabel?: string;
  position: { x: number; y: number };
  width: number;
  height: number;
  fillColor?: string;
  strokeColor?: string;
};

export type DfdEdge = {
  id: string;
  source: string;
  target: string;
  label?: string;
  sublabel?: string;
  strokeColor: string;
  strokeWidth?: number;
  dashed?: boolean;
};

export type TrustBoundary = {
  id: string;
  label: string;
  color: string;
  position: { x: number; y: number };
  width: number;
  height: number;
  orientation?: "vertical" | "horizontal";
};

export type DfdDiagram = {
  id: string;
  level: string;
  title: string;
  subtitle?: string;
  nodes: DfdNode[];
  edges: DfdEdge[];
  trustBoundaries: TrustBoundary[];
  notes?: string[];
};

export type DfdSchema = {
  diagrams: DfdDiagram[];
};

export type NodeThreatInfo = {
  id: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  /** Sort-weight (higher = more severe). Legacy BVSS scale for EigenDA DFD,
   *  CVSS 3.1 0-10 for newer DFDs. Used only for ordering, never displayed. */
  score: number;
  title: string;
  oneLiner: string;
  status: "verified" | "code-verified" | "partial" | "resolved";
  description: string;
  attackVector?: string[];
  impact?: string[];
  pocDetail?: string;
  recommendations: string;
  asset?: string;
  pocRef?: string;
};

// Color mapping for trust boundary crossings
export const EDGE_COLOR_MAP: Record<string, { boundary: string; meaning: string }> = {
  "#333": { boundary: "Proxy Entry", meaning: "Unverified pass-through" },
  "#FF0000": { boundary: "TB1", meaning: "Disperser entry, actual verification" },
  "#FF8C00": { boundary: "TB2", meaning: "Disperser↔Operator" },
  "#9933FF": { boundary: "TB3", meaning: "Off↔On-chain" },
  "#666": { boundary: "TB-D", meaning: "Internal unverified trust" },
  "#b85450": { boundary: "Governance", meaning: "Out-of-scope" },
};

export const EIGENDA_DFD: DfdSchema = {
  diagrams: [
    // ─── Level 0: Context Diagram ───
    {
      id: "level0",
      level: "L0",
      title: "Context Diagram",
      subtitle: "EigenDA system boundary",
      nodes: [
        { id: "EE1", type: "external_entity", label: "EE1: Rollup", sublabel: "Batcher / Sequencer / Validator", position: { x: 80, y: 320 }, width: 210, height: 90, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "EE2", type: "external_entity", label: "EE2: Ethereum L1", sublabel: "Infra + Sequencer Inbox", position: { x: 1020, y: 320 }, width: 220, height: 90, fillColor: "#e1d5e7", strokeColor: "#9673a6" },
        { id: "EE3", type: "external_entity", label: "EE3: Governance", sublabel: "Owner / Ejector", position: { x: 580, y: 600 }, width: 210, height: 80, fillColor: "#f8cecc", strokeColor: "#b85450" },
        { id: "P0", type: "process", label: "0\nEigenDA\nSystem", position: { x: 550, y: 260 }, width: 220, height: 220, fillColor: "#d5e8d4", strokeColor: "#82b366" },
      ],
      edges: [
        { id: "f1", source: "EE1", target: "P0", label: "Payload", strokeColor: "#6c8ebf", strokeWidth: 2 },
        { id: "f2", source: "P0", target: "EE1", label: "DACert / Validated Payload", strokeColor: "#82b366", strokeWidth: 2 },
        { id: "f4", source: "EE2", target: "P0", label: "Threshold / Stake / Block Number", strokeColor: "#d6b656", strokeWidth: 2 },
        { id: "f5", source: "EE1", target: "EE2", label: "DACert to Sequencer Inbox", sublabel: "outside EigenDA scope", strokeColor: "#b85450", strokeWidth: 2, dashed: true },
        { id: "f6", source: "EE2", target: "EE1", label: "DACert from Inbox", sublabel: "outside EigenDA scope", strokeColor: "#b85450", strokeWidth: 2, dashed: true },
        { id: "f7", source: "EE3", target: "P0", label: "Governance (upgrade/threshold/eject)", strokeColor: "#b85450", strokeWidth: 1.5 },
      ],
      trustBoundaries: [],
      notes: [
        "TB0: Rollup ↔ Proxy (Proxy has no verification, pass-through)",
        "TB1: Proxy ↔ Disperser (validateDispersalRequest — actual verification point)",
        "TB2: Disperser ↔ Operator (KZG proof + BLS signature)",
        "TB3: Off-chain ↔ On-chain (checkDACert, CertVerifier V4)",
        "TB-D: Disperser Infra (P2↔P3 no mutual auth / firewall-dependent)",
        "Dashed red = outside EigenDA scope",
      ],
    },

    // ─── Level 1: Trust Boundaries ───
    {
      id: "level1",
      level: "L1",
      title: "Trust Boundaries",
      subtitle: "Code-verified trust boundaries (2026-05-12)",
      nodes: [
        { id: "EE1a", type: "external_entity", label: "EE1a", sublabel: "Rollup Batcher", position: { x: 60, y: 320 }, width: 190, height: 80, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "EE1b", type: "external_entity", label: "EE1b", sublabel: "Rollup Validator", position: { x: 60, y: 820 }, width: 190, height: 80, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "EE2", type: "external_entity", label: "EE2", sublabel: "Ethereum L1 (Infra)", position: { x: 330, y: 1200 }, width: 180, height: 70, fillColor: "#e1d5e7", strokeColor: "#9673a6" },
        { id: "EE3", type: "external_entity", label: "EE3", sublabel: "Governance (Owner/Ejector)", position: { x: 1420, y: 1200 }, width: 200, height: 70, fillColor: "#f8cecc", strokeColor: "#b85450" },
        { id: "P1", type: "process", label: "1", sublabel: "Proxy Write", position: { x: 380, y: 280 }, width: 180, height: 120, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P1r", type: "process", label: "1*", sublabel: "Proxy Read", position: { x: 380, y: 780 }, width: 180, height: 120, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P2", type: "process", label: "2", sublabel: "Disperser API", position: { x: 720, y: 220 }, width: 180, height: 120, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P3", type: "process", label: "3 / 7", sublabel: "Controller", position: { x: 720, y: 470 }, width: 180, height: 120, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P4", type: "process", label: "4", sublabel: "Encoder", position: { x: 1080, y: 200 }, width: 180, height: 120, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P5", type: "process", label: "5", sublabel: "DA Node", position: { x: 1720, y: 420 }, width: 180, height: 120, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P6", type: "process", label: "6", sublabel: "Relay", position: { x: 1380, y: 620 }, width: 180, height: 120, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P8", type: "process", label: "8", sublabel: "CertVerifier", position: { x: 620, y: 1150 }, width: 180, height: 120, fillColor: "#e1d5e7", strokeColor: "#9673a6" },
        { id: "P9", type: "process", label: "9", sublabel: "Registries", position: { x: 1020, y: 1150 }, width: 180, height: 120, fillColor: "#e1d5e7", strokeColor: "#9673a6" },
        { id: "DS1", type: "datastore", label: "DS1 | MetadataStore (DynamoDB)", position: { x: 700, y: 720 }, width: 320, height: 40, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "DS2", type: "datastore", label: "DS2 | Blob Store (S3)", position: { x: 1060, y: 440 }, width: 280, height: 40, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "DS3", type: "datastore", label: "DS3 | Node Store (litt)", position: { x: 1720, y: 660 }, width: 230, height: 40, fillColor: "#fff2cc", strokeColor: "#d6b656" },
      ],
      edges: [
        { id: "f1", source: "EE1a", target: "P1", label: "Payload", sublabel: "Proxy has no verification", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "f17", source: "P1", target: "EE1a", label: "DACert", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "f20", source: "EE1b", target: "P1r", label: "Cert (URL)", sublabel: "Proxy has no verification", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "f24", source: "P1r", target: "EE1b", label: "Validated Payload", sublabel: "Verification by retriever library", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "f2", source: "P1", target: "P2", label: "DisperseBlob (gRPC)", sublabel: "→ validateDispersalRequest()", strokeColor: "#FF0000", strokeWidth: 2 },
        { id: "f16", source: "P2", target: "P1", label: "BlobStatusReply", sublabel: "Partial trust", strokeColor: "#FF0000", strokeWidth: 1, dashed: true },
        { id: "f3", source: "P2", target: "P3", label: "AuthorizePayment (gRPC)", sublabel: "P2↔P3 no mutual auth", strokeColor: "#666", strokeWidth: 1 },
        { id: "f3b", source: "P2", target: "DS2", label: "Store Blob", strokeColor: "#666", strokeWidth: 1 },
        { id: "f7a", source: "P2", target: "DS1", label: "Metadata", strokeColor: "#666", strokeWidth: 1 },
        { id: "f5", source: "P3", target: "P4", label: "Encode Request", sublabel: "No verification", strokeColor: "#666", strokeWidth: 1 },
        { id: "f5b", source: "DS2", target: "P4", label: "Read Blob (no verification)", strokeColor: "#666", strokeWidth: 1 },
        { id: "f6", source: "P4", target: "DS2", label: "Store Chunk (no verification)", strokeColor: "#666", strokeWidth: 1 },
        { id: "f9", source: "DS2", target: "P6", label: "Read Chunk+Blob (no verification)", strokeColor: "#666", strokeWidth: 1 },
        { id: "f8", source: "P3", target: "P5", label: "StoreChunksRequest", sublabel: "Cert only, no Chunks", strokeColor: "#FF8C00", strokeWidth: 2 },
        { id: "f10", source: "P6", target: "P5", label: "Chunks (V2 pull)", sublabel: "→ Verified by ValidateBatchV2", strokeColor: "#FF8C00", strokeWidth: 2 },
        { id: "f12", source: "P5", target: "P3", label: "BLS Signature", sublabel: "→ Verified by Signature.Verify", strokeColor: "#FF8C00", strokeWidth: 2 },
        { id: "f11", source: "P5", target: "DS3", label: "Store Chunk", sublabel: "No checksum", strokeColor: "#333", strokeWidth: 1 },
        { id: "f21", source: "P1r", target: "P6", label: "GetBlob", sublabel: "No auth, rate limit only", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "f22", source: "P6", target: "P1r", label: "Blob → commitment re-verification", strokeColor: "#333", strokeWidth: 1, dashed: true },
        { id: "f16d", source: "P1", target: "P8", label: "checkDACert + quorumNumbersRequired", strokeColor: "#9933FF", strokeWidth: 2 },
        { id: "f23", source: "P1r", target: "P8", label: "checkDACert (read path)", strokeColor: "#9933FF", strokeWidth: 2 },
        { id: "f26", source: "P9", target: "P3", label: "OperatorState", strokeColor: "#9933FF", strokeWidth: 1.5 },
        { id: "f25", source: "EE3", target: "P9", label: "Governance", sublabel: "onlyOwner/onlyEjector", strokeColor: "#b85450", strokeWidth: 1.5 },
      ],
      trustBoundaries: [
        { id: "TBD", label: "TB-D: Disperser Infra", color: "#666666", position: { x: 660, y: 130 }, width: 1000, height: 700 },
        { id: "TB0", label: "⚠ Proxy Entry (no verification)", color: "#999999", position: { x: 310, y: 120 }, width: 10, height: 970, orientation: "vertical" },
        { id: "TB1", label: "TB1: Disperser Entry (validateDispersalRequest)", color: "#FF0000", position: { x: 640, y: 120 }, width: 10, height: 970, orientation: "vertical" },
        { id: "TB2", label: "TB2: Disperser ↔ Operator", color: "#FF8C00", position: { x: 1640, y: 250 }, width: 10, height: 500, orientation: "vertical" },
        { id: "TB3", label: "TB3: Off-chain ↔ On-chain", color: "#9933FF", position: { x: 560, y: 1060 }, width: 1200, height: 10, orientation: "horizontal" },
      ],
      notes: [
        "TB0: Proxy Entry — no verification (pass-through)",
        "TB1: Disperser Entry — validateDispersalRequest (ECDSA + commitment + quorum)",
        "TB2: Disperser ↔ Operator — KZG proof, BLS signature",
        "TB3: Off-chain ↔ On-chain — checkDACert (CertVerifier V4)",
        "TB-D: Disperser Infra — P2↔P3 no mutual auth (firewall-dependent)",
      ],
    },

    // ─── Level 2: P3 Controller Service ───
    {
      id: "L2_P3",
      level: "L2-P3",
      title: "Controller Service",
      subtitle: "disperser/controller/ — 3 independent goroutines",
      nodes: [
        { id: "P2_ext", type: "external_entity", label: "P2", sublabel: "Disperser API", position: { x: 60, y: 240 }, width: 160, height: 70, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "P4_ext", type: "external_entity", label: "P4", sublabel: "Encoder", position: { x: 1050, y: 230 }, width: 150, height: 70, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "P5_ext", type: "external_entity", label: "P5", sublabel: "DA Node", position: { x: 1050, y: 530 }, width: 150, height: 70, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "P3_1", type: "process", label: "3.1", sublabel: "Authorize Payment (gRPC Server)", position: { x: 360, y: 200 }, width: 210, height: 140, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P3_2", type: "process", label: "3.2", sublabel: "Schedule + Track Encoding (EncodingManager)", position: { x: 680, y: 200 }, width: 210, height: 130, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P3_3", type: "process", label: "3.3", sublabel: "Dispatch Batch + Collect Sigs (Dispatcher)", position: { x: 680, y: 500 }, width: 220, height: 140, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "DS1", type: "datastore", label: "DS1 | MetadataStore (DynamoDB)", position: { x: 400, y: 780 }, width: 340, height: 40, fillColor: "#fff2cc", strokeColor: "#d6b656" },
      ],
      edges: [
        { id: "f1", source: "P2_ext", target: "P3_1", label: "AuthorizePaymentRequest", sublabel: "{BlobHeader, Signature}", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "f1b", source: "P3_1", target: "P2_ext", label: "AuthorizePaymentReply", strokeColor: "#333", strokeWidth: 1, dashed: true },
        { id: "f3", source: "DS1", target: "P3_2", label: "Queued blobs", sublabel: "cursor-based read", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "f4", source: "P3_2", target: "P4_ext", label: "EncodeBlobRequest", sublabel: "{blob_key, params, size}", strokeColor: "#009900", strokeWidth: 2 },
        { id: "f5", source: "P3_2", target: "DS1", label: "PutBlobCertificate + Status → ENCODED", strokeColor: "#009900", strokeWidth: 1.5 },
        { id: "f6", source: "DS1", target: "P3_3", label: "Encoded blobs", sublabel: "BlobDispersalQueue", strokeColor: "#FF8C00", strokeWidth: 2 },
        { id: "f7", source: "P3_3", target: "P5_ext", label: "StoreChunksRequest", sublabel: "{Batch(BlobCerts)}", strokeColor: "#FF8C00", strokeWidth: 2 },
        { id: "f8", source: "P5_ext", target: "P3_3", label: "StoreChunksReply", sublabel: "{BLS Signature}", strokeColor: "#0066CC", strokeWidth: 2 },
        { id: "f9", source: "P3_3", target: "DS1", label: "PutAttestation + Status updates", sublabel: "GATHERING_SIGS → COMPLETE", strokeColor: "#0066CC", strokeWidth: 2 },
      ],
      trustBoundaries: [],
      notes: [
        "State transitions: QUEUED → ENCODED → GATHERING_SIGS → COMPLETE",
        "P3.2→DS2 removed (relay key stored in DS1 as BlobCertificate field)",
      ],
    },

    // ─── Level 2: P1 Proxy Write Path ───
    {
      id: "L2_P1",
      level: "L2-P1",
      title: "Proxy Write Path",
      subtitle: "api/proxy/ + api/clients/v2/dispersal/",
      nodes: [
        { id: "EE1a", type: "external_entity", label: "EE1a", sublabel: "Rollup Batcher", position: { x: 40, y: 400 }, width: 160, height: 70, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "P2_ext", type: "external_entity", label: "P2", sublabel: "Disperser API", position: { x: 950, y: 80 }, width: 160, height: 70, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "P8_ext", type: "external_entity", label: "P8", sublabel: "Verify Cert (on-chain)", position: { x: 1950, y: 350 }, width: 170, height: 70, fillColor: "#e1d5e7", strokeColor: "#9673a6" },
        { id: "P9_ext", type: "external_entity", label: "P9", sublabel: "Registry (on-chain)", position: { x: 1950, y: 620 }, width: 170, height: 70, fillColor: "#e1d5e7", strokeColor: "#9673a6" },
        { id: "EE2_eth", type: "external_entity", label: "EE2", sublabel: "Ethereum L1 (node RPC)", position: { x: 1950, y: 180 }, width: 170, height: 70, fillColor: "#e1d5e7", strokeColor: "#9673a6" },
        { id: "P1_1", type: "process", label: "1.1", sublabel: "Encode Payload → Blob", position: { x: 280, y: 350 }, width: 180, height: 120, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P1_1b", type: "process", label: "1.1b", sublabel: "Get Quorum Numbers", position: { x: 540, y: 340 }, width: 180, height: 110, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P1_2", type: "process", label: "1.2", sublabel: "Disperse Blob (gRPC + local commitment)", position: { x: 800, y: 250 }, width: 200, height: 130, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P1_3", type: "process", label: "1.3", sublabel: "Poll Blob Status + Check Thresholds", position: { x: 1100, y: 250 }, width: 200, height: 130, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P1_3b", type: "process", label: "1.3b", sublabel: "Wait Block + Get CertVersion", position: { x: 1400, y: 400 }, width: 190, height: 120, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P1_4", type: "process", label: "1.4", sublabel: "Build DACert (CertBuilder)", position: { x: 1400, y: 620 }, width: 200, height: 120, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P1_5", type: "process", label: "1.5", sublabel: "Verify DACert (checkDACert)", position: { x: 1700, y: 480 }, width: 200, height: 120, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "P1_6", type: "process", label: "1.6", sublabel: "Serialize + Return", position: { x: 500, y: 620 }, width: 180, height: 110, fillColor: "#d5e8d4", strokeColor: "#82b366" },
      ],
      edges: [
        { id: "w1", source: "EE1a", target: "P1_1", label: "Payload", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "w1b", source: "P1_1", target: "P1_1b", label: "Blob", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "w1c", source: "P1_1b", target: "P8_ext", label: "QuorumNumbersRequired", sublabel: "eth_call (CertVerifier)", strokeColor: "#9933FF", strokeWidth: 1.5 },
        { id: "w1d", source: "P8_ext", target: "P1_1b", label: "quorumNumbers[]", strokeColor: "#9933FF", strokeWidth: 1, dashed: true },
        { id: "w2", source: "P1_1b", target: "P1_2", label: "Blob + quorums", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "w3", source: "P1_2", target: "P2_ext", label: "DisperseBlob (gRPC)", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "w3b", source: "P2_ext", target: "P1_2", label: "blob_key", strokeColor: "#333", strokeWidth: 1, dashed: true },
        { id: "w4", source: "P1_2", target: "P1_3", label: "blob_key", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "w5", source: "P1_3", target: "P2_ext", label: "GetBlobStatus (poll)", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "w5b", source: "P2_ext", target: "P1_3", label: "BlobStatusReply", strokeColor: "#333", strokeWidth: 1, dashed: true },
        { id: "w6", source: "P1_3", target: "P1_3b", label: "SignedBatch + BlobInclusionInfo", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "w6b_eth", source: "P1_3b", target: "EE2_eth", label: "eth_blockNumber", sublabel: "polling until RBN", strokeColor: "#9673a6", strokeWidth: 1.5, dashed: true },
        { id: "w6b", source: "P1_3b", target: "P8_ext", label: "CertVersion()", sublabel: "eth_call (CertVerifier)", strokeColor: "#9933FF", strokeWidth: 1.5 },
        { id: "w6c", source: "P8_ext", target: "P1_3b", label: "certVersion", strokeColor: "#9933FF", strokeWidth: 1, dashed: true },
        { id: "w7", source: "P1_3b", target: "P1_4", label: "batch + certVersion", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "w8", source: "P1_4", target: "P9_ext", label: "GetCheckSignaturesIndices", sublabel: "eth_call", strokeColor: "#9933FF", strokeWidth: 2 },
        { id: "w8b", source: "P9_ext", target: "P1_4", label: "Indices", strokeColor: "#9933FF", strokeWidth: 1, dashed: true },
        { id: "w9", source: "P1_4", target: "P1_5", label: "EigenDACertV4", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "w10", source: "P1_5", target: "P8_ext", label: "checkDACert", strokeColor: "#9933FF", strokeWidth: 2 },
        { id: "w10b", source: "P8_ext", target: "P1_5", label: "status_code (uint8)", strokeColor: "#9933FF", strokeWidth: 1, dashed: true },
        { id: "w11", source: "P1_5", target: "P1_6", label: "Verified cert", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "w12", source: "P1_6", target: "EE1a", label: "Serialized cert bytes", strokeColor: "#333", strokeWidth: 1.5 },
      ],
      trustBoundaries: [
        { id: "TB3", label: "TB3: On-chain", color: "#9933FF", position: { x: 1900, y: 280 }, width: 280, height: 480 },
      ],
      notes: [
        "Write Path: 1.1 Encode → 1.1b QuorumNumbers → 1.2 Disperse → 1.3 Poll → 1.3b WaitBlock+CertVersion → 1.4 Build → 1.5 Verify → 1.6 Return",
      ],
    },

    // ─── Level 2: P1* Proxy Retrieval Path ───
    {
      id: "L2_P1r",
      level: "L2-P1*",
      title: "Proxy Retrieval Path",
      subtitle: "api/proxy/ + api/clients/v2/payloadretrieval/",
      nodes: [
        { id: "EE1b", type: "external_entity", label: "EE1b", sublabel: "Rollup Validator", position: { x: 40, y: 420 }, width: 160, height: 70, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "P6_ext", type: "external_entity", label: "P6", sublabel: "Relay", position: { x: 1400, y: 280 }, width: 150, height: 70, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "P5_ext", type: "external_entity", label: "P5", sublabel: "DA Node", position: { x: 1400, y: 530 }, width: 150, height: 70, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "P8_ext", type: "external_entity", label: "P8", sublabel: "Verify Cert (on-chain)", position: { x: 550, y: 60 }, width: 170, height: 70, fillColor: "#e1d5e7", strokeColor: "#9673a6" },
        { id: "DS_cache", type: "datastore", label: "DS_cache | Secondary Cache (S3/Redis)", position: { x: 800, y: 340 }, width: 280, height: 40, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "R1", type: "process", label: "1*.1", sublabel: "Parse Cert", position: { x: 280, y: 380 }, width: 170, height: 110, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "R2", type: "process", label: "1*.2", sublabel: "Verify Cert (checkDACert + V4 recency)", position: { x: 520, y: 250 }, width: 210, height: 150, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "R2b", type: "process", label: "1*.2b", sublabel: "Check Secondary Cache", position: { x: 800, y: 430 }, width: 200, height: 140, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "R3", type: "process", label: "1*.3", sublabel: "Retrieve Blob (Relay) + commitment verify", position: { x: 1100, y: 250 }, width: 210, height: 140, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "R4", type: "process", label: "1*.4", sublabel: "Retrieve Chunks (Validator fallback)", position: { x: 1100, y: 500 }, width: 210, height: 150, fillColor: "#d5e8d4", strokeColor: "#82b366" },
      ],
      edges: [
        { id: "r1", source: "EE1b", target: "R1", label: "Serialized cert (URL path)", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "r2", source: "R1", target: "R2", label: "VersionedCert", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "r3", source: "R2", target: "P8_ext", label: "checkDACert + recency check", strokeColor: "#9933FF", strokeWidth: 2 },
        { id: "r3b", source: "P8_ext", target: "R2", label: "status_code (uint8)", strokeColor: "#9933FF", strokeWidth: 1, dashed: true },
        { id: "r4a", source: "R2", target: "R2b", label: "cert (verified)", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "r4b", source: "R2b", target: "DS_cache", label: "Read cache", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "r5", source: "R2b", target: "R3", label: "cache miss → try retrievers[]", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "r6", source: "R3", target: "P6_ext", label: "GetBlob{blob_key}", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "r6b", source: "P6_ext", target: "R3", label: "Blob", strokeColor: "#333", strokeWidth: 1, dashed: true },
        { id: "r7", source: "R3", target: "R4", label: "relay fail → next retriever", strokeColor: "#FF8C00", strokeWidth: 2, dashed: true },
        { id: "r8", source: "R4", target: "P5_ext", label: "GetChunks (per operator)", strokeColor: "#FF8C00", strokeWidth: 2 },
        { id: "r8b", source: "P5_ext", target: "R4", label: "Chunks", strokeColor: "#FF8C00", strokeWidth: 1, dashed: true },
        { id: "r9", source: "R3", target: "EE1b", label: "Validated Payload", strokeColor: "#333", strokeWidth: 1.5 },
        { id: "r10", source: "R4", target: "EE1b", label: "Validated Payload (fallback)", strokeColor: "#FF8C00", strokeWidth: 1.5 },
        { id: "r11", source: "R2b", target: "EE1b", label: "Cache hit → Payload", sublabel: "Returned after verify() pass", strokeColor: "#82b366", strokeWidth: 1.5, dashed: true },
      ],
      trustBoundaries: [
        { id: "TB3", label: "TB3", color: "#9933FF", position: { x: 510, y: 30 }, width: 220, height: 120 },
        { id: "TB2", label: "TB2", color: "#FF8C00", position: { x: 1370, y: 500 }, width: 210, height: 130 },
      ],
      notes: [
        "Retrieval order: Parse → checkDACert → Cache → Relay → Validator (fallback)",
        "Relay GetBlob: no auth — rate limit only",
        "Only GetChunks has operator signature auth",
        "Secondary cache: executes received verify() function",
      ],
    },
  ],
};

// ─── L1 Node → Threat Mapping (BreakingVali Report) ───
export const L1_NODE_THREATS: Record<string, NodeThreatInfo[]> = {
  P1: [
    {
      id: "EDA-S01", severity: "medium", score: 28.0,
      title: "Batcher Identity Spoofing via Unauthenticated Proxy",
      oneLiner: "No Proxy auth allows Batcher impersonation",
      status: "verified",
      description: "Proxy (P1) performs no authentication on incoming requests, allowing an attacker to impersonate a legitimate Batcher and submit arbitrary dispersal requests. Currently only rate limiting and payment verification suppress spam, but identity spoofing itself is not defended against.",
      attackVector: [
        "Attacker directly connects to Proxy's gRPC endpoint",
        "Sends DisperseBlob requests impersonating a legitimate Batcher's account ID",
        "Payment verification is account-based, enabling fee evasion via spoofed accounts",
      ],
      impact: [
        "Unauthorized use of DA resources by unauthenticated users",
        "Exhaustion of legitimate Batcher's rate limit quota",
        "Increased system load from spam blobs",
      ],
      recommendations: "Add mTLS or API key-based authentication at the Proxy entry point to restrict requests to authorized Batchers only.",
      asset: "Proxy (disperser/cmd/apiserver)",
    },
    {
      id: "EDA-D10", severity: "medium", score: 28.0,
      title: "Unauthenticated Bulk POST Overloads Proxy",
      oneLiner: "Unauthenticated bulk POST overloads Proxy",
      status: "verified",
      description: "Since the Proxy has no authentication, an attacker can send a high volume of dispersal requests to overload the Proxy. While gRPC-level rate limiting exists, it is insufficient against bulk requests from distributed sources.",
      attackVector: [
        "Simultaneous DisperseBlob gRPC calls from multiple IPs/clients",
        "Each request stays below rate limit, but aggregate volume exceeds Proxy capacity",
        "Legitimate Batcher requests are delayed as they are pushed back in the queue",
      ],
      impact: [
        "Proxy service response time spikes or becomes unavailable",
        "Legitimate dispersal requests blocked (DoS)",
        "Entire DA pipeline delayed",
      ],
      recommendations: "Combine IP-based rate limiting, request size limits, and an authentication layer to mitigate DoS attacks.",
      asset: "Proxy (disperser/cmd/apiserver)",
    },
  ],
  P1r: [
    {
      id: "EDA-S01", severity: "medium", score: 28.0,
      title: "Batcher Identity Spoofing via Unauthenticated Proxy",
      oneLiner: "Read path also allows Batcher impersonation",
      status: "verified",
      description: "Read path Proxy (P1r) also accepts requests without authentication. An attacker can send bulk retrieval requests with arbitrary blob keys, causing unnecessary load on the Relay.",
      attackVector: [
        "Attacker sends GetBlob requests with random or sequential blob key enumeration",
        "Read path Proxy forwards to Relay without verification",
        "Only Relay's rate limit provides defense — vulnerable to distributed attacks",
      ],
      impact: [
        "Excessive load on Relay",
        "Delays in legitimate blob retrieval requests",
        "Combined with single Relay architecture (EDA-D06), entire read path paralyzed",
      ],
      recommendations: "Apply at least minimal authentication or retrieval authorization on the read path as well.",
      asset: "Proxy Read (disperser/cmd/apiserver)",
    },
  ],
  P2: [
    {
      id: "EDA-D03", severity: "high", score: 50.0,
      title: "V2 gRPC Rate-Limit Interceptor Not Registered",
      oneLiner: "V2 API has no rate limiter — unlimited requests possible",
      status: "verified",
      description: "During DisperserServerV2's gRPC server initialization, the rate-limit interceptor is not registered, allowing unlimited requests to V2 API endpoints. V1 has it properly registered, indicating a code omission.",
      attackVector: [
        "Attacker sends unlimited requests to V2 API endpoints (DisperseBlob, GetBlobStatus, etc.)",
        "V1 has rate limit via UnaryServerInterceptor, but V2 does not",
        "Attack surface expands as more clients migrate to V2",
      ],
      impact: [
        "Unlimited DoS attack possible via V2 API",
        "Disperser server resource exhaustion (CPU/memory/goroutines)",
        "Legitimate dispersal requests cannot be processed",
      ],
      pocDetail: "Code analysis: In disperser/apiserver/server_v2.go, NewDisperserServerV2() calls grpc.NewServer() without interceptor parameters. Comparison: server.go (V1) NewServer() properly registers grpc.UnaryInterceptor(ratelimiter.UnaryServerInterceptor()).",
      recommendations: "Register the same UnaryServerInterceptor for the V2 gRPC server as V1. Verify rate limit behavior for both V1/V2 in integration tests.",
      asset: "DisperserServerV2 (disperser/apiserver/server_v2.go)",
      pocRef: "P#03",
    },
    {
      id: "EDA-D13", severity: "low", score: 10.5,
      title: "gRPC Message Size Mismatch (4MB vs 16MB)",
      oneLiner: "gRPC message size mismatch (4MB vs 16MB)",
      status: "verified",
      description: "The Disperser's gRPC server uses the default 4MB message limit, but the blob size limit is 16MB. Blobs exceeding 4MB are automatically rejected at the gRPC level, causing user confusion.",
      attackVector: [
        "User sends a 4MB–16MB blob via DisperseBlob",
        "gRPC layer auto-rejects due to MaxRecvMsgSize (default 4MB) exceeded",
        "Error message shows gRPC internal error instead of blob size limit",
      ],
      impact: [
        "Valid-sized blobs are rejected (false negative)",
        "Degraded user experience — confusing error messages",
        "Mismatch between documented blob size limit and actual behavior",
      ],
      recommendations: "Set gRPC MaxRecvMsgSize to match the maximum blob size, or clearly document the blob size limit.",
      asset: "Disperser gRPC Server",
    },
  ],
  P3: [
    {
      id: "EDA-E03", severity: "high", score: 36.0,
      title: "Operator Stake Concentration Enables Threshold Breach",
      oneLiner: "Few operators' stake concentration can breach threshold",
      status: "verified",
      description: "If the top 3 operators hold a majority of total stake, their non-cooperation alone can cause quorum threshold failure. Currently on mainnet, the top 5 operators hold approximately 68% of quorum 0 stake.",
      attackVector: [
        "Stake concentration on specific operators through large-scale restaking",
        "Concentrated operators selectively refuse to sign or delay responses",
        "Quorum threshold (currently 80%) not met → batch cannot reach COMPLETE",
      ],
      impact: [
        "DA service liveness halted — batch processing stops",
        "Rollup sequencer cannot receive DA cert, blocking L1 submission",
        "Economic loss (lost MEV opportunities, user transaction delays)",
      ],
      pocDetail: "Mainnet StakeRegistry query: top 5 operators hold ~68% of quorum 0 total stake. Simultaneous non-cooperation of just 3 of these operators can cause threshold failure. Classified as 'highly concentrated' by Herfindahl-Hirschman Index (HHI).",
      recommendations: "Build a stake concentration monitoring dashboard and set an upper bound on single operator's stake ratio. Introduce quorum diversity requirements.",
      asset: "StakeRegistry / Controller",
      pocRef: "P#05",
    },
    {
      id: "EDA-D04", severity: "low", score: 7.2,
      title: "Encoding Failure With No Fallback Path",
      oneLiner: "Encoding failure halts batch with no fallback",
      status: "verified",
      description: "When encoding fails at the Encoder (P4), the Controller (P3) marks the batch as FAILED and terminates. No retry logic or failover to an alternative Encoder is implemented.",
      attackVector: [
        "Encoder process crash or OOM causes encoding failure",
        "Controller's EncodingManager detects failure and transitions batch to FAILED state",
        "Blobs in the affected batch permanently fail — resubmission required",
      ],
      impact: [
        "Blob loss for the failed batch (until resubmission)",
        "Single Encoder instance failure stops entire encoding pipeline",
        "Reduced DA service availability",
      ],
      recommendations: "Add exponential backoff retry logic on encoding failure and implement failover across multiple Encoder instances.",
      asset: "Controller (disperser/controller)",
    },
  ],
  P4: [
    {
      id: "EDA-D04", severity: "low", score: 7.2,
      title: "Encoding Failure With No Fallback Path",
      oneLiner: "No fallback path on Encoder failure",
      status: "verified",
      description: "When the Encoder process crashes or fails, responses to the Controller are interrupted. With a single Encoder instance architecture, this acts as a SPOF.",
      attackVector: [
        "Encoder process OOM when encoding large blobs",
        "gRPC connection timeout prevents Controller from receiving responses",
        "Single instance means no alternative Encoder exists, halting the entire pipeline",
      ],
      impact: [
        "Encoding pipeline completely halted",
        "QUEUED blobs accumulate — entire DA service suspended until recovery",
      ],
      recommendations: "Run multiple Encoder instances and implement health check-based automatic failover.",
      asset: "Encoder (encoding/server)",
    },
    {
      id: "EDA-T06", severity: "low", score: 7.5,
      title: "KV Store Checksum Not Implemented",
      oneLiner: "No checksum in KV Store — integrity unverified",
      status: "verified",
      description: "The Encoder performs no checksum verification when reading blobs from S3 Blob Store and writing chunks. Storage-level data corruption cannot be detected.",
      attackVector: [
        "Silent data corruption in S3 storage (bit flip, partial loss)",
        "Encoder reads corrupted blob and encodes it — generates incorrect KZG commitment",
        "DA Node stores corrupted chunks — returns incorrect data on retrieval",
      ],
      impact: [
        "Silent data corruption propagates through entire DA pipeline",
        "Rollup may retrieve incorrect data, causing state inconsistency",
        "Difficult to trace error origin (undetectable without checksum)",
      ],
      pocDetail: "Code analysis: Both blob read path and chunk write path in encoding/server lack checksum generation/verification logic. S3 SDK's ChecksumMode or Content-MD5 header not used.",
      recommendations: "Add SHA-256 or similar checksum generation and verification logic for blob/chunk read and write operations.",
      asset: "S3 Blob Store / Node KV Store",
    },
  ],
  P5: [
    {
      id: "EDA-D11", severity: "medium", score: 14.4,
      title: "Sub-Threshold Signing Stake in Attestation",
      oneLiner: "Signing stake may fall below threshold",
      status: "verified",
      description: "During attestation, the total stake of operators participating in signing may fall below the quorum threshold. When some operators are offline or slow to respond, valid attestations cannot be generated, delaying batch completion.",
      attackVector: [
        "Multiple operators simultaneously offline or slow to respond",
        "Controller's Dispatcher fails to reach threshold within signature collection timeout",
        "Batch stalls in GATHERING_SIGS state — cannot transition to COMPLETE",
      ],
      impact: [
        "Batch completion delayed — DA cert generation delayed",
        "Increased L1 submission wait time for Rollup sequencer",
        "Repeated occurrences degrade DA service reliability",
      ],
      pocDetail: "Mainnet attestation log analysis: in cases where signature collection took more than 2x the average time, the cumulative stake of non-responding operators accounted for a significant portion of the threshold margin.",
      recommendations: "Monitor real-time stake ratios during signature collection and trigger alerts when threshold failure is predicted.",
      asset: "DA Node (node/operator)",
    },
    {
      id: "EDA-D12", severity: "medium", score: 14.4,
      title: "Dead Operators (11 Chunk-Serving 0%)",
      oneLiner: "11 operators with 0% chunk serving rate",
      status: "verified",
      description: "On mainnet, 11 registered operators have a 0% chunk serving rate. These operators hold stake and are included in quorums but do not contribute to actual data availability, distorting the effective quorum.",
      attackVector: [
        "Operator registers but does not run or has stopped their node",
        "Included in quorum so can sign, but cannot serve chunks",
        "Effective quorum size overstated vs. reality — availability guarantees distorted",
      ],
      impact: [
        "Actual data availability guarantee level is lower than surface metrics suggest",
        "Clients fail when retrieving chunks assigned to dead operators",
        "Combined with unimplemented slashing (EDA-P01), incentive for operator defection increases",
      ],
      pocDetail: "Mainnet operator serving rate survey: 11 out of 234 registered operators have 0% chunk serving rate. Their cumulative stake accounts for approximately 2.3% in quorum 0 and 4.1% in quorum 1.",
      recommendations: "Automatically deactivate or flag for ejection any operator whose chunk serving rate has been 0% for a sustained period.",
      asset: "DA Node Network",
      pocRef: "P#08",
    },
    {
      id: "EDA-P01", severity: "high", score: 32.0,
      title: "Slashing Not Implemented — Incentive Asymmetry",
      oneLiner: "No slashing — no economic penalty for malicious behavior",
      status: "verified",
      description: "EigenDA has no slashing mechanism implemented, so operators face no economic penalty for refusing to store chunks or submitting invalid signatures. This creates an incentive for rational operators to skip obligations to reduce costs.",
      attackVector: [
        "Rational operator stops storing chunks to save infrastructure costs",
        "'Lazy operator' strategy: submit signatures only, without actually storing data",
        "AllocationManager.getOperatorSetCount() = 0 — slashing conditions are undefined",
      ],
      impact: [
        "No economic deterrent for operator duty non-compliance",
        "Rational operators incentivized to not store data → DA guarantees weakened",
        "Long-term undermining of network security model",
      ],
      pocDetail: "On-chain verification: AllocationManager contract getOperatorSetCount() returns 0 — no slashing conditions registered. No slashing-related function call history in ServiceManager.",
      recommendations: "Define and implement slashing conditions for violations such as chunk non-storage and invalid signatures. In the short term, introduce serving rate-based reward differentiation.",
      asset: "EigenDA Protocol / ServiceManager",
    },
    {
      id: "G-CON-03", severity: "high", score: 18.9,
      title: "Operator Infra Concentrated in Few Hosting Providers",
      oneLiner: "Operator infrastructure concentrated in few providers",
      status: "verified",
      description: "IP-to-ASN mapping cross-correlated with stake distribution reveals: in Q0, the top-5 providers (Amazon AWS 21.78%, P2P.org 20.43%, OVH SAS 15.67%, DigitalOcean 13.67%) account for 82.73% of stake-weighted infrastructure. In Q1, a single SaaS provider (Herd) hosts 41.87% of stake. Single-provider failure scenarios: Herd down results in Q1 signing at 58% (confirmation threshold 55% at risk); AWS down results in Q0 signing at 78% (safety threshold 33% potentially breached).",
      attackVector: [
        "Single cloud provider outage takes down a significant portion of operator nodes",
        "Targeted attack on dominant hosting provider disrupts quorum signing",
        "Provider-level censorship or regulatory action affects multiple operators simultaneously",
      ],
      impact: [
        "Quorum signing threshold at risk from single provider failure",
        "DA service liveness disrupted if dominant provider goes offline",
        "Geographic and provider concentration undermines decentralization guarantees",
      ],
      recommendations: "Enforce provider/ASN concentration caps in operator registration. Incentivize geographic and provider diversification through governance policy.",
      asset: "Operator Node Infrastructure",
      pocRef: "P#16",
    },
  ],
  P6: [
    {
      id: "EDA-D06", severity: "critical", score: 80.0,
      title: "Relay Single Point of Failure",
      oneLiner: "Single Relay SPOF — entire read path disrupted",
      status: "verified",
      description: "Only a single Relay (relay-0-mainnet-ethereum.eigenda.xyz:443) is registered and operating on mainnet. Confirmed by RelayRegistry.nextRelayKey() = 1. If this Relay fails, all blob retrieval requests fail, disrupting the entire read path. Both GetBlob and GetChunks must route through this single Relay.",
      attackVector: [
        "DDoS attack or infrastructure failure targeting the single Relay",
        "Relay process crash/OOM — all retrievals fail until auto-recovery",
        "S3 cache poisoning on Relay returns incorrect blob data",
        "DNS/network-level attack blocks Relay access",
      ],
      impact: [
        "Entire blob retrieval (GetBlob) path completely disrupted",
        "GetChunks to DA Nodes also routes via Relay, so chunk retrieval also fails",
        "Rollup Validator can verify certs but cannot retrieve actual data",
        "EigenDA's data availability guarantee effectively nullified",
      ],
      pocDetail: "On-chain PoC: RelayRegistry (0xD160e6...) contract nextRelayKey() call → returns 1 (number of registered relays). relayKeyToAddress(0) call → returns address of relay-0-mainnet-ethereum.eigenda.xyz:443. This single relay handles all mainnet traffic. When gRPC health check of this relay is interrupted, all GetBlob/GetChunks requests return UNAVAILABLE error.",
      recommendations: "Register and operate at least 2 Relays. Implement Relay failover logic on the client side and build an automatic alert system for Relay failures.",
      asset: "RelayRegistry (0xD160e69e137D5d8382b1bFC4AD2429F0e3414CB9)",
      pocRef: "P#01",
    },
    {
      id: "EDA-D05", severity: "critical", score: 60.0,
      title: "Single Relay Assignment Per Blob",
      oneLiner: "Single Relay per blob — retrieval fails if that Relay is down",
      status: "verified",
      description: "Each blob is assigned to only a single Relay via GetRelayKeys(). If the assigned Relay goes down, there is no way to retrieve that blob. Even with multiple Relays registered, only one is assigned per blob.",
      attackVector: [
        "Identify a blob's assigned Relay (query BlobCertificate.relayKeys)",
        "Target only that Relay with DDoS or cause infrastructure failure",
        "All retrieval for that blob becomes impossible",
        "Blob is not reassigned to another Relay even if others exist",
      ],
      impact: [
        "Complete retrieval failure for specific blobs (data exists on DA Nodes but access path severed)",
        "Rollup verification dependent on that blob blocked until Relay recovers",
        "Combined with EDA-D06, all blob retrieval on mainnet becomes impossible",
      ],
      pocDetail: "Code analysis: GetRelayKeys() in core/assignment.go hashes blob_key to determine a single relay index. NumRelayAssignment = 1 hardcoded. Code path: BlobMetadata.GetRelayKeys() → hash(blob_key) % numRelays → returns single relay_key.",
      recommendations: "Modify GetRelayKeys() logic to assign each blob to at least 2 Relays. Introduce blob replication mechanism across Relays.",
      asset: "RelayRegistry / BlobMetadata",
      pocRef: "P#02",
    },
    {
      id: "EDA-D07", severity: "medium", score: 30.0,
      title: "Relay GetBlob Unauthenticated Access",
      oneLiner: "No auth on Relay GetBlob — indiscriminate retrieval possible",
      status: "verified",
      description: "The Relay's GetBlob endpoint is accessible without authentication. An attacker can enumerate blob keys to indiscriminately retrieve all stored blobs. GetChunks is authenticated via operator signatures, but GetBlob only has rate limiting.",
      attackVector: [
        "Attacker directly connects to Relay's gRPC endpoint",
        "Enumerates blob_keys sequentially or randomly to call GetBlob",
        "Collects large volumes of blob data within rate limits",
        "Collected data enables analysis of Rollup transaction contents",
      ],
      impact: [
        "Unauthorized access to all blob data — privacy breach",
        "Bulk retrieval consumes Relay resources — delays legitimate retrievals",
        "Combined with EDA-D06 (single Relay), bulk retrieval quickly causes service failure",
      ],
      pocDetail: "Direct GetBlob(blob_key) call to Relay gRPC endpoint without authentication → blob data returned successfully. Comparison: GetChunks() requires operator BLS signature verification. Confirmed absence of authentication middleware in relay/server.go GetBlob handler.",
      recommendations: "Add minimal authentication (API key or blob owner verification) to GetBlob. Implement abnormal bulk retrieval pattern detection.",
      asset: "Relay Server (relay/server.go)",
      pocRef: "P#04",
    },
  ],
  P8: [
    {
      id: "EDA-T07", severity: "medium", score: 27.0,
      title: "CertVerifier Logic Replacement via ProxyAdmin",
      oneLiner: "CertVerifier logic replaceable via ProxyAdmin",
      status: "verified",
      description: "CertVerifier is deployed using the TransparentUpgradeableProxy pattern. If the ProxyAdmin owner replaces the implementation contract, the checkDACert logic can be completely bypassed. Currently the ProxyAdmin is controlled by a single 3-of-4 multisig.",
      attackVector: [
        "ProxyAdmin owner (3-of-4 multisig) deploys a new implementation contract",
        "Replaces CertVerifier logic via upgradeAndCall()",
        "New implementation modified to always return true in checkDACert()",
        "All forged certs pass verification — Rollup trusts false DA guarantees",
      ],
      impact: [
        "On-chain DA verification completely neutralized",
        "Forged DACerts accepted as valid, enabling Rollup state corruption",
        "Upgrade applied immediately with no detection/response time (no timelock)",
      ],
      pocDetail: "On-chain verification: EigenDACertVerifier (0x3DE7B5...) → current implementation address confirmed via EIP-1967 implementation slot query. ProxyAdmin owner = Community Multisig (0x369e6F...). upgradeAndCall() enables immediate logic replacement — no timelock applied.",
      recommendations: "Apply a timelock to CertVerifier upgrades. Build monitoring and alerts for upgrade events. Pursue governance decentralization long-term.",
      asset: "EigenDACertVerifier (0x3DE7B59aa5D1Cf1b08B1cB54D4DA6a143c64e22e)",
    },
    {
      id: "EDA-P02", severity: "medium", score: 14.7,
      title: "DAS Absence — Quorum Trust Dependency",
      oneLiner: "No DAS — fully dependent on quorum trust",
      status: "verified",
      description: "Data Availability Sampling (DAS) is not implemented, making data availability verification entirely dependent on quorum signatures. If operators participating in the quorum collude, they can produce valid certs even when data is not actually available.",
      attackVector: [
        "Operators exceeding quorum threshold collude",
        "Submit signatures without actually storing chunks",
        "Valid DACert is generated and passes on-chain verification",
        "Rollup discovers actual data does not exist when attempting retrieval",
      ],
      impact: [
        "Fundamental weakening of DA guarantees — signatures alone cannot prove data existence",
        "Rollup validators cannot retrieve data, making fraud proof generation impossible",
        "Without DAS, detection of DA attacks is itself impossible",
      ],
      recommendations: "Develop and implement a DAS roadmap. In the short term, operate independent DA verification nodes for sampling-based verification.",
      asset: "EigenDA Protocol",
    },
  ],
  P9: [
    {
      id: "EDA-T09", severity: "high", score: 36.0,
      title: "Ejector Role Abuse for Honest Operator Removal",
      oneLiner: "Ejector role abuse can remove legitimate operators",
      status: "verified",
      description: "The Ejector role can forcibly remove operators from quorums. If this privilege is compromised, legitimate operators can be mass-removed to neutralize quorums. Currently the Ejector is set to a single EOA.",
      attackVector: [
        "Ejector EOA private key compromised (phishing, poor key management, etc.)",
        "Repeated calls to RegistryCoordinator.ejectOperator() to mass-remove legitimate operators",
        "Quorum participant count drops sharply → threshold not met → DA service paralyzed",
        "No rate limiting, so dozens of operators can be removed in a single transaction sequence",
      ],
      impact: [
        "Mass removal of legitimate operators neutralizes quorum",
        "DA service liveness halted",
        "Re-registration of removed operators takes time — prolonged service outage",
        "Replacing Ejector EOA requires governance transaction — difficult emergency response",
      ],
      pocDetail: "On-chain verification: RegistryCoordinator.ejector() call → returns single EOA address. Transaction history query shows no actual ejection executions — suspected management neglect. ejectOperator() function lacks call frequency rate limiting.",
      recommendations: "Change Ejector to a multisig or timelock contract. Implement rate limiting for mass ejection.",
      asset: "RegistryCoordinator (Ejector role)",
      pocRef: "P#06",
    },
    {
      id: "EDA-D08", severity: "medium", score: 24.5,
      title: "Pauser/Unpauser Single Point of Failure",
      oneLiner: "Pauser role concentration creates SPOF",
      status: "verified",
      description: "Pause capability is distributed across three Safes (P1: 1-of-2 contract owners, P2: 3-of-6 EOA, P3: 1-of-7 with 6 EOA + 1 nested Safe). However, unpause authority is concentrated solely in P1. The weakest pauser (P3) has 4 of 6 EOA owners with nonce=0, indicating potential dormancy or unverifiable hardware wallet status. A single key compromise of any P3 signer enables system-wide pause via pauseAll().",
      attackVector: [
        "Compromise a single P3 signer key to trigger pauseAll()",
        "Unpause authority concentrated in P1 — recovery depends on single entity",
        "Dormant EOA owners (nonce=0) may have weak key management",
      ],
      impact: [
        "System-wide pause halting all DA operations",
        "Unpause bottleneck due to centralized unpause authority",
        "Prolonged service disruption if P1 is unavailable for unpause",
      ],
      recommendations: "Evaluate increasing the P3 threshold above 1-of-7. Implement periodic liveness checks for pauser signers. Consider adding a secondary unpause path to eliminate the P1 SPOF.",
      asset: "PauserRegistry (P1/P2/P3 Safes)",
      pocRef: "P#04",
    },
    {
      id: "EDA-D09", severity: "medium", score: 28.0,
      title: "Disperser/Relay Registration Permissioned (SPOF)",
      oneLiner: "Disperser/Relay registration is permissioned — centralized SPOF",
      status: "verified",
      description: "Disperser and Relay registration is only possible with owner privileges. Adding a new Disperser or Relay requires an owner transaction, making permissionless expansion impossible.",
      attackVector: [
        "On Disperser/Relay failure, registering a new instance requires an owner transaction",
        "If owner (multisig) signers are unavailable, registration is delayed — failure recovery delayed",
        "Inability to expand permissionlessly creates infrastructure scalability bottleneck",
      ],
      impact: [
        "Cannot rapidly deploy replacement infrastructure during failures",
        "Centralization of owner privileges — single point of failure",
        "Third-party Relay/Disperser operation structurally blocked",
      ],
      pocDetail: "Code analysis: DisperserRegistry.setDisperserInfo() and RelayRegistry.addRelayInfo() confirmed to have onlyOwner modifier. Current owner = Community Multisig.",
      recommendations: "Transition Disperser/Relay registration to permissionless, or at minimum distribute registration authority to a multisig.",
      asset: "DisperserRegistry / RelayRegistry",
    },
    {
      id: "G-OPS-02", severity: "low", score: 6.0,
      title: "Dormant churnApprover EOA",
      oneLiner: "churnApprover EOA left dormant and unused",
      status: "verified",
      description: "The churnApprover role is assigned to an EOA but is not actively used. If this EOA's key is compromised, operator churn approvals can be abused.",
      attackVector: [
        "Private key of the dormant churnApprover EOA compromised",
        "Malicious churn approval when registerOperatorWithChurn() is called",
        "Existing operators forcibly replaced with attacker-controlled operators",
      ],
      impact: [
        "Malicious operator infiltration into quorum",
        "Involuntary replacement of legitimate operators",
        "Increased compromise risk due to lack of security management for dormant keys",
      ],
      recommendations: "Remove churnApprover if unnecessary, or convert to a multisig if needed.",
      asset: "RegistryCoordinator (churnApprover)",
    },
  ],
  EE1a: [
    {
      id: "EDA-E04", severity: "high", score: 45.0,
      title: "Dispersal Usage Concentrated (98.65%)",
      oneLiner: "Single batcher accounts for 98.65% of dispersal usage",
      status: "verified",
      description: "98.65% of mainnet dispersal traffic is generated by a single batcher (account). If this batcher stops, EigenDA's effective usage drops to nearly zero, indicating the absence of a diverse user base.",
      attackVector: [
        "Infrastructure failure or intentional service stoppage by the dominant batcher",
        "Targeted attack on the batcher account (key compromise, API access blocked)",
        "EigenDA usage effectively drops to 0 — threatens network economic sustainability",
      ],
      impact: [
        "EigenDA network effectively rendered useless — 98.65% of usage lost",
        "Operator rewards plummet → accelerates operator defection",
        "Economic sustainability of DA service threatened",
        "Protocol-level single-customer dependency risk",
      ],
      pocDetail: "Mainnet dispersal log analysis: account-level distribution of dispersal requests over last 30 days. Top 1 account accounts for 98.65% of all requests. 2nd account at 0.8%, remainder below 0.55%. Extreme concentration by Herfindahl-Hirschman Index.",
      recommendations: "Promote EigenDA adoption across diverse rollups/applications. Monitor usage concentration metrics.",
      asset: "Disperser API / Batcher accounts",
      pocRef: "P#07",
    },
  ],
  EE2: [
    {
      id: "EDA-D01", severity: "medium", score: 14.7,
      title: "Ethereum RPC Failure Disrupts Write/Read",
      oneLiner: "Ethereum RPC failure disrupts both write and read paths",
      status: "verified",
      description: "EigenDA depends on Ethereum RPC for on-chain state queries (stake, quorum, threshold) and cert submission. RPC node failure or censorship disrupts both Controller batch processing and CertVerifier verification.",
      attackVector: [
        "Ethereum RPC provider (Infura, Alchemy, etc.) failure or service interruption",
        "DDoS attack or censorship targeting RPC nodes",
        "Controller fails to query OperatorState → cannot dispatch batches",
        "CertVerifier's checkDACert fails on-chain state query → cert verification impossible",
      ],
      impact: [
        "Write path: batch processing halted (Controller)",
        "Read path: cert verification halted (CertVerifier)",
        "Entire DA service disrupted when dependent on a single RPC provider",
      ],
      recommendations: "Configure multiple RPC providers and implement failover. Recommend operating a local archive node.",
      asset: "Ethereum L1 RPC Infrastructure",
    },
  ],
  EE3: [
    {
      id: "EDA-E02", severity: "high", score: 40.0,
      title: "Single 3-of-4 Multisig Controls 10 Roles",
      oneLiner: "Single 3-of-4 multisig controls 10 roles",
      status: "verified",
      description: "A single 3-of-4 multisig (Community Multisig) simultaneously holds 10 critical governance roles including Owner, ProxyAdmin, and Ejector. If 3 out of 4 signers collude, the entire system can be seized.",
      attackVector: [
        "3 out of 4 signers collude (insider threat)",
        "Sequentially compromise 3 signers' keys (social engineering, phishing)",
        "Immediate authority over 10 roles: contract upgrades, operator ejection, threshold changes, system pause",
        "No timelock, so all changes are applied before attack detection",
      ],
      impact: [
        "Complete seizure of EigenDA system — all contracts upgradeable",
        "Quorum neutralized via malicious operator ejection",
        "Forged certs allowed by replacing CertVerifier logic",
        "DA security guarantees undermined by threshold manipulation",
        "No role separation, so a single attack acquires all privileges",
      ],
      pocDetail: "On-chain verification: Community Multisig (0x369e6F...) Gnosis Safe query — threshold: 3, owners: 4. Roles held by this address: RegistryCoordinator.owner(), EigenDAServiceManager.owner(), ProxyAdmin.owner(), RegistryCoordinator.ejector(), etc. — 10 roles confirmed.",
      recommendations: "Configure separate multisigs per role and apply timelocks to critical roles. Expand the number of signers.",
      asset: "Community Multisig (0x369e6F597e22EaB55fFb173C6d9cD234BD699111)",
      pocRef: "P#09",
    },
    {
      id: "EDA-S06", severity: "high", score: 35.0,
      title: "Governance 3-of-4 Multisig Key Compromise",
      oneLiner: "Governance multisig key compromise enables full system takeover",
      status: "verified",
      description: "If 3 signer keys of the 3-of-4 multisig are compromised, the attacker can execute all governance functions. This includes contract upgrades, operator ejection, threshold changes, and system pause.",
      attackVector: [
        "Compromise 3 signers' private keys via phishing/malware/social engineering",
        "Submit and confirm malicious transactions on Gnosis Safe with compromised keys",
        "All governance functions executable immediately (no timelock)",
        "Replace signers post-attack to block legitimate owners from recovery",
      ],
      impact: [
        "Complete takeover of EigenDA system",
        "Fund theft or logic tampering via contract upgrades",
        "Recovery requires protocol-level emergency response — significant time and cost",
      ],
      recommendations: "Expand to 7+ signers with a 5-of-7 or higher threshold. Mandate hardware wallet usage. Apply timelocks to critical operations.",
      asset: "Community Multisig Signers",
    },
  ],
  DS2: [
    {
      id: "EDA-T06", severity: "low", score: 7.5,
      title: "KV Store Checksum Not Implemented",
      oneLiner: "No checksum in Blob Store",
      status: "verified",
      description: "No checksum verification is performed when reading or writing blobs in the S3 Blob Store. Storage-level silent data corruption cannot be detected.",
      attackVector: [
        "Silent data corruption in S3 storage due to hardware/software errors",
        "Attacker gains S3 access and directly modifies blob data",
        "Corrupted blobs passed to Relay/Encoder without checksum verification",
      ],
      impact: [
        "Corrupted blob data propagates undetected",
        "Rollup may receive incorrect data",
        "Error tracing and root cause analysis extremely difficult",
      ],
      recommendations: "Generate and verify SHA-256 checksums when storing and retrieving blobs.",
      asset: "S3 Blob Store",
    },
  ],
};
