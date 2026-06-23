// Pure lookup over the static eigenda-operator-map.json — safe to import from
// both server and client components. Keep free of any DB / pg / server-only
// references so client bundles don't pull in server-only guards.

import operatorMapJson from "./eigenda-operator-map.json";

export type OperatorMapEntry = { eth_address: string; name: string | null };

const operatorMap: Record<string, OperatorMapEntry> = (operatorMapJson as {
  operators: Record<string, OperatorMapEntry>;
}).operators;

const shortIdIndex: Record<string, OperatorMapEntry> = (() => {
  const idx: Record<string, OperatorMapEntry> = {};
  for (const [full, entry] of Object.entries(operatorMap)) {
    const short = full.replace(/^0x/i, "").slice(0, 16).toLowerCase();
    if (short.length === 16) idx[short] = entry;
  }
  return idx;
})();

export function lookupOperatorByFullId(blsPubkeyHash: string): OperatorMapEntry | null {
  return operatorMap[blsPubkeyHash.toLowerCase()] ?? null;
}

export function lookupOperatorByShortId(
  shortId: string | null | undefined
): OperatorMapEntry | null {
  if (!shortId) return null;
  const cleaned = shortId.toLowerCase().replace(/^0x/, "").slice(0, 16);
  if (cleaned.length < 16) return null;
  return shortIdIndex[cleaned] ?? null;
}

// =============================================================================
// Entity-level grouping for EigenDA operators.
//
// Heuristic: an "entity" is the protocol or org that controls stake delegation
// for one or more sub-operators. ether.fi LRT, for example, delegates its
// staker pool to ~9 sub-operators (Pier Two / DSRV / Cosmostation / etc) —
// at the on-chain registry these are 9 distinct BLS keys + ETH addresses, but
// at the protocol/governance level they are one decision-maker.
//
// IMPORTANT: this is naming-prefix heuristic. It captures public LRT operator
// pools whose sub-operators carry the LRT brand in their metadata name. It does
// NOT capture entities that delegate without re-branding the sub-operator
// (e.g. an LST that gives stake to a generic node operator). Treat it as a
// lower bound on concentration, not a complete picture.
// =============================================================================
export function entityOf(name: string | null | undefined): string {
  if (!name) return "unknown";
  const n = name.trim();
  // Liquid Restaking Tokens (LRT) — sub-operator names start with the LRT brand
  if (n.startsWith("ether.fi")) return "ether.fi (LRT)";
  if (n.startsWith("Renzo")) return "Renzo (LRT)";
  if (n.startsWith("Kelp by") || n.startsWith("Kelp ")) return "Kelp / Stader (LRT)";
  if (n.startsWith("Eigenpie")) return "Eigenpie (LRT)";
  if (n.startsWith("Puffer")) return "Puffer (LRT)";
  // Centralized exchanges with multiple registrations
  if (n.startsWith("Coinbase")) return "Coinbase";
  if (n.startsWith("Kraken")) return "Kraken";
  if (n.startsWith("Binance")) return "Binance";
  if (n.startsWith("OKX")) return "OKX";
  // Multi-instance pro operators
  if (n.startsWith("P2P.org")) return "P2P.org";
  if (n.startsWith("Allnodes")) return "Allnodes";
  if (n.startsWith("Figment")) return "Figment";
  return n; // fall back to the metadata name itself
}

export type EntityNakamoto = {
  /** Minimum number of entities whose cumulative stake reaches ≥33%. null if total < 33%. */
  nakamoto_33: number | null;
  /** Minimum number of entities whose cumulative stake reaches ≥67%. null if total < 67%. */
  nakamoto_67: number | null;
  /** Aggregated stake_pct per entity, sorted descending. */
  entities: { entity: string; ops: number; stake_pct: number }[];
};

/**
 * Group per-operator stake by entity and compute entity-level Nakamoto coefficient.
 *
 * Input is the rows for a single quorum. Each row carries the resolved
 * `name` from the static operator map; rows with null name fall back to
 * their BLS pubkey hash (so unmapped operators still count as distinct
 * entities and don't get silently merged).
 */
export function computeEntityNakamoto(
  rows: { name: string | null; operator_id: string; stake_pct: number }[]
): EntityNakamoto {
  const grouped = new Map<string, { ops: number; stake_pct: number }>();
  for (const r of rows) {
    const key = entityOf(r.name) === "unknown" ? r.operator_id : entityOf(r.name);
    const cur = grouped.get(key) ?? { ops: 0, stake_pct: 0 };
    cur.ops += 1;
    cur.stake_pct += r.stake_pct;
    grouped.set(key, cur);
  }
  const entities = Array.from(grouped.entries())
    .map(([entity, info]) => ({ entity, ops: info.ops, stake_pct: info.stake_pct }))
    .sort((a, b) => b.stake_pct - a.stake_pct);

  let nakamoto_33: number | null = null;
  let nakamoto_67: number | null = null;
  let cum = 0;
  for (let i = 0; i < entities.length; i += 1) {
    cum += entities[i].stake_pct;
    if (nakamoto_33 === null && cum >= 33) nakamoto_33 = i + 1;
    if (nakamoto_67 === null && cum >= 67) nakamoto_67 = i + 1;
  }
  return { nakamoto_33, nakamoto_67, entities };
}
