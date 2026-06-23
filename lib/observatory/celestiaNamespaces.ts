// Celestia namespace identity — namespace → rollup label, shared by the evidence
// model and the /series proxy so the mapping lives in exactly one place. Names
// come from the backend's dabeat_monitored_targets table; the hex namespace also
// decodes to the same ASCII tag (e.g. …65636c69707365 → "eclipse"), which is the
// fallback for any namespace not in the curated map. Unmatched namespaces stay as
// honest shortened hex.

export const CELESTIA_NAMESPACES: { ns: string; key: string; label: string; color: string }[] = [
  { ns: "0000000000000000000000000000000000000000000065636c69707365", key: "eclipse", label: "Eclipse", color: "var(--blue)" },
  { ns: "00000000000000000000000000000000000000006c696768746c696e6b", key: "lightlink", label: "LightLink", color: "var(--cyan)" },
  // Movement removed 2026-06-09: dormant (1.1 MB lifetime, 0 blobs/24h). Deactivated
  // in dabeat.monitored_namespaces too. Its ns now folds into "others" (≈0 impact).
  // 2026-06-09: expanded tracking so "others" breaks down into the largest real
  // rollups instead of an 85% lump. Namespaces from Celenium (api.celenium.io);
  // mirrored in dabeat.monitored_namespaces (active=true). Hibachi posts under
  // two namespaces → both map to the same `hibachi` key.
  { ns: "00000000000000000000000000000000000000ca1de12a8c022bd46803", key: "b3", label: "B3", color: "var(--amber)" },
  { ns: "0000000000000000000000000000000000000000686962616368692d73", key: "hibachi", label: "Hibachi", color: "var(--green)" },
  { ns: "0000000000000000000000000000000000000000000068696261636869", key: "hibachi", label: "Hibachi", color: "var(--green)" },
  { ns: "0000000000000000000000000000000000000072656c61792d64617461", key: "relay", label: "Relay Chain", color: "var(--red)" },
  { ns: "00000000000000000000000000000000000000866269ddf77dbc40ed9d", key: "manta", label: "Manta Pacific", color: "#e07a5f" },
  { ns: "00000000000000000000000000000000000000007b00000000000001e4", key: "camp", label: "Camp", color: "#db2777" },
  // XO market — top untracked current poster (~top-3 by recent blob rate); 2 namespaces.
  { ns: "0000000000000000000000000000000000000029c64dc5dca4a4677a77", key: "xo", label: "XO market", color: "#ea580c" },
  { ns: "0000000000000000000000000000000000000048ebd3411d6431afa0c5", key: "xo", label: "XO market", color: "#ea580c" },
];

/** Decode a Celestia namespace's trailing bytes as ASCII (Celestia rollups
 *  encode a short tag in the low bytes). Returns null if it is not clean
 *  printable ASCII, so callers can fall back to a shortened hex. */
function decodeNamespaceAscii(ns: string): string | null {
  const hex = ns.replace(/^0+/, "");
  if (hex.length === 0 || hex.length % 2 !== 0) return null;
  let out = "";
  for (let i = 0; i < hex.length; i += 2) {
    const code = parseInt(hex.slice(i, i + 2), 16);
    if (Number.isNaN(code) || code < 0x20 || code > 0x7e) return null;
    out += String.fromCharCode(code);
  }
  return out.length >= 2 ? out : null;
}

function shortNs(ns: string): string {
  return ns.length > 14 ? `${ns.slice(0, 6)}…${ns.slice(-6)}` : ns;
}

/** Resolve a backend `ns` sentinel or raw namespace into a stable series key. */
export function celestiaNsKey(ns: string): string {
  if (ns === "__others__") return "others";
  const hit = CELESTIA_NAMESPACES.find((n) => n.ns === ns.toLowerCase());
  return hit ? hit.key : "others";
}

/** Human label for a namespace in snapshot views. */
export function celestiaNamespaceLabel(ns: string | null): string {
  if (!ns) return "unknown";
  const lower = ns.toLowerCase();
  const hit = CELESTIA_NAMESPACES.find((n) => n.ns === lower);
  if (hit) return hit.label;
  const ascii = decodeNamespaceAscii(lower);
  return ascii ?? shortNs(ns);
}

/** Toggleable series for the per-namespace demand chart. */
export const CELESTIA_DEMAND_SERIES: { key: string; label: string; color: string }[] = (() => {
  // De-dup by key — a rollup with multiple namespaces (e.g. Hibachi) must show as
  // one toggle, not one per namespace.
  const seen = new Set<string>();
  const series: { key: string; label: string; color: string }[] = [];
  for (const n of CELESTIA_NAMESPACES) {
    if (seen.has(n.key)) continue;
    seen.add(n.key);
    series.push({ key: n.key, label: n.label, color: n.color });
  }
  series.push({ key: "others", label: "others", color: "var(--line-strong, #d1d5db)" });
  return series;
})();
