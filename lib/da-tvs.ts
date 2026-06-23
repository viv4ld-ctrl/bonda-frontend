// =============================================================================
// DA snapshot — TVS (Total Value Secured) + L2 customer list per DA layer.
//
// Source: L2BEAT data-availability summary + per-DA detail pages.
// Last refreshed: 2026-06-18 (TVS only; L2 list curation unchanged).
//   https://l2beat.com/data-availability/summary
//
// Each `l2s` array is sorted by TVS descending — first N rendered as logos
// on the home page, rest revealed via the "+N" hover popover.
//
// Refresh policy:
//   - Bump `tvs_usd` here on each release (numbers move on the order of
//     days, not minutes — a live collector is its own ticket).
//   - Re-audit the `l2s` list every few weeks (logos curated manually; new
//     L2s aren't auto-added).
//   - When a DA's L2 count diverges from L2BEAT's reported count, prefer
//     L2BEAT's number as truth and reconcile our list on the next pass.
// =============================================================================

import type { SourceName } from "@/lib/api";

export type L2Customer = {
  /** Filename slug under /public/logos/l2/<slug>.png — matches L2BEAT's icon slug. */
  slug: string;
  /** Human-readable name shown on hover. */
  name: string;
};

export type DaTvsSnapshot = {
  source: SourceName;
  /** TVS in USD. */
  tvs_usd: number;
  /** Full L2 list, sorted by TVS desc. project_count = l2s.length. */
  l2s: L2Customer[];
};

export const DA_TVS_SNAPSHOT: Record<SourceName, DaTvsSnapshot> = {
  ethereum: {
    source: "ethereum",
    tvs_usd: 35_020_000_000,
    l2s: [
      { slug: "arbitrum", name: "Arbitrum One" },
      { slug: "base", name: "Base Chain" },
      { slug: "op-mainnet", name: "OP Mainnet" },
      { slug: "mantle", name: "Mantle" },
      { slug: "lighter", name: "Lighter" },
      { slug: "starknet", name: "Starknet" },
      { slug: "linea", name: "Linea" },
      { slug: "ink", name: "Ink" },
      { slug: "zksync-era", name: "ZKsync Era" },
      { slug: "world", name: "World Chain" },
      { slug: "katana", name: "Katana" },
      { slug: "blast", name: "Blast" },
      { slug: "unichain", name: "Unichain" },
      { slug: "bob", name: "BOB" },
      { slug: "abstract", name: "Abstract" },
      { slug: "scroll", name: "Scroll" },
      { slug: "lisk", name: "Lisk" },
      { slug: "morph", name: "Morph" },
      { slug: "metis", name: "Metis Andromeda" },
      { slug: "soneium", name: "Soneium" },
      { slug: "sxnetwork", name: "SX Network" },
      { slug: "taiko", name: "Taiko Alethia" },
      { slug: "hashkey", name: "HashKey Chain" },
      { slug: "zircuit", name: "Zircuit" },
      { slug: "swell", name: "Swellchain" },
      { slug: "loopring", name: "Loopring" },
      { slug: "xlayer", name: "X Layer" },
      { slug: "mode", name: "Mode Network" },
      { slug: "bobanetwork", name: "Boba Network" },
      { slug: "zora", name: "Zora" },
      { slug: "aztecv1", name: "Zk.Money v1 (Aztec v1)" },
      { slug: "adi", name: "ADI Chain" },
      { slug: "zeronetwork", name: "ZERO Network" },
      { slug: "hemi", name: "Hemi" },
      { slug: "shape", name: "Shape" },
      { slug: "fluent", name: "Fluent" },
      { slug: "facet", name: "Facet v1" },
      { slug: "metal", name: "Metal" },
      { slug: "superseed", name: "Superseed" },
      { slug: "dbk", name: "DeBank Chain" },
      { slug: "phala", name: "Phala" },
      { slug: "swan", name: "Swan Chain" },
      { slug: "r0ar", name: "R0ar" },
      { slug: "race", name: "Race Network" },
      { slug: "deri", name: "Deri" },
      { slug: "jovay", name: "Jovay" },
      { slug: "syndicate", name: "Syndicate Chain" },
      { slug: "cartesi-prt-honeypot-v2", name: "Cartesi PRT Honeypot v2" },
      { slug: "forknet", name: "Forknet" },
      { slug: "aztecnetwork", name: "Aztec Network" },
      { slug: "ethscriptions", name: "Ethscriptions" },
    ],
  },
  eigenda: {
    source: "eigenda",
    tvs_usd: 748_830_000,
    // RISE leads EigenDA 14d traffic (58% of bytes posted per blobs.eigenda.xyz)
    // but L2BEAT hadn't added it yet at snapshot time.
    l2s: [
      { slug: "rise", name: "RISE" },
      { slug: "megaeth", name: "MegaETH" },
      { slug: "ronin-network", name: "Ronin" },
      { slug: "fuel", name: "Fuel Ignition" },
      { slug: "aevo", name: "Aevo" },
      { slug: "celo", name: "Celo" },
      { slug: "soon", name: "SOON Mainnet" },
    ],
  },
  celestia: {
    source: "celestia",
    tvs_usd: 182_060_000,
    l2s: [
      { slug: "mantapacific", name: "Manta Pacific" },
      { slug: "derive", name: "Derive" },
      { slug: "orderly", name: "Orderly Network" },
      { slug: "eclipse", name: "Eclipse" },
      { slug: "k2", name: "K2" },
      { slug: "lightlink", name: "LightLink" },
      { slug: "nillion", name: "Nillion" },
      { slug: "rari", name: "RARI Chain" },
      { slug: "b3", name: "B3" },
      { slug: "towns", name: "Towns" },
      { slug: "ancient8", name: "Ancient8" },
      { slug: "settlus", name: "Settlus" },
    ],
  },
  avail: {
    source: "avail",
    tvs_usd: 27_330_000,
    l2s: [
      { slug: "sophon", name: "Sophon" },
      { slug: "lens", name: "Lens" },
      { slug: "sxt", name: "Space and Time" },
    ],
  },
};

export const TOP_L2_VISIBLE = 5;

export function formatTVS(usd: number): string {
  if (usd >= 1_000_000_000) return `$${(usd / 1_000_000_000).toFixed(2)}B`;
  if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(1)}M`;
  if (usd >= 1_000) return `$${(usd / 1_000).toFixed(1)}K`;
  return `$${usd.toString()}`;
}
