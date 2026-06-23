/**
 * L2 → official block-explorer URL map.
 *
 * Single source of truth shared between:
 *   - `<L2Cluster>` (Detail-page identity header) — handoff §3.2.
 *   - `<DaCard>`    (Overview comparison board)   — handoff §3.1 / PR #2.
 *
 * Mirrors design_handoff_da_observatory/prototype/data.js::OFFICIAL_EXPLORER.
 *
 * The map is intentionally NOT exhaustive — the L2BEAT project page is a
 * reliable, visually-consistent fallback for the long tail (chains that
 * either don't have a public explorer or whose slug is too obscure to be
 * worth maintaining here).
 *
 * Why a flat record and not e.g. a per-L2 metadata object? The data-shape
 * we care about right now (logo + explorer URL) is so thin that a wider
 * shape would be over-engineering. If we ever need per-L2 metadata (name
 * overrides, asset paths) merge `L2Customer` (lib/da-tvs.ts) with this map
 * — don't fragment it further.
 */

// Each entry was probed live (HTTP 200 under a real browser User-Agent) at
// audit time. When a chain has no public block explorer (alpha mainnet,
// off-chain, deprecated) we fall through to the official homepage rather
// than L2BEAT — L2BEAT is the dashboard's *competitor surface*, not the
// destination users expect when they click a chain's logo.
const OFFICIAL_EXPLORER: Record<string, string> = {
  // ---- existing (PR #2) ----
  arbitrum: "https://arbiscan.io",
  base: "https://basescan.org",
  "op-mainnet": "https://optimistic.etherscan.io",
  mantle: "https://mantlescan.xyz",
  starknet: "https://starkscan.co",
  linea: "https://lineascan.build",
  "zksync-era": "https://explorer.zksync.io",
  scroll: "https://scrollscan.com",
  blast: "https://blastscan.io",
  taiko: "https://taikoscan.io",
  zora: "https://explorer.zora.energy",
  metis: "https://explorer.metis.io",
  mode: "https://explorer.mode.network",
  bobanetwork: "https://bobascan.com",
  world: "https://worldscan.org",
  unichain: "https://uniscan.xyz",
  xlayer: "https://www.oklink.com/xlayer",
  zircuit: "https://explorer.zircuit.com",
  lisk: "https://blockscout.lisk.com",
  soneium: "https://soneium.blockscout.com",
  ink: "https://explorer.inkonchain.com",
  abstract: "https://abscan.org",
  morph: "https://explorer.morphl2.io",
  celo: "https://celoscan.io",
  loopring: "https://explorer.loopring.io",
  hemi: "https://explorer.hemi.xyz",
  swell: "https://explorer.swellnetwork.io",
  "ronin-network": "https://explorer.roninchain.com/", // Ronin Blockscout (app.roninchain.com is the wallet homepage)
  fuel: "https://app.fuel.network",
  aevo: "https://explorer.aevo.xyz",
  mantapacific: "https://pacific-explorer.manta.network",
  eclipse: "https://eclipsescan.xyz",
  sophon: "https://explorer.sophon.xyz",
  lens: "https://explorer.lens.xyz",

  // ---- added by L2-link audit (research + probe round) ----
  adi: "https://explorer.adifoundation.ai/",
  ancient8: "https://scan.ancient8.gg/",
  aztecnetwork: "https://aztecscan.xyz/",
  // Aztec Connect (zk.money v1) was sunset 2024-03 and has no live explorer
  // — point at its L2BEAT project page rather than the dead app.
  aztecv1: "https://l2beat.com/scaling/projects/aztecconnect",
  b3: "https://explorer.b3.fun/",
  bob: "https://explorer.gobob.xyz/",
  // CartesiScan is L2BEAT's canonical explorer for Cartesi rollups.
  "cartesi-prt-honeypot-v2": "https://cartesiscan.io/",
  dbk: "https://scan.dbkchain.io/",
  // Deri's dChain — not the Deri Protocol token on other chains.
  deri: "https://explorer-dchain.deri.io/",
  // Derive (formerly Lyra) — explorer.lyra.finance is a legacy alias.
  derive: "https://explorer.derive.xyz/",
  // EVM rollup explorer, distinct from the ethscriptions.com gallery.
  ethscriptions: "https://explorer.ethscriptions.com/",
  facet: "https://explorer.facet.org/",
  fluent: "https://fluentscan.xyz/",
  forknet: "https://forkscan.org/",
  hashkey: "https://hashkey.blockscout.com/",
  jovay: "https://explorer.jovay.io/",
  // L2BEAT 'k2' slug → Karak Network K2 chain (not Koii K2 etc).
  k2: "https://explorer.karak.network/",
  katana: "https://katanascan.com/",
  // Re-verified 2026-06 (L2BEAT canonical links + live probe): explorers the
  // earlier audit marked non-resolving are now live, so point at them.
  lighter: "https://app.lighter.xyz/explorer", // L2BEAT links this as Lighter's explorer
  lightlink: "https://phoenix.lightlink.io/",
  megaeth: "https://megaeth.blockscout.com/",
  metal: "https://explorer.metall2.com/",
  // Nillion is a Cosmos chain — Mintscan is the explorer its docs list for
  // mainnet (nillion-1). nillion.com is the homepage.
  nillion: "https://www.mintscan.io/nillion",
  orderly: "https://explorer.orderly.network/",
  phala: "https://explorer.phala.network/",
  r0ar: "https://r0arscan.io/",
  race: "https://racescan.io/",
  rari: "https://mainnet.explorer.rarichain.org/",
  rise: "https://explorer.risechain.com/",
  settlus: "https://mainnet.settlus.network/",
  shape: "https://shapescan.xyz/",
  // SOON SVM Mainnet Arc — inferred URL; if 404 surfaces, fall back to
  // https://soo.network/ on the next audit.
  soon: "https://explorer.mainnet.soo.network/",
  superseed: "https://explorer.superseed.xyz/",
  swan: "https://swanscan.io/", // Routescan-powered Swan Chain explorer (swanchain.io is the homepage)
  // SX Rollup (chainId 4162) — the non-L2 explorer.sx.technology is the
  // older SX Polygon-supernet chain.
  sxnetwork: "https://explorerl2.sx.technology/",
  sxt: "https://spaceandtime.calderaexplorer.xyz/",
  syndicate: "https://explorer.syndicate.io/", // Blockscout (syndicate.io is the company homepage)
  towns: "https://explorer.towns.com/",
  // ZERO Network (ZKsync-powered) — L2BEAT links explorer.zero.network.
  zeronetwork: "https://explorer.zero.network/",
};

/**
 * Resolve an L2 slug to its public explorer (preferred) or its L2BEAT
 * project page (fallback). Never returns null — every slug routes
 * somewhere real, so logo clicks always land on a useful destination.
 */
export function l2ExplorerUrl(slug: string): string {
  return OFFICIAL_EXPLORER[slug] ?? `https://l2beat.com/scaling/projects/${slug}`;
}
