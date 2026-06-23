import type { DfdDiagramId } from "./dfd-image-map";

export type StepLabel = {
  /** 1-based ordinal (step diagrams) or sequential index (edge diagrams) */
  n: number;
  /** Display label */
  label: string;
  /** Circled glyph for step diagrams, undefined for edge diagrams */
  glyph?: string;
  /** Optional color (for TB-colored edges) */
  color?: string;
};

export const DFD_LABELS: Record<DfdDiagramId, StepLabel[]> = {
  // ── EigenDA ──
  dispersal: [
    { n: 1, glyph: "①", label: "payload" },
    { n: 2, glyph: "②", label: "disperse" },
    { n: 3, glyph: "③", label: "store blob" },
    { n: 4, glyph: "④", label: "dispatch" },
    { n: 5, glyph: "⑤", label: "encode" },
    { n: 6, glyph: "⑥", label: "chunks" },
    { n: 7, glyph: "⑦", label: "store-req" },
    { n: 8, glyph: "⑧", label: "BLS sig" },
    { n: 9, glyph: "⑨", label: "attest" },
    { n: 10, glyph: "⑩", label: "checkDACert" },
    { n: 11, glyph: "⑪", label: "DACert" },
    { n: 12, glyph: "⑫", label: "gov" },
  ],
  retrieval: [
    { n: 1, glyph: "①", label: "cert URL" },
    { n: 2, glyph: "②", label: "checkDACert" },
    { n: 3, glyph: "③", label: "cache" },
    { n: 4, glyph: "④", label: "GetBlob·noauth" },
    { n: 5, glyph: "⑤", label: "fallback" },
    { n: 6, glyph: "⑥", label: "payload" },
  ],
  // ── Ethereum ──
  "ethereum-write": [
    { n: 1, glyph: "①", label: "blob tx" },
    { n: 2, glyph: "②", label: "validate" },
    { n: 3, glyph: "③", label: "forward" },
    { n: 4, glyph: "④", label: "KZG commit" },
    { n: 5, glyph: "⑤", label: "gossip" },
    { n: 6, glyph: "⑥", label: "store" },
  ],
  "ethereum-read": [
    { n: 1, glyph: "①", label: "sample" },
    { n: 2, glyph: "②", label: "DA check" },
    { n: 3, glyph: "③", label: "rebuild" },
    { n: 4, glyph: "④", label: "read shards" },
    { n: 5, glyph: "⑤", label: "serve" },
  ],
  "ethereum-l1": [
    { n: 1, label: "Blob TX", color: "#FF0000" },
    { n: 2, label: "Store" },
    { n: 3, label: "Valid blobs" },
    { n: 4, label: "engine_getBlobs", color: "#0066CC" },
    { n: 5, label: "KZG commit", color: "#9933FF" },
    { n: 6, label: "Data columns", color: "#FF8C00" },
    { n: 7, label: "Verified cols", color: "#FF8C00" },
    { n: 8, label: "Reconstruct" },
    { n: 9, label: "verify_cell_kzg", color: "#9933FF" },
    { n: 10, label: "DA vote" },
  ],
  // ── Celestia ──
  "celestia-write": [
    { n: 1, glyph: "①", label: "submit" },
    { n: 2, glyph: "②", label: "CheckTx" },
    { n: 3, glyph: "③", label: "build EDS" },
    { n: 4, glyph: "④", label: "commit" },
    { n: 5, glyph: "⑤", label: "prove" },
    { n: 6, glyph: "⑥", label: "post" },
    { n: 7, glyph: "⑦", label: "guardian" },
  ],
  "celestia-read": [
    { n: 1, glyph: "①", label: "header" },
    { n: 2, glyph: "②", label: "sample" },
    { n: 3, glyph: "③", label: "shrex" },
    { n: 4, glyph: "④", label: "get share" },
    { n: 5, glyph: "⑤", label: "serve" },
  ],
  "celestia-consensus": [
    { n: 1, label: "BlobTx" },
    { n: 2, label: "validated tx" },
    { n: 3, label: "txs" },
    { n: 4, label: "priority" },
    { n: 5, label: "Block (square+EDS+DAH)" },
    { n: 6, label: "accept → prevote" },
    { n: 7, label: "+2/3 prevotes" },
    { n: 8, label: "+2/3 precommits" },
    { n: 9, label: "finalized block" },
    { n: 10, label: "BlockParts (P2P)" },
  ],
  "celestia-bridge": [
    { n: 1, label: "Raw block+header" },
    { n: 2, label: "Header+Commit+Data+ValSet" },
    { n: 3, label: "raw txs" },
    { n: 4, label: "shares+proofs" },
    { n: 5, label: "EDS" },
    { n: 6, label: "DataHash notify" },
    { n: 7, label: "PutODSQ4()" },
    { n: 8, label: "ExtendedHeader" },
    { n: 9, label: "samples" },
    { n: 10, label: "blocks" },
    { n: 11, label: "Blob+NMT proof" },
  ],
  // ── Avail ──
  "avail-write": [
    { n: 1, glyph: "①", label: "submit" },
    { n: 2, glyph: "②", label: "appId" },
    { n: 3, glyph: "③", label: "build" },
    { n: 4, glyph: "④", label: "encode" },
    { n: 5, glyph: "⑤", label: "finalize" },
    { n: 6, glyph: "⑥", label: "read" },
    { n: 7, glyph: "⑦", label: "prove" },
    { n: 8, glyph: "⑧", label: "post" },
    { n: 9, glyph: "⑨", label: "guardian" },
  ],
  "avail-read": [
    { n: 1, glyph: "①", label: "header" },
    { n: 2, glyph: "②", label: "plan" },
    { n: 3, glyph: "③", label: "fetch" },
    { n: 4, glyph: "④", label: "verify" },
    { n: 5, glyph: "⑤", label: "store" },
    { n: 6, glyph: "⑥", label: "bridge" },
  ],
  "avail-l1": [
    { n: 1, label: "submitData", color: "#e67700" },
    { n: 2, label: "Finalized block" },
    { n: 3, label: "EDS+KZG commit" },
    { n: 4, label: "kate_queryProof", color: "#2f9e44" },
    { n: 5, label: "Cell+KZG proof", color: "#2f9e44" },
    { n: 6, label: "DHT re-share", color: "#2f9e44" },
    { n: 7, label: "Data retrieval", color: "#e67700" },
    { n: 8, label: "Headers+data roots", color: "#7048e8" },
    { n: 9, label: "SP1 prove request", color: "#7048e8" },
    { n: 10, label: "PLONK proof", color: "#7048e8" },
    { n: 11, label: "commitHeaderRange()", color: "#7048e8" },
    { n: 12, label: "verifyAttestation()", color: "#7048e8" },
    { n: 13, label: "upgrade/freeze", color: "#e03131" },
  ],
  "avail-light": [
    { n: 1, label: "Finalized headers (WS)" },
    { n: 2, label: "Raw header" },
    { n: 3, label: "Validated header" },
    { n: 4, label: "Height queue" },
    { n: 5, label: "Random cell coords" },
    { n: 6, label: "Kademlia GET" },
    { n: 7, label: "DHT miss→fallback" },
    { n: 8, label: "kate_queryProof (RPC)" },
    { n: 9, label: "Cell+proof" },
    { n: 10, label: "Verified cell count" },
    { n: 11, label: "Confidence %" },
    { n: 12, label: "Re-share to DHT" },
  ],
};
