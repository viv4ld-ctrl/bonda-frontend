/**
 * Celestia DFD (Data Flow Diagram) data
 * Converted from 5 excalidraw sources (source: bonda-celestia-dfd)
 *   level1 (Trust Boundaries) + consensus / bridge / light / blobstream
 * Positions taken directly from excalidraw element coordinates.
 */

import type { DfdSchema } from "@/lib/eigenda-dfd-data";

// Edge color legend for Celestia trust-boundary crossings
export const CELESTIA_EDGE_COLOR_MAP: Record<string, { boundary: string; meaning: string }> = {
  "#333": { boundary: "Data flow", meaning: "internal / P2P transfer" },
  "#e67700": { boundary: "TB1", meaning: "Consensus → DA (bridge ingest)" },
  "#2f9e44": { boundary: "TB2", meaning: "DAS sampling (Light → Bridge only)" },
  "#7048e8": { boundary: "Blobstream", meaning: "off-chain → Ethereum L1" },
  "#e03131": { boundary: "Unused / admin", meaning: "currently no calls / privileged" },
};

export const CELESTIA_DFD: DfdSchema = {
  diagrams: [
    {
      id: "level1",
      level: "L1",
      title: "Trust Boundaries",
      subtitle: "Trust Boundaries · Level 1 · 2026-05-28 · DFD accuracy fixes (Blobstream, Bridge ingest, Consumer verification)",
      nodes: [
        { id: "el_0009", type: "external_entity", label: "Rollup\nSequencer", position: { x: 75, y: 150 }, width: 150, height: 55, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "el_0011", type: "external_entity", label: "Rollup\nConsumer", position: { x: 1180, y: 170 }, width: 145, height: 55, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "el_0015", type: "process", label: "Consensus\nBlock Production", position: { x: 350, y: 140 }, width: 180, height: 100, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0017", type: "process", label: "Bridge Node", position: { x: 685, y: 140 }, width: 190, height: 100, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0019", type: "process", label: "Light Node", position: { x: 1060, y: 400 }, width: 160, height: 85, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0021", type: "process", label: "Blobstream\nOrchestrator /\nRelayer", position: { x: 345, y: 572 }, width: 170, height: 85, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0023", type: "process", label: "SP1 Verifier", position: { x: 675, y: 590 }, width: 170, height: 80, fillColor: "#e1d5e7", strokeColor: "#9673a6" },
        { id: "el_0025", type: "datastore", label: "Chain State", position: { x: 370, y: 290 }, width: 170, height: 36, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "el_0027", type: "datastore", label: "EDS Storage", position: { x: 700, y: 360 }, width: 170, height: 36, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "el_0033", type: "datastore", label: "Blobstream Contract", position: { x: 670, y: 710 }, width: 200, height: 36, fillColor: "#fff2cc", strokeColor: "#d6b656" },
      ],
      edges: [
        // Rollup → Consensus: blob submission
        { id: "el_0035", source: "el_0009", target: "el_0015", label: "BlobTx", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0037", source: "el_0015", target: "el_0025", label: "Block", strokeColor: "#333", strokeWidth: 2 },
        // [Fix 3] Consensus → Bridge: raw block + header (Bridge constructs the EDS directly)
        { id: "el_0039", source: "el_0015", target: "el_0017", label: "Raw block + header\n(Core gRPC)", strokeColor: "#e67700", strokeWidth: 2 },
        { id: "el_0041", source: "el_0017", target: "el_0027", label: "EDS store", strokeColor: "#333", strokeWidth: 2 },
        // DA network: Light → Bridge (DAS sampling). Light is client-only (bitswap.NewClient), cannot serve.
        // No data sharing between Light nodes — Bridge is the only cell source.
        { id: "el_0045", source: "el_0019", target: "el_0017", label: "DAS requests\n(shrex → bitswap)", strokeColor: "#2f9e44", strokeWidth: 2, dashed: true },
        { id: "el_0043", source: "el_0017", target: "el_0019", label: "Cell + NMT proof", strokeColor: "#2f9e44", strokeWidth: 2 },
        // [Fix 1] Rollup Consumer: blob retrieval + two verification paths
        { id: "el_0047", source: "el_0017", target: "el_0011", label: "Blob + NMT proof", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0049", source: "el_0011", target: "el_0017", label: "Blob query", strokeColor: "#333", strokeWidth: 2, dashed: true },
        { id: "el_0059", source: "el_0019", target: "el_0011", label: "Verified DAH", strokeColor: "#2f9e44", strokeWidth: 2 },
        { id: "el_0061", source: "el_0033", target: "el_0011", label: "verifyAttestation()", strokeColor: "#7048e8", strokeWidth: 2, dashed: true },
        // [Fix 2] Blobstream: Consensus signed commitments → Relayer → SP1 → Contract
        { id: "el_0053", source: "el_0015", target: "el_0021", label: "Validator commits\n(RPC)", strokeColor: "#7048e8", strokeWidth: 2 },
        { id: "el_0055", source: "el_0021", target: "el_0023", label: "SP1 ZK proof", strokeColor: "#7048e8", strokeWidth: 2 },
        { id: "el_0057", source: "el_0023", target: "el_0033", label: "commitHeaderRange", strokeColor: "#7048e8", strokeWidth: 2 },
      ],
      trustBoundaries: [
        { id: "el_0003", label: "TB0: PFB", color: "#e03131", position: { x: 300, y: 100 }, width: 4, height: 440, orientation: "vertical" },
        { id: "el_0005", label: "TB1: Consensus→DA", color: "#e67700", position: { x: 630, y: 100 }, width: 4, height: 440, orientation: "vertical" },
        { id: "el_0007", label: "TB2: DAS", color: "#2f9e44", position: { x: 980, y: 100 }, width: 4, height: 430, orientation: "vertical" },
        { id: "el_0031", label: "Ethereum L1 (⚠ currently unused)", color: "#7048e8", position: { x: 580, y: 540 }, width: 700, height: 230 },
      ],
      notes: [
        "Economic boundary (outside the DFD): TIA Delegator → Validator (MsgDelegate/MsgUndelegate). Not a data flow; an economic staking action.",
        "Consumer verification paths: (A) confirm the DAS-based data root via the Light Node DAH, (B) confirm on-chain via the Blobstream contract verifyAttestation(). Receiving a blob from the Bridge alone is not trustless.",
        "⚠ Light nodes sample only from Bridge nodes (shrex→bitswap, CascadeGetter). Light is bitswap client-only — cannot serve other nodes. No Light↔Light data sharing. Verification source: celestia-node nodebuilder/share/bitswap.go, p2p_constructors.go",
      ],
    },
    {
      id: "consensus",
      level: "L2",
      title: "Consensus",
      subtitle: "CometBFT (celestia-core) + celestia-app · ~6s block time · Single-slot BFT finality",
      nodes: [
        { id: "el_0003", type: "external_entity", label: "User / Rollup", position: { x: 30, y: 160 }, width: 130, height: 50, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "el_0005", type: "external_entity", label: "Bridge Node", position: { x: 1280, y: 300 }, width: 130, height: 50, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "el_0007", type: "datastore", label: "Tx Pool", position: { x: 230, y: 300 }, width: 140, height: 34, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "el_0009", type: "datastore", label: "Validator Set", position: { x: 440, y: 420 }, width: 160, height: 34, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "el_0011", type: "process", label: "Mempool\nCheckTx", position: { x: 215, y: 130 }, width: 150, height: 85, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0013", type: "process", label: "Proposer\nSelection", position: { x: 440, y: 105 }, width: 160, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0015", type: "process", label: "PrepareProposal\nSquare + EDS + DAH", position: { x: 430, y: 260 }, width: 180, height: 95, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0017", type: "process", label: "ProcessProposal\nEDS Verify", position: { x: 720, y: 100 }, width: 170, height: 85, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0019", type: "process", label: "Prevote", position: { x: 730, y: 280 }, width: 130, height: 70, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0021", type: "process", label: "Precommit", position: { x: 970, y: 280 }, width: 140, height: 70, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0023", type: "process", label: "Commit\nFinalize", position: { x: 980, y: 120 }, width: 140, height: 75, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0025", type: "process", label: "Block\nPropagation", position: { x: 1220, y: 155 }, width: 150, height: 85, fillColor: "#d5e8d4", strokeColor: "#82b366" },
      ],
      edges: [
        { id: "el_0027", source: "el_0003", target: "el_0011", label: "BlobTx", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0029", source: "el_0011", target: "el_0007", label: "validated tx", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0031", source: "el_0007", target: "el_0015", label: "txs", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0033", source: "el_0009", target: "el_0015", label: "voting power", strokeColor: "#333", strokeWidth: 2, dashed: true },
        { id: "el_0035", source: "el_0009", target: "el_0013", label: "priority", strokeColor: "#333", strokeWidth: 2, dashed: true },
        { id: "el_0037", source: "el_0015", target: "el_0017", label: "Block\n(square+EDS+DAH)", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0039", source: "el_0017", target: "el_0019", label: "accept →\nprevote hash", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0041", source: "el_0019", target: "el_0021", label: "+2/3 prevotes", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0043", source: "el_0021", target: "el_0023", label: "+2/3 precommits", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0045", source: "el_0023", target: "el_0025", label: "finalized block", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0047", source: "el_0025", target: "el_0005", label: "BlockParts\n(P2P)", strokeColor: "#333", strokeWidth: 2 },
      ],
      trustBoundaries: [
      ],
      notes: [
        "Verification source: celestia-core/consensus/state.go, celestia-app/app/prepare_proposal.go, process_proposal.go",
        "ProcessProposal: reconstruct square → recompute rsmt2d EDS → compare DAH hash (verified before prevote)",
        "Square layout: TxShares → PayForFibreShares → Padding → BlobShares (by namespace) → PFBShares → TailPad",
      ],
    },
    {
      id: "bridge",
      level: "L2",
      title: "Bridge Node",
      subtitle: "celestia-node · Core gRPC → raw block ingest → EDS construction → flat-file storage → shrex+bitswap serving (Bridge also acts as full storage)",
      nodes: [
        { id: "el_0003", type: "external_entity", label: "celestia-core\nConsensus", position: { x: 30, y: 180 }, width: 140, height: 50, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "el_0005", type: "external_entity", label: "Light Node", position: { x: 1200, y: 120 }, width: 130, height: 50, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "el_0007", type: "external_entity", label: "Rollup Consumer", position: { x: 1200, y: 320 }, width: 130, height: 50, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "el_0009", type: "process", label: "Block Fetcher\ngRPC stream", position: { x: 220, y: 140 }, width: 160, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0011", type: "process", label: "Listener\nOrchestrator", position: { x: 460, y: 130 }, width: 155, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0013", type: "process", label: "EDS Constructor\nrsmt2d", position: { x: 460, y: 300 }, width: 170, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0015", type: "process", label: "Shrex Server", position: { x: 820, y: 100 }, width: 150, height: 70, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0017", type: "process", label: "Bitswap Server", position: { x: 820, y: 310 }, width: 150, height: 70, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0019", type: "process", label: "Header Publisher\nGossipSub", position: { x: 820, y: 450 }, width: 160, height: 70, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0021", type: "process", label: "ShrexSub Publisher", position: { x: 460, y: 440 }, width: 160, height: 65, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0023", type: "datastore", label: "EDS File Store", position: { x: 660, y: 500 }, width: 150, height: 34, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "el_0025", type: "datastore", label: "LRU Cache", position: { x: 660, y: 560 }, width: 150, height: 34, fillColor: "#fff2cc", strokeColor: "#d6b656" },
      ],
      edges: [
        { id: "el_0027", source: "el_0003", target: "el_0009", label: "Raw block + header", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0029", source: "el_0009", target: "el_0011", label: "Header+Commit\n+Data+ValSet", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0031", source: "el_0011", target: "el_0013", label: "raw txs", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0033", source: "el_0013", target: "el_0017", label: "EDS", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0035", source: "el_0013", target: "el_0015", label: "shares+proofs", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0037", source: "el_0013", target: "el_0021", label: "DataHash notify", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0039", source: "el_0011", target: "el_0023", label: "PutODSQ4()", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0041", source: "el_0011", target: "el_0015", strokeColor: "#333", strokeWidth: 2, dashed: true },
        { id: "el_0042", source: "el_0011", target: "el_0019", label: "ExtendedHeader", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0044", source: "el_0015", target: "el_0005", label: "samples", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0046", source: "el_0017", target: "el_0005", label: "blocks", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0048", source: "el_0017", target: "el_0007", label: "Blob + NMT proof", strokeColor: "#333", strokeWidth: 2 },
      ],
      trustBoundaries: [
      ],
      notes: [
        "Verification source: celestia-node core/listener.go, core/fetcher.go, store/store.go, share/shwap/p2p/shrex/",
        "Node types: only Bridge + Light exist (nodebuilder/node/type.go). Bridge also acts as full storage",
        "Storage: flat-file (.ods=ODS, .q4=Q4), hard-linked into the heights/ directory. Empty blocks share a symlink",
      ],
    },
    {
      id: "light",
      level: "L2",
      title: "Light Node",
      subtitle: "celestia-node · DAS 16 samples · CascadeGetter (shrex→bitswap) · samples only from Bridge (Light is client-only)",
      nodes: [
        { id: "el_0003", type: "external_entity", label: "Bridge Node", position: { x: 30, y: 140 }, width: 130, height: 50, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "el_0005", type: "external_entity", label: "Bridge Peers\n(\"full\" tag only)", position: { x: 30, y: 400 }, width: 140, height: 50, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "el_0007", type: "process", label: "Header Syncer\nGossipSub", position: { x: 230, y: 110 }, width: 160, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0009", type: "process", label: "Header Validator\nVerifyCommitLight", position: { x: 480, y: 110 }, width: 170, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0011", type: "process", label: "DAS Coordinator\ncatchup + retry", position: { x: 480, y: 275 }, width: 170, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0013", type: "process", label: "DAS Worker ×16", position: { x: 770, y: 275 }, width: 155, height: 75, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0015", type: "process", label: "Cascade Getter\nshrex → bitswap", position: { x: 770, y: 430 }, width: 170, height: 75, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0017", type: "process", label: "Peer Manager\ndiscovery + scoring", position: { x: 230, y: 320 }, width: 165, height: 75, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0019", type: "process", label: "Sample Verifier\nNMT → AxisRoots", position: { x: 1050, y: 275 }, width: 165, height: 75, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0021", type: "datastore", label: "Header Store", position: { x: 710, y: 130 }, width: 140, height: 34, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "el_0023", type: "datastore", label: "DAS Result Store", position: { x: 1050, y: 420 }, width: 150, height: 34, fillColor: "#fff2cc", strokeColor: "#d6b656" },
      ],
      edges: [
        { id: "el_0025", source: "el_0003", target: "el_0007", label: "headers", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0027", source: "el_0007", target: "el_0009", label: "raw header", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0029", source: "el_0009", target: "el_0021", label: "validated header", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0031", source: "el_0021", target: "el_0011", label: "height queue", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0033", source: "el_0011", target: "el_0013", label: "job", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0035", source: "el_0013", target: "el_0015", label: "GetSamples()\n16 random coords", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0037", source: "el_0015", target: "el_0017", label: "peer request", strokeColor: "#333", strokeWidth: 2, dashed: true },
        { id: "el_0039", source: "el_0017", target: "el_0005", label: "Discover bridge peers\n(\"full\" tag)", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0041", source: "el_0015", target: "el_0023", label: "result", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0043", source: "el_0013", target: "el_0019", label: "share + proof", strokeColor: "#333", strokeWidth: 2 },
      ],
      trustBoundaries: [
      ],
      notes: [
        "⚠ Light nodes sample only from Bridge. Peer discovery: only \"full\" tag peers are discovered (p2p_constructors.go). No peer discovery between Light nodes.",
        "Light = bitswap.NewClient (client-only, cannot serve). Bridge = bitswap.New (client+server). No Light→Light data delivery path.",
        "On failure: exponential backoff 1m→4m→16m→64m (up to 4 times)",
        "Verification source: celestia-node nodebuilder/share/bitswap.go, p2p_constructors.go, das/daser.go",
        "Fraud proof: fully removed in PR #4934 (go-fraud dependency deleted). Only the ErrByzantine type remains (for cascade getter error classification)",
        "DAS sample: select 16 random (row,col) coordinates from the full EDS (including the extension) via crypto/rand",
      ],
    },
    {
      id: "blobstream",
      level: "L2",
      title: "Blobstream",
      subtitle: "succinctlabs/sp1-blobstream · Operator daemon (60m loop) · PLONK proof · ⚠ currently a write-only oracle",
      nodes: [
        { id: "el_0003", type: "external_entity", label: "Celestia Core\n(RPC)", position: { x: 30, y: 200 }, width: 160, height: 60, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "el_0005", type: "external_entity", label: "Succinct Prover\nNetwork (GPU)", position: { x: 500, y: 420 }, width: 180, height: 60, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "el_0007", type: "external_entity", label: "Ethereum L1", position: { x: 1050, y: 420 }, width: 160, height: 60, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "el_0009", type: "external_entity", label: "L2 Consumer\n(⚠ none currently)", position: { x: 1050, y: 200 }, width: 160, height: 60, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "el_0011", type: "datastore", label: "SP1Blobstream\nContract", position: { x: 800, y: 420 }, width: 200, height: 40, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "el_0013", type: "process", label: "Operator Daemon\n(60m loop)", position: { x: 220, y: 120 }, width: 200, height: 100, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0015", type: "process", label: "Block Range\nCalculator\n(latestBlock → target)", position: { x: 220, y: 270 }, width: 220, height: 100, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0017", type: "process", label: "Header Batch\nFetcher\n(20 concurrent)", position: { x: 500, y: 120 }, width: 200, height: 100, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0019", type: "process", label: "SP1 Proof\nGenerator\n(PLONK)", position: { x: 500, y: 270 }, width: 220, height: 110, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0021", type: "process", label: "Tx Relayer\n(KMS / local)", position: { x: 780, y: 200 }, width: 200, height: 100, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0023", type: "process", label: "On-chain Verifier\n(SP1VerifierGateway)", position: { x: 780, y: 100 }, width: 200, height: 90, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "el_0025", type: "external_entity", label: "Guardian Multisig\n(4-of-6 Safe)", position: { x: 1000, y: 530 }, width: 220, height: 50, fillColor: "#ffe6e6", strokeColor: "#e03131" },
      ],
      edges: [
        { id: "el_0027", source: "el_0003", target: "el_0015", label: "/commit\n/validators", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0029", source: "el_0003", target: "el_0013", label: "SubscribeNewHeights", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0031", source: "el_0013", target: "el_0015", label: "start height", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0033", source: "el_0015", target: "el_0019", label: "header range", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0035", source: "el_0013", target: "el_0017", label: "batch headers\n(20 at a time)", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0037", source: "el_0017", target: "el_0019", label: "trusted + target\nlight blocks", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0039", source: "el_0019", target: "el_0005", label: "prove request\n(Auction)", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0041", source: "el_0005", target: "el_0019", label: "PLONK proof", strokeColor: "#333", strokeWidth: 2, dashed: true },
        { id: "el_0043", source: "el_0019", target: "el_0021", label: "proof +\npublicValues", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0045", source: "el_0021", target: "el_0011", label: "commitHeaderRange()", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0047", source: "el_0021", target: "el_0023", label: "verifyProof", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0049", source: "el_0011", target: "el_0007", label: "EVM tx", strokeColor: "#333", strokeWidth: 2 },
        { id: "el_0051", source: "el_0011", target: "el_0009", label: "verifyAttestation()\n(0 calls)", strokeColor: "#e03131", strokeWidth: 2, dashed: true },
        { id: "el_0053", source: "el_0025", target: "el_0011", label: "upgrade / freeze\n⚠ no timelock", strokeColor: "#e03131", strokeWidth: 2, dashed: true },
      ],
      trustBoundaries: [
      ],
      notes: [
        "Verification source: succinctlabs/sp1-blobstream script/bin/operator.rs, contracts/src/SP1Blobstream.sol",
        "On-chain verification: Etherscan 0x7Cf3...fAe — all 12,117 tx are commitHeaderRange, 1 internal tx (deployment), 0 verifyAttestation",
        "Guardian: 0x8bF3...18E6 (Gnosis Safe v1.3.0, 4-of-6) = DEFAULT_ADMIN = TIMELOCK = GUARDIAN (same address, three roles)",
        "state: latestBlock=11,222,400 / proofNonce=12,777 / frozen=false / checkRelayer=true / DATA_COMMITMENT_MAX=10,000",
      ],
    },
  ],
};
