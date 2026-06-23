// Ethereum blob poster identity — rollup_name → label, shared by the evidence
// model and the /series proxy. ethereum_blob_txs carries a rollup_name on ~30%
// of txs; the rest are grouped as "unattributed" rather than guessed.

export const ETH_ROLLUPS: { match: string; key: string; label: string; color: string }[] = [
  { match: "base", key: "base", label: "Base", color: "var(--blue)" },
  { match: "arbitrum", key: "arbitrum", label: "Arbitrum", color: "var(--cyan)" },
  { match: "optimism", key: "optimism", label: "Optimism", color: "var(--red)" },
  { match: "scroll", key: "scroll", label: "Scroll", color: "var(--purple)" },
  { match: "linea", key: "linea", label: "Linea", color: "var(--amber)" },
  { match: "zksync", key: "zksync", label: "zkSync", color: "var(--green)" },
  { match: "taiko", key: "taiko", label: "Taiko", color: "var(--terracotta)" },
];

/** Resolve a raw rollup_name into a stable series key; unknown / null → unattributed. */
export function ethRollupKey(rollup: string): string {
  if (!rollup || rollup === "__unattributed__") return "unattributed";
  const lower = rollup.toLowerCase();
  const hit = ETH_ROLLUPS.find((r) => lower.includes(r.match));
  return hit ? hit.key : "unattributed";
}

/** Toggleable series for the per-rollup demand chart. */
export const ETH_ROLLUP_SERIES: { key: string; label: string; color: string }[] = [
  ...ETH_ROLLUPS.map((r) => ({ key: r.key, label: r.label, color: r.color })),
  { key: "unattributed", label: "unattributed", color: "var(--subtle)" },
];
