/**
 * Avail DA DFD (Data Flow Diagram) data
 * Architecture: Substrate (BABE+GRANDPA) → Erasure Coding + KZG → Light Client DAS → VectorX Bridge
 * Sources: avail_architecture_threat_surface.md, poc_onchain_verification.md, Excalidraw L1–L2 diagrams
 *
 * 5 diagrams:
 *   L1  Trust Boundaries (system overview)
 *   L2  Validator Node (block production + erasure coding)
 *   L2  Consensus (BABE + GRANDPA pipeline)
 *   L2  Light Client (DAS sampling)
 *   L2  VectorX Bridge (Avail → Ethereum attestation)
 */

import type { DfdSchema } from "@/lib/eigenda-dfd-data";

// Edge color legend for Avail trust-boundary crossings
export const AVAIL_EDGE_COLOR_MAP: Record<string, { boundary: string; meaning: string }> = {
  "#333": { boundary: "Data flow", meaning: "internal / P2P transfer" },
  "#e67700": { boundary: "TB0–TB1", meaning: "L2 submission → Block builder" },
  "#2f9e44": { boundary: "TB3", meaning: "DAS sampling (Light Client → Full Node)" },
  "#7048e8": { boundary: "TB4–TB5", meaning: "VectorX bridge (Avail → Ethereum)" },
  "#e03131": { boundary: "Admin", meaning: "privileged / emergency (Guardian)" },
};

export const AVAIL_DFD: DfdSchema = {
  diagrams: [
    /* ───────────────────── L1: Trust Boundaries ───────────────────── */
    {
      id: "level1",
      level: "L1",
      title: "Trust Boundaries",
      subtitle: "Avail DA system boundaries · BABE+GRANDPA → Erasure+KZG → DAS → VectorX",
      nodes: [
        // External entities
        { id: "ee_l2", type: "external_entity", label: "L2 Rollup\nSequencer", position: { x: 50, y: 100 }, width: 150, height: 55, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "ee_l2c", type: "external_entity", label: "L2 Smart Contract\n(Ethereum)", position: { x: 1250, y: 680 }, width: 170, height: 55, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "ee_guardian", type: "external_entity", label: "Guardian\n(4/7 Multisig)", position: { x: 1150, y: 830 }, width: 170, height: 50, fillColor: "#ffe6e6", strokeColor: "#e03131" },

        // Processes — generous spacing so every arrow is traceable
        { id: "p_validator", type: "process", label: "Validator\nFull Node\n(BABE+GRANDPA)", position: { x: 330, y: 60 }, width: 210, height: 115, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_light", type: "process", label: "Light Client\n(DAS)", position: { x: 1100, y: 65 }, width: 170, height: 95, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_relayer", type: "process", label: "VectorX\nRelayer\n(Succinct)", position: { x: 300, y: 600 }, width: 180, height: 90, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_prover", type: "process", label: "SP1 Prover\n(NetworkProver)", position: { x: 700, y: 600 }, width: 180, height: 90, fillColor: "#e1d5e7", strokeColor: "#9673a6" },

        // Data stores — ds_eds offset right so Validator→EDS and Validator→Chain diverge clearly
        { id: "ds_eds", type: "datastore", label: "EDS + KZG Commitments", position: { x: 570, y: 270 }, width: 200, height: 36, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "ds_chain", type: "datastore", label: "Chain State + Block DB", position: { x: 300, y: 420 }, width: 200, height: 36, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "ds_dht", type: "datastore", label: "DHT P2P (Kademlia)", position: { x: 1100, y: 280 }, width: 175, height: 36, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "ds_contract", type: "datastore", label: "SP1Vector Contract\n(Ethereum)", position: { x: 950, y: 740 }, width: 200, height: 44, fillColor: "#fff2cc", strokeColor: "#d6b656" },
      ],
      edges: [
        // Submission path (L2 → Validator)
        { id: "e01", source: "ee_l2", target: "p_validator", label: "submitData\n(appId, blob)", strokeColor: "#e67700", strokeWidth: 2 },
        // Validator → storage — two edges diverge: straight-down vs diagonal-right
        { id: "e02", source: "p_validator", target: "ds_chain", label: "Finalized block", strokeColor: "#333", strokeWidth: 2 },
        { id: "e03", source: "p_validator", target: "ds_eds", label: "EDS + KZG commit", strokeColor: "#333", strokeWidth: 2 },
        // DAS path — Full Node RPC is the actual primary source.
        // Code: DHT first → RPC fallback, but real-world DHT hit rate ≈ 0% (ProbeLab 2025-21).
        { id: "e05", source: "p_light", target: "p_validator", label: "kate_queryProof", strokeColor: "#2f9e44", strokeWidth: 2 },
        { id: "e06", source: "p_validator", target: "p_light", label: "Cell + KZG proof", strokeColor: "#2f9e44", strokeWidth: 2, dashed: true },
        // DHT edges — vertical (light ↔ ds_dht same column)
        { id: "e04", source: "p_light", target: "ds_dht", label: "DHT re-share", strokeColor: "#2f9e44", strokeWidth: 2, dashed: true },
        { id: "e07", source: "ds_dht", target: "p_light", label: "DHT GET (hit ≈ 0%)", strokeColor: "#2f9e44", strokeWidth: 2, dashed: true },
        // L2 data retrieval
        { id: "e08", source: "ee_l2", target: "ds_chain", label: "Data retrieval\n(AppId query)", strokeColor: "#e67700", strokeWidth: 2, dashed: true },
        // VectorX bridge path
        { id: "e09", source: "ds_chain", target: "p_relayer", label: "Headers + data roots", strokeColor: "#7048e8", strokeWidth: 2 },
        { id: "e10", source: "p_relayer", target: "p_prover", label: "SP1 prove request", strokeColor: "#7048e8", strokeWidth: 2 },
        { id: "e11", source: "p_prover", target: "p_relayer", label: "PLONK proof", strokeColor: "#7048e8", strokeWidth: 2, dashed: true },
        { id: "e12", source: "p_relayer", target: "ds_contract", label: "commitHeaderRange()", strokeColor: "#7048e8", strokeWidth: 2 },
        // L2 verification via contract
        { id: "e13", source: "ds_contract", target: "ee_l2c", label: "verifyAttestation()", strokeColor: "#7048e8", strokeWidth: 2, dashed: true },
        // Guardian emergency
        { id: "e14", source: "ee_guardian", target: "ds_contract", label: "upgrade / freeze\n⚠ no timelock", strokeColor: "#e03131", strokeWidth: 2, dashed: true },
      ],
      trustBoundaries: [
        { id: "tb0", label: "TB0: L2 → Mempool", color: "#e67700", position: { x: 270, y: 30 }, width: 4, height: 450, orientation: "vertical" },
        { id: "tb3", label: "TB3: DAS Network", color: "#2f9e44", position: { x: 1060, y: 30 }, width: 4, height: 350, orientation: "vertical" },
        { id: "tb4", label: "TB4–TB5: VectorX → Ethereum", color: "#7048e8", position: { x: 240, y: 540 }, width: 920, height: 300 },
      ],
      notes: [
        "TB0: fee-only spam defense. AppId is permissionless (anyone can create one). No semantic validation of the data itself.",
        "TB3: the code path is DHT first → RPC fallback, but in real-world operation DHT cache hit ≈ 0% (ProbeLab 2025-21: 0 of 10 cells obtained from DHT). Full Node RPC is effectively the only cell source.",
        "⚠ The Light Client effectively depends on the Full Node. With ~527 concurrent peers, the probability of overlapping cell positions is extremely low. 'Light client P2P sampling' is a design goal, not the current operational reality.",
        "TB4–TB5: the VectorX relayer is permissioned (single EOA). On failure the bridge halts, with no recovery mechanism (confirmed by L2BEAT).",
        "Guardian: 4/7 multisig. VectorX can be upgraded instantly (NO timelock). The Bridge (AvailBridge) enforces a 24h timelock.",
      ],
    },

    /* ───────────────────── L2: Validator Node ───────────────────── */
    {
      id: "validator",
      level: "L2",
      title: "Validator Node",
      subtitle: "Substrate · submitData → Mempool → BABE Block Build → Erasure Code + KZG → GRANDPA Finality · ~20s block / ~40s finality",
      nodes: [
        { id: "ee_l2", type: "external_entity", label: "L2 Batcher", position: { x: 30, y: 180 }, width: 130, height: 50, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "ee_p2p", type: "external_entity", label: "P2P Network\n(Validators)", position: { x: 1250, y: 130 }, width: 140, height: 55, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "p_mempool", type: "process", label: "Mempool\nCheckAppId", position: { x: 220, y: 150 }, width: 150, height: 85, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "ds_txpool", type: "datastore", label: "Tx Pool", position: { x: 230, y: 310 }, width: 130, height: 34, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "p_babe", type: "process", label: "BABE\nSlot Leader\nSelection", position: { x: 440, y: 120 }, width: 160, height: 95, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_erasure", type: "process", label: "Erasure Coder\n(Reed-Solomon\nk→2k)", position: { x: 520, y: 320 }, width: 170, height: 95, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_kzg", type: "process", label: "KZG\nCommitment\nGenerator", position: { x: 700, y: 150 }, width: 160, height: 95, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_grandpa", type: "process", label: "GRANDPA\nFinality\n(2/3+ votes)", position: { x: 960, y: 140 }, width: 170, height: 100, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "ds_block", type: "datastore", label: "Block DB + Chain State", position: { x: 700, y: 400 }, width: 190, height: 36, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "ds_valset", type: "datastore", label: "Validator Set (NPoS)", position: { x: 400, y: 490 }, width: 170, height: 36, fillColor: "#fff2cc", strokeColor: "#d6b656" },
      ],
      edges: [
        { id: "v01", source: "ee_l2", target: "p_mempool", label: "submitData\n(appId, data)", strokeColor: "#333", strokeWidth: 2 },
        { id: "v02", source: "p_mempool", target: "ds_txpool", label: "Validated tx", strokeColor: "#333", strokeWidth: 2 },
        { id: "v03", source: "ds_txpool", target: "p_babe", label: "txs", strokeColor: "#333", strokeWidth: 2 },
        { id: "v04", source: "ds_valset", target: "p_babe", label: "VRF priority", strokeColor: "#333", strokeWidth: 2, dashed: true },
        { id: "v05", source: "p_babe", target: "p_erasure", label: "Data matrix", strokeColor: "#333", strokeWidth: 2 },
        { id: "v06", source: "p_erasure", target: "p_kzg", label: "Extended matrix\n(2k×2k)", strokeColor: "#333", strokeWidth: 2 },
        { id: "v07", source: "p_kzg", target: "p_grandpa", label: "Block + Header\n(KZG commitments)", strokeColor: "#333", strokeWidth: 2 },
        { id: "v08", source: "p_grandpa", target: "ds_block", label: "Finalized block", strokeColor: "#333", strokeWidth: 2 },
        { id: "v09", source: "p_grandpa", target: "ee_p2p", label: "Block broadcast\n(Gossip)", strokeColor: "#333", strokeWidth: 2 },
        { id: "v10", source: "ds_valset", target: "p_grandpa", label: "Voting power", strokeColor: "#333", strokeWidth: 2, dashed: true },
      ],
      trustBoundaries: [],
      notes: [
        "Verification sources: avail/pallets/system (data_availability pallet), avail-core/kate (KZG+erasure)",
        "Erasure: k×k original → 2k×2k Reed-Solomon extension. Recoverable from 50%+.",
        "KZG: a polynomial commitment is generated per row → included in the header extension. Other validators re-verify it.",
        "BABE: VRF-based slot leader selection. Multiple leaders are possible in the same slot (fork → resolved by GRANDPA).",
      ],
    },

    /* ───────────────────── L2: Consensus (BABE + GRANDPA) ───────────────────── */
    {
      id: "consensus",
      level: "L2",
      title: "Consensus",
      subtitle: "BABE (probabilistic slot) + GRANDPA (deterministic finality) · ~20s block time · 2/3+ BFT finality",
      nodes: [
        { id: "ee_submitter", type: "external_entity", label: "Rollup\nSubmitter", position: { x: 30, y: 170 }, width: 130, height: 50, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "ee_lc", type: "external_entity", label: "Light Client /\nVectorX", position: { x: 1250, y: 250 }, width: 140, height: 55, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "p_check", type: "process", label: "CheckAppId +\nsubmitData", position: { x: 210, y: 140 }, width: 155, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "ds_pool", type: "datastore", label: "Tx Pool", position: { x: 220, y: 290 }, width: 130, height: 34, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "p_slot", type: "process", label: "BABE Slot\nLeader", position: { x: 420, y: 110 }, width: 150, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_build", type: "process", label: "Block Proposal\n(EDS + KZG)", position: { x: 420, y: 275 }, width: 170, height: 90, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_header", type: "process", label: "Header\nExtension\n(Commitments)", position: { x: 680, y: 130 }, width: 170, height: 90, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_import", type: "process", label: "Block Import +\nBroadcast", position: { x: 680, y: 310 }, width: 170, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_grandpa", type: "process", label: "GRANDPA\nFinality\n(2/3+ precommit)", position: { x: 960, y: 210 }, width: 190, height: 100, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "ds_valset", type: "datastore", label: "Validator Set (NPoS)", position: { x: 440, y: 440 }, width: 170, height: 36, fillColor: "#fff2cc", strokeColor: "#d6b656" },
      ],
      edges: [
        { id: "c01", source: "ee_submitter", target: "p_check", label: "submitData(appId)", strokeColor: "#333", strokeWidth: 2 },
        { id: "c02", source: "p_check", target: "ds_pool", label: "Validated tx", strokeColor: "#333", strokeWidth: 2 },
        { id: "c03", source: "ds_pool", target: "p_slot", label: "txs", strokeColor: "#333", strokeWidth: 2 },
        { id: "c04", source: "p_slot", target: "p_build", label: "Slot assigned\n(VRF)", strokeColor: "#333", strokeWidth: 2 },
        { id: "c05", source: "p_build", target: "p_header", label: "Extended matrix +\nKZG rows", strokeColor: "#333", strokeWidth: 2 },
        { id: "c06", source: "p_header", target: "p_import", label: "Block\n(header + body)", strokeColor: "#333", strokeWidth: 2 },
        { id: "c07", source: "p_import", target: "p_grandpa", label: "Proposed block", strokeColor: "#333", strokeWidth: 2 },
        { id: "c08", source: "p_grandpa", target: "ee_lc", label: "Finalized header\n(broadcast)", strokeColor: "#333", strokeWidth: 2 },
        { id: "c09", source: "ds_valset", target: "p_slot", label: "VRF priority", strokeColor: "#333", strokeWidth: 2, dashed: true },
        { id: "c10", source: "ds_valset", target: "p_grandpa", label: "Voting power", strokeColor: "#333", strokeWidth: 2, dashed: true },
      ],
      trustBoundaries: [],
      notes: [
        "BABE: probabilistic slot assignment (VRF). Multiple leaders are possible in the same slot → forks can occur (resolved by GRANDPA).",
        "GRANDPA: finalizes a chain of blocks at once (by prefix, not individual blocks). Requires agreement from 2/3+ of validators.",
        "Combined properties: BABE guarantees liveness (blocks are always produced), GRANDPA guarantees safety (finalized blocks are irreversible).",
        "Verification sources: avail/node/consensus (sp-consensus-babe), polkadot-sdk/substrate/client/grandpa",
      ],
    },

    /* ───────────────────── L2: Light Client (DAS) ───────────────────── */
    {
      id: "light",
      level: "L2",
      title: "Light Client",
      subtitle: "avail-light · KZG validity proof DAS · Code: DHT→RPC order, Reality: depends on Full Node RPC (DHT hit ≈ 0%)",
      nodes: [
        { id: "ee_fullnode", type: "external_entity", label: "Full Node\n(WS/RPC)", position: { x: 30, y: 160 }, width: 130, height: 55, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "ee_dht", type: "external_entity", label: "DHT P2P\nNetwork", position: { x: 30, y: 400 }, width: 130, height: 50, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "p_header_listen", type: "process", label: "Finalized Header\nListener", position: { x: 230, y: 120 }, width: 170, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_header_val", type: "process", label: "Header Validator\n(Finality Sync)", position: { x: 470, y: 120 }, width: 170, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "ds_header", type: "datastore", label: "Header Store", position: { x: 710, y: 140 }, width: 140, height: 34, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "p_sampler", type: "process", label: "Sample\nPlanner", position: { x: 470, y: 280 }, width: 140, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_dht_fetch", type: "process", label: "DHT Fetch\n(Kademlia)", position: { x: 230, y: 310 }, width: 155, height: 75, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_rpc_fallback", type: "process", label: "RPC Fallback\nFetch", position: { x: 230, y: 450 }, width: 155, height: 70, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_verifier", type: "process", label: "KZG Proof\nVerifier", position: { x: 710, y: 280 }, width: 155, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_confidence", type: "process", label: "Confidence\nCalculator", position: { x: 960, y: 280 }, width: 155, height: 80, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_reshare", type: "process", label: "DHT Re-share\n(optional)", position: { x: 710, y: 430 }, width: 155, height: 65, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "ds_confidence", type: "datastore", label: "Confidence Store\n(RocksDB)", position: { x: 960, y: 430 }, width: 155, height: 40, fillColor: "#fff2cc", strokeColor: "#d6b656" },
      ],
      edges: [
        { id: "l01", source: "ee_fullnode", target: "p_header_listen", label: "Finalized headers\n(WS subscription)", strokeColor: "#333", strokeWidth: 2 },
        { id: "l02", source: "p_header_listen", target: "p_header_val", label: "Raw header", strokeColor: "#333", strokeWidth: 2 },
        { id: "l03", source: "p_header_val", target: "ds_header", label: "Validated header", strokeColor: "#333", strokeWidth: 2 },
        { id: "l04", source: "ds_header", target: "p_sampler", label: "Height queue", strokeColor: "#333", strokeWidth: 2 },
        { id: "l05", source: "p_sampler", target: "p_dht_fetch", label: "Random cell\ncoordinates", strokeColor: "#333", strokeWidth: 2 },
        { id: "l06", source: "p_dht_fetch", target: "ee_dht", label: "Kademlia GET", strokeColor: "#333", strokeWidth: 2 },
        { id: "l07", source: "p_dht_fetch", target: "p_rpc_fallback", label: "DHT miss →\nfallback", strokeColor: "#333", strokeWidth: 2, dashed: true },
        { id: "l08", source: "p_rpc_fallback", target: "ee_fullnode", label: "kate_queryProof\n(RPC)", strokeColor: "#333", strokeWidth: 2 },
        { id: "l09", source: "p_dht_fetch", target: "p_verifier", label: "Cell + proof", strokeColor: "#333", strokeWidth: 2 },
        { id: "l10", source: "p_rpc_fallback", target: "p_verifier", label: "Cell + proof", strokeColor: "#333", strokeWidth: 2 },
        { id: "l11", source: "p_verifier", target: "p_confidence", label: "Verified cell\ncount", strokeColor: "#333", strokeWidth: 2 },
        { id: "l12", source: "p_confidence", target: "ds_confidence", label: "Confidence %", strokeColor: "#333", strokeWidth: 2 },
        { id: "l13", source: "p_verifier", target: "p_reshare", label: "Verified cell\n(re-share to DHT)", strokeColor: "#333", strokeWidth: 2, dashed: true },
      ],
      trustBoundaries: [],
      notes: [
        "Verification sources: avail-light/core/src/network.rs (DHTWithRPCFallbackClient), avail-light/core/src/light_client.rs",
        "Code path order: (1) DHT Kademlia GET → (2) unfetched positions → RPC fallback (kate_queryProof). Cells received via RPC are re-shared to the DHT (insert_cells_into_dht).",
        "⚠ Real-world operation: per ProbeLab 2025-21, DHT hit rate ≈ 0%. 0 of 10 cells obtained from DHT, 100% RPC fallback. With ~527 concurrent peers, the probability of overlapping block·cell positions is extremely low.",
        "KZG validity proof: no fraud proof needed — encoding correctness is guaranteed mathematically. Proof verification is independent of the cell source.",
        "RPCOnly mode (skips DHT) and P2POnly mode (skips RPC) are configurable. The block reconstruction protocol is still under development (L2BEAT).",
      ],
    },

    /* ───────────────────── L2: VectorX Bridge ───────────────────── */
    {
      id: "vectorx",
      level: "L2",
      title: "VectorX Bridge",
      subtitle: "succinctlabs/sp1-vector · Permissioned relayer (single EOA) · SP1 PLONK proof · ~120 min interval · ⚠ NO timelock",
      nodes: [
        { id: "ee_avail", type: "external_entity", label: "Avail RPC\n(Full Node)", position: { x: 30, y: 200 }, width: 140, height: 55, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "ee_prover", type: "external_entity", label: "Succinct Prover\nNetwork (GPU)", position: { x: 530, y: 420 }, width: 180, height: 60, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "ee_eth", type: "external_entity", label: "Ethereum L1", position: { x: 1100, y: 420 }, width: 140, height: 55, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },
        { id: "ee_l2c", type: "external_entity", label: "L2 Consumer\n(DA verification)", position: { x: 1100, y: 200 }, width: 160, height: 55, fillColor: "#dae8fc", strokeColor: "#6c8ebf" },

        { id: "p_fetcher", type: "process", label: "RpcDataFetcher\n(header + justification)", position: { x: 220, y: 130 }, width: 210, height: 90, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_planner", type: "process", label: "Header Range\nPlanner\n(latestBlock → target)", position: { x: 220, y: 290 }, width: 210, height: 95, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_builder", type: "process", label: "SP1 Input\nBuilder", position: { x: 530, y: 130 }, width: 180, height: 90, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_proof", type: "process", label: "SP1 Proof\nGenerator\n(PLONK)", position: { x: 530, y: 290 }, width: 200, height: 95, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_relayer", type: "process", label: "Relayer Signer\n(KMS / EOA)", position: { x: 810, y: 200 }, width: 190, height: 90, fillColor: "#d5e8d4", strokeColor: "#82b366" },
        { id: "p_verifier", type: "process", label: "SP1 Verifier\nGateway", position: { x: 810, y: 100 }, width: 190, height: 80, fillColor: "#e1d5e7", strokeColor: "#9673a6" },

        { id: "ds_contract", type: "datastore", label: "SP1Vector Contract", position: { x: 830, y: 370 }, width: 190, height: 36, fillColor: "#fff2cc", strokeColor: "#d6b656" },
        { id: "ee_guardian", type: "external_entity", label: "Guardian\n(4/7 Multisig)", position: { x: 1060, y: 530 }, width: 190, height: 50, fillColor: "#ffe6e6", strokeColor: "#e03131" },
      ],
      edges: [
        { id: "b01", source: "ee_avail", target: "p_fetcher", label: "GRANDPA\njustifications +\nheaders", strokeColor: "#333", strokeWidth: 2 },
        { id: "b02", source: "p_fetcher", target: "p_planner", label: "Header data", strokeColor: "#333", strokeWidth: 2 },
        { id: "b03", source: "p_planner", target: "p_builder", label: "Header range\n(trusted → target)", strokeColor: "#333", strokeWidth: 2 },
        { id: "b04", source: "p_builder", target: "p_proof", label: "SP1 circuit\ninput", strokeColor: "#333", strokeWidth: 2 },
        { id: "b05", source: "p_proof", target: "ee_prover", label: "Prove request\n(NetworkProver)", strokeColor: "#333", strokeWidth: 2 },
        { id: "b06", source: "ee_prover", target: "p_proof", label: "PLONK proof", strokeColor: "#333", strokeWidth: 2, dashed: true },
        { id: "b07", source: "p_proof", target: "p_relayer", label: "Proof +\npublicValues", strokeColor: "#333", strokeWidth: 2 },
        { id: "b08", source: "p_relayer", target: "ds_contract", label: "commitHeaderRange()", strokeColor: "#333", strokeWidth: 2 },
        { id: "b09", source: "p_relayer", target: "p_verifier", label: "verifyProof", strokeColor: "#333", strokeWidth: 2 },
        { id: "b10", source: "ds_contract", target: "ee_eth", label: "EVM tx", strokeColor: "#333", strokeWidth: 2 },
        { id: "b11", source: "ds_contract", target: "ee_l2c", label: "verifyAttestation()\n(data root query)", strokeColor: "#e03131", strokeWidth: 2, dashed: true },
        { id: "b12", source: "ee_guardian", target: "ds_contract", label: "upgrade impl /\nfreeze verifier\n⚠ no timelock", strokeColor: "#e03131", strokeWidth: 2, dashed: true },
      ],
      trustBoundaries: [],
      notes: [
        "Verification sources: succinctlabs/sp1-vector script/bin/operator.rs, contracts/src/SP1Vector.sol",
        "Relayer: single EOA (0x27BF...), nonce=2632, checkRelayer=true. Previous relayer 0x3243 revoked.",
        "On-chain verification: only commitHeaderRange() is called (bridge write-only). verifyAttestation() called 0 times (not yet integrated with L2).",
        "Guardian: 4/7 multisig = DEFAULT_ADMIN. VectorX has NO timelock (instant upgrade). AvailBridge enforces a 24h timelock.",
        "Average relay interval: ~120 min, ~358 blocks/batch. Gas per commit: ~458,612. LOOP_INTERVAL_MINS=60 (client-side control only).",
      ],
    },
  ],
};
