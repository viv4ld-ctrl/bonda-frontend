// EigenDA poster identity — address → L2 label, shared by the evidence model and
// the /series proxy so the mapping lives in exactly one place. Names come from
// the EigenDA blob explorer (blobs-v2.eigenda.xyz/accounts); unrecognized posters
// stay as honest shortened addresses. Two posters can't collide because matches
// are exact on the full lowercased address.

/** EigenDA's own self stress-test disperser — load-test traffic, not organic
 *  L2 demand. Toggle it off to see real adoption. */
export const EIGENDA_STRESS_TEST = "0x41fa832fad553c3b92976344d44b3548517679ac";

export const EIGENDA_ACCOUNTS: { addr: string; key: string; label: string; color: string }[] = [
  { addr: "0x78d5974216f751eb328018f003067f77e8be2fc4", key: "rise", label: "RISE", color: "var(--blue)" },
  { addr: "0xea0337efc12e98ab118948da570c07691e8e4b37", key: "fuel", label: "Fuel", color: "var(--cyan)" },
  { addr: "0x42b5ea5238752cc6f70d93fa4249feae480a0b39", key: "megaeth", label: "MegaETH", color: "var(--purple)" },
  { addr: "0xecf08b0a4f196e06e9aece95d5dd724bc121f09c", key: "celo", label: "Celo", color: "var(--green)" },
  { addr: "0x30a4af0e89571b6a87cb055d73727c392d1aede5", key: "ronin", label: "Ronin", color: "var(--amber)" },
  { addr: "0x420ad2641f22bf6f180c52d0b0566e7ec701c45a", key: "soon", label: "SOON", color: "var(--terracotta)" },
  { addr: "0x2dc71dbd1cf713e70f939346317bf93a2e62cfee", key: "aevo", label: "Aevo", color: "var(--red)" },
];

/** Resolve a backend `acct` sentinel or raw address into a stable series key. */
export function eigendaAcctKey(acct: string): string {
  if (acct === "__stress__") return "stress";
  if (acct === "__self__") return "self";
  if (acct === "__others__") return "others";
  const hit = EIGENDA_ACCOUNTS.find((a) => a.addr === acct.toLowerCase());
  return hit ? hit.key : "others";
}

/** Human label for an address in snapshot views. */
export function eigendaAccountLabel(addr: string | null): string {
  if (!addr) return "unknown";
  const lower = addr.toLowerCase();
  if (lower === EIGENDA_STRESS_TEST) return "stress test";
  const hit = EIGENDA_ACCOUNTS.find((a) => a.addr === lower);
  return hit ? hit.label : addr.length > 12 ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : addr;
}

/** Toggleable series for the per-poster throughput chart. */
export const EIGENDA_DEMAND_SERIES: { key: string; label: string; color: string }[] = [
  { key: "stress", label: "stress test", color: "var(--subtle)" },
  ...EIGENDA_ACCOUNTS.map((a) => ({ key: a.key, label: a.label, color: a.color })),
  { key: "self", label: "BonDA probe", color: "var(--ink)" },
  { key: "others", label: "others", color: "var(--line-strong, #d1d5db)" },
];
