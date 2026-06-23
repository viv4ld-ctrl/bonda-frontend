/**
 * Per-DA static metadata (brand color, label, type, blurb).
 *
 * Brand color goes to: card top border (3px), Radar polygon fill+stroke.
 * Use the existing CSS variables — DO NOT introduce new color tokens.
 */

import type { SourceName } from "@/lib/api";

export type DaId = Extract<SourceName, "ethereum" | "eigenda" | "celestia" | "avail">;

export type DaMeta = {
  id: DaId;
  name: string;
  type: "Public Blockchain" | "DA Service";
  /** CSS color literal — matches `--da-<id>` in globals.css. */
  brand: string;
  blurb: string;
  /**
   * Protocol MAX throughput (theoretical capacity, NOT measured demand),
   * pre-formatted GB/h. This is the "why use it" signal — e.g. EigenDA's 24h
   * volume looks small, but its ceiling (360 GB/h) dwarfs the others.
   * Sources (2026): EigenDA V2 100 MB/s; Celestia max_bytes=32 MiB / 6s block
   * (confirmed live RPC 2026-06-16, consensus_params max_bytes=33554432) =
   * 5.33 MiB/s = 20.1 GB/h; Ethereum Fusaka max 21 blobs x 128 KiB / 12s
   * = 0.22 MB/s; Avail 4 MB / 20s = 0.2 MB/s. Each x3600s -> GB/h.
   */
  maxThroughput: string;
};

export const DA_META: Record<DaId, DaMeta> = {
  ethereum: {
    id: "ethereum",
    name: "Ethereum DA",
    type: "Public Blockchain",
    brand: "#475569", // --da-ethereum
    blurb: "L1 blob space introduced by EIP-4844. Retained ~18 days, then pruned.",
    maxThroughput: "0.8",
  },
  eigenda: {
    id: "eigenda",
    name: "EigenDA",
    type: "DA Service",
    brand: "#1f3a8a", // --da-eigenda
    blurb: "Restaking-secured DA on EigenLayer. Operator quorums hold the data shards.",
    maxThroughput: "360",
  },
  celestia: {
    id: "celestia",
    name: "Celestia",
    type: "Public Blockchain",
    brand: "#6941c6", // --da-celestia
    blurb: "Modular L1 built purely for DA, using Data Availability Sampling.",
    maxThroughput: "20.1",
  },
  avail: {
    id: "avail",
    name: "Avail",
    type: "Public Blockchain",
    brand: "#0891b2", // --da-avail
    blurb:
      "DA-focused chain spun out of Polygon Labs. KZG commitments + light-client verification.",
    maxThroughput: "0.72",
  },
};

export const DA_ORDER: readonly DaId[] = ["ethereum", "eigenda", "celestia", "avail"];

export function isDaId(v: string): v is DaId {
  return v === "ethereum" || v === "eigenda" || v === "celestia" || v === "avail";
}
