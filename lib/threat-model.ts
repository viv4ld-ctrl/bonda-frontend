// =============================================================================
// Shared threat-model core — DA-agnostic types + helpers used by the per-DA
// data modules (eigenda-threats, celestia-threats) and the threat tab UI.
// Handles both CVSS-scored and severity-string datasets,
// and multi-repo GitHub reference linking.
// =============================================================================

export type VerificationStatus = "verified" | "code_verified" | "partial";

export type Classification =
  | "Vulnerability"
  | "Operational Risk"
  | "Governance Observation"
  | "Design Note";

export type Threat = {
  SID: string;
  target: string[];
  description: string;
  details: string;
  "Likelihood Of Attack"?: string;
  severity?: string;
  condition?: string;
  prerequisites?: string;
  mitigations?: string;
  example?: string;
  references?: string;
  verified_by_poc?: string[];
  verification_status?: VerificationStatus | string;
  verification_note?: string;
  // 4-tier classification + CVSS (GitBook canonical)
  classification?: Classification;
  /** GitBook URL slug override when the page slug differs from the SID. */
  gitbook_slug?: string;
  cvss_score?: number | null;
  cvss_vector?: string | null;
  /** Likelihood band from GitBook: "Very High" | "High" | "Moderate" | "Low" | "Very Low" */
  likelihood?: string;
  affected_axes?: string[] | null;
  core_invariants?: string[];
  da_core_note?: string;
  scope?: "protocol" | "bridge" | "rollup" | string;
};

// i18n migration (PR #6 EN-cleanup):
// These maps used to embed Korean labels directly. Now they expose
// next-intl message keys + the color (which doesn't translate).
// Consumers (ThreatCard, EthereumReality, EigendaReality) resolve the
// label via t(meta.labelKey).
//
// Keeping a single source of truth here means a future locale rename
// touches only one map — every threat card across the app reads from
// these two records.

export const CORE_INVARIANT_LABEL_KEY: Record<string, string> = {
  consensus_liveness: "threatInvariant.consensus_liveness",
  consensus_safety: "threatInvariant.consensus_safety",
  signing_liveness: "threatInvariant.signing_liveness",
  data_recoverability: "threatInvariant.data_recoverability",
};

export const SCOPE_META: Record<string, { labelKey: string; color: string }> = {
  protocol: { labelKey: "threatScope.protocol", color: "#0f766e" },
  chain: { labelKey: "threatScope.chain", color: "#0369a1" },
  bridge: { labelKey: "threatScope.bridge", color: "#7c3aed" },
  rollup: { labelKey: "threatScope.rollup", color: "#c2410c" },
};

// "코드로 캡슐화" — mask any full contract address in display text to 0x + 6 + …
// Full originals live in `references`. Idempotent for already-shortened forms.
export function shortenAddress<T extends string | undefined>(s: T): T {
  if (s == null) return s;
  return s.replace(/0x[0-9a-fA-F]{7,}/g, (m) => `0x${m.slice(2, 8)}…`) as T;
}

// Address captioning — known contract / role keys keyed by first 6 hex (lowercase).
// `full` = canonical 40-char address (recovered from BONDA verified data) so the
// hover caption always shows the complete address regardless of per-threat refs.
export type KnownAddress = { name: string; full: string };
export const KNOWN_ADDRESSES: Record<string, KnownAddress> = {
  // EigenDA governance / contracts
  "002721": { name: "DA Ops governance Safe (3-of-4)", full: "0x002721B4790d97dC140a049936aA710152Ba92D5" },
  "178eee": { name: "Rewards Safe (3-of-4)", full: "0x178eeeA9E0928dA2153A1d7951FBe30CF8371b8A" },
  "870679": { name: "ServiceManager", full: "0x870679E138bCdf293b7Ff14dD44b70FC97e12fc0" },
  "0baac7": { name: "RegistryCoordinator", full: "0x0BAAc79acD45A023E19345c352d8a7a83C4e5656" },
  "130d8e": { name: "EjectionManager", full: "0x130d8EA0052B45554e4C99079B84df292149Bd5E" },
  "db4c89": { name: "ThresholdRegistry", full: "0xdb4c89956eEa6F606135E7d366322F2bDE609F15" },
  "d160e6": { name: "RelayRegistry", full: "0xD160e6C1543f562fc2B0A5bf090aED32640Ec55B" },
  "78cb05": { name: "DisperserRegistry", full: "0x78cb05379a3b66E5227f2C1496432D7FFE794Fad" },
  "b2e7ef": { name: "PaymentVault", full: "0xb2e7ef419a2A399472ae22ef5cFcCb8bE97A4B05" },
  "1be725": { name: "CertVerifierRouter", full: "0x1Be7258230250bc6a4548F8D59d576a87d216c12" },
  "61692e": { name: "CertVerifier (immutable)", full: "0x61692e93b6B045c444e942A91EcD1527F23A3FB7" },
  "0c431c": { name: "PauserRegistry", full: "0x0c431C66F4dE941d089625E5B423D00707977060" },
  "be1685": { name: "Pauser key", full: "0xBE1685C81aA44FF9FB319dD389addd9374383e90" },
  "369e6f": { name: "Unpauser key", full: "0x369e6F597e22EaB55fFb173C6d9cD234BD699111" },
  "864247": { name: "Ejector (EOA)", full: "0x8642473a123FE33b0aaE90bD8604eA1029417236" },
  "e05501": { name: "churnApprover (EOA)", full: "0xe0550117Cb066D3b330eBd764B0d75D3BA378734" },
  "f3d7c0": { name: "Disperser key 0", full: "0xF3d7C0D52fF8f4CF74A3CD9C53778516f4235bE9" },
  "a3e302": { name: "Gov Safe signer", full: "0xA3e302a6Ea0cf79B8580d94e92Eb5514292daacE" },
  "1b6cc4": { name: "Gov Safe signer", full: "0x1b6cC4C0670bBA2B992b82Cb8E76B286D63264c6" },
  "403f4d": { name: "Gov Safe signer", full: "0x403F4d4958409480502CdC78a54cE1B67263C17a" },
  "891bbc": { name: "Gov Safe signer", full: "0x891bbCfEF0C7504218b3156Cd0795cA5C8c7d489" },
  // Celestia bridge (SP1Blobstream)
  "8bf34d": { name: "SP1Blobstream guardian multisig (4-of-6 Safe)", full: "0x8bF34D8df1eF0A8A7f27fC587202848E528018E6" },
  "7cf387": { name: "SP1Blobstream proxy (Ethereum)", full: "0x7Cf3876F681Dbb6EdA8f6FfC45D66B996Df08fAe" },
  "46ebfc": { name: "SP1Blobstream implementation", full: "0x46ebFC399d3913BB9b99E73675722417F9c5d416" },
  "a83ca7": { name: "SP1Blobstream (Base / Arbitrum)", full: "0xA83ca7775Bc2889825BcDeDfFa5b758cf69e8794" },
  "f0c642": { name: "SP1Blobstream (Sepolia)", full: "0xF0c6429ebAB2e7DC6e05DaFB61128bE21f13cb1e" },
};

// Build short(6-hex, lowercase) → full-address map from a threat's references.
export function refsAddressMap(refs?: string): Record<string, string> {
  const m: Record<string, string> = {};
  if (!refs) return m;
  for (const x of refs.matchAll(/0x[0-9a-fA-F]{7,}/g)) {
    const k = x[0].slice(2, 8).toLowerCase();
    if (!(k in m)) m[k] = x[0];
  }
  return m;
}

// ---------------------------------------------------------------------------
// STRIDE (+ protocol-gap / governance) categories — legacy, kept for DFD data
// ---------------------------------------------------------------------------
export type ThreatCategory = { key: string; label: string; color: string };

const CATEGORY_BY_KEY: Record<string, ThreatCategory> = {
  S: { key: "S", label: "Spoofing", color: "#6366f1" },
  T: { key: "T", label: "Tampering", color: "#0891b2" },
  R: { key: "R", label: "Repudiation", color: "#0d9488" },
  I: { key: "I", label: "Information Disclosure", color: "#7c3aed" },
  D: { key: "D", label: "Denial of Service", color: "#b42318" },
  E: { key: "E", label: "Elevation of Privilege", color: "#be185d" },
  P: { key: "P", label: "Protocol Gap", color: "#0f766e" },
  G: { key: "G", label: "Governance / Concentration", color: "#475569" },
};

export const CATEGORY_ORDER = ["S", "T", "R", "I", "D", "E", "P", "G"] as const;

// ---------------------------------------------------------------------------
// 4-tier classification (GitBook canonical)
// ---------------------------------------------------------------------------
export const CLASSIFICATION_META: Record<string, ThreatCategory> = {
  Vulnerability: { key: "vuln", label: "Vulnerability", color: "#b42318" },
  "Operational Risk": { key: "oprisk", label: "Operational Risk", color: "#b45309" },
  "Governance Observation": { key: "govobs", label: "Governance", color: "#475569" },
  "Design Note": { key: "design", label: "Design Note", color: "#0f766e" },
};

export const CLASSIFICATION_BY_KEY: Record<string, ThreatCategory> = {
  vuln: CLASSIFICATION_META.Vulnerability,
  oprisk: CLASSIFICATION_META["Operational Risk"],
  govobs: CLASSIFICATION_META["Governance Observation"],
  design: CLASSIFICATION_META["Design Note"],
};

export const CLASSIFICATION_ORDER = ["vuln", "oprisk", "govobs", "design"] as const;

// Returns classification-based category when the threat has a classification
// field; falls back to legacy SID-based STRIDE parsing.
export function threatCategory(input: Threat | string): ThreatCategory {
  if (typeof input !== "string") {
    const cls = input.classification;
    if (cls && CLASSIFICATION_META[cls]) return CLASSIFICATION_META[cls];
  }
  const sid = typeof input === "string" ? input : input.SID;
  if (sid.startsWith("G-")) return CATEGORY_BY_KEY.G;
  const m = /^[A-Z]+-([A-Z])/.exec(sid);
  const key = m?.[1];
  return (key && CATEGORY_BY_KEY[key]) || CATEGORY_BY_KEY.G;
}

// ---------------------------------------------------------------------------
// Severity — works from a CVSS number or a free-text severity label
// ---------------------------------------------------------------------------
export type Severity = {
  key: "critical" | "high" | "medium" | "low" | "unrated";
  label: string;
  color: string;
};

export const SEVERITY: Record<Severity["key"], Severity> = {
  critical: { key: "critical", label: "Critical", color: "#b42318" },
  high: { key: "high", label: "High", color: "#c2410c" },
  medium: { key: "medium", label: "Medium", color: "#b45309" },
  low: { key: "low", label: "Low", color: "#15803d" },
  unrated: { key: "unrated", label: "Unrated", color: "#64748b" },
};

export const SEVERITY_RANK: Record<Severity["key"], number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
  unrated: 0,
};

export function cvssToSeverity(score: number | null | undefined): Severity {
  if (typeof score !== "number" || !Number.isFinite(score)) return SEVERITY.unrated;
  if (score >= 9) return SEVERITY.critical;
  if (score >= 7) return SEVERITY.high;
  if (score >= 4) return SEVERITY.medium;
  return SEVERITY.low;
}

export function severityFromLabel(label: string | undefined): Severity {
  const s = (label ?? "").toLowerCase();
  if (s.includes("critical")) return SEVERITY.critical;
  if (s.includes("high")) return SEVERITY.high;
  if (s.startsWith("low")) return SEVERITY.low; // "Low" / "Low-Medium"
  if (s.includes("medium")) return SEVERITY.medium;
  return SEVERITY.unrated;
}

// Prefer CVSS when present, then severity label.
export function resolveSeverity(t: Threat): Severity {
  if (typeof t.cvss_score === "number") return cvssToSeverity(t.cvss_score);
  return severityFromLabel(t.severity);
}

export function isResolved(t: Threat): boolean {
  return /resolved/i.test(t.description) || /resolved/i.test(t.verification_status ?? "");
}

// ---------------------------------------------------------------------------
// Live signal (joined from current dashboard data per DA)
// ---------------------------------------------------------------------------
export type LiveState = "good" | "warn" | "bad" | "unknown";
export type LiveSignal = { label: string; value: string; state: LiveState; note?: string };

// ---------------------------------------------------------------------------
// References → GitHub links. Supports multi-repo (Celestia) and single-repo
// (EigenDA, via defaultRepo). Splits only on top-level commas so that notes
// containing commas inside parentheses stay intact.
// ---------------------------------------------------------------------------
export type RepoRef = { repo: string; ref: string };

export type ReferenceContext = {
  defaultRepo?: string; // used when a code path has no recognized repo prefix
  defaultRef?: string;
  repoMap?: Record<string, RepoRef>; // first path segment / pr short name → repo+ref
  cipRepo?: RepoRef; // for cip: tokens
  docUrlHosts?: string[]; // doc: tokens whose body starts with one of these → external URL
};

export type Reference = {
  kind: "code" | "pr" | "cip" | "doc" | "research" | "onchain" | "other";
  label: string;
  note?: string;
  url?: string;
};

function splitTopLevel(refs: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of refs) {
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function cleanNote(s: string): string | undefined {
  const n = s
    .replace(/^[\s—–\-()→]+/, "")
    .replace(/[()]+$/, "")
    .trim();
  return n || undefined;
}

const CODE_RE = /^([\w./@-]+\.[A-Za-z0-9]+)(?::(\d+)(?:-(\d+))?)?\s*([\s\S]*)$/;

function parseCodeRef(body: string, ctx: ReferenceContext): Reference {
  let path: string;
  let start: number | undefined;
  let end: number | undefined;
  let note: string | undefined;
  const m = CODE_RE.exec(body);
  if (m) {
    path = m[1];
    start = m[2] ? Number(m[2]) : undefined;
    end = m[3] ? Number(m[3]) : undefined;
    note = cleanNote(m[4]);
  } else {
    const sp = body.indexOf(" ");
    path = sp === -1 ? body : body.slice(0, sp);
    note = sp === -1 ? undefined : cleanNote(body.slice(sp + 1));
  }
  const firstSeg = path.split("/")[0];
  const mapped = ctx.repoMap?.[firstSeg];
  let repo: string | undefined;
  let ref: string | undefined;
  let relPath: string;
  if (mapped) {
    repo = mapped.repo;
    ref = mapped.ref;
    relPath = path.slice(firstSeg.length + 1); // "" when path is just the repo
  } else if (ctx.defaultRepo) {
    repo = ctx.defaultRepo;
    ref = ctx.defaultRef;
    relPath = path;
  } else {
    relPath = path;
  }
  const lineAnchor = start ? `#L${start}${end ? `-L${end}` : ""}` : "";
  const label = `${path}${start ? `:${start}${end ? `-${end}` : ""}` : ""}`;
  let url: string | undefined;
  if (repo && ref) {
    url = relPath
      ? `https://github.com/${repo}/blob/${ref}/${relPath}${lineAnchor}`
      : `https://github.com/${repo}/tree/${ref}`;
  }
  return { kind: "code", label, note, url };
}

function firstUrl(body: string): string | undefined {
  const m = /(https?:\/\/[^\s)]+|[\w.-]+\.[a-z]{2,}\/[^\s)]+)/i.exec(body);
  if (!m) return undefined;
  return m[1].startsWith("http") ? m[1] : `https://${m[1]}`;
}

export function parseReferences(refs: string | undefined, ctx: ReferenceContext = {}): Reference[] {
  if (!refs) return [];
  return splitTopLevel(refs).map((tok): Reference => {
    const ci = tok.indexOf(":");
    const kind = ci === -1 ? "" : tok.slice(0, ci);
    const body = ci === -1 ? tok : tok.slice(ci + 1).trim();

    if (kind === "code") return parseCodeRef(body, ctx);

    if (kind === "pr") {
      const m = /^([\w-]+)#(\d+)\s*([\s\S]*)$/.exec(body);
      if (m) {
        const repo = ctx.repoMap?.[m[1]]?.repo;
        return {
          kind: "pr",
          label: `${m[1]}#${m[2]}`,
          note: cleanNote(m[3]),
          url: repo ? `https://github.com/${repo}/pull/${m[2]}` : undefined,
        };
      }
      return { kind: "pr", label: body };
    }

    if (kind === "cip") {
      const m = /CIP-?(\d+)/i.exec(body);
      const url =
        m && ctx.cipRepo
          ? `https://github.com/${ctx.cipRepo.repo}/blob/${ctx.cipRepo.ref}/cips/cip-${m[1].padStart(3, "0")}.md`
          : undefined;
      return { kind: "cip", label: m ? `CIP-${m[1].padStart(3, "0")}` : body, note: cleanNote(body.replace(/CIP-?\d+/i, "")), url };
    }

    if (kind === "doc") {
      const host = (ctx.docUrlHosts ?? []).find((h) => body.startsWith(h) || body.startsWith(`http`));
      if (host || /^https?:\/\//.test(body) || (ctx.docUrlHosts ?? []).some((h) => body.includes(h))) {
        const url = firstUrl(body);
        return { kind: "doc", label: body.split(" ")[0], note: cleanNote(body.slice(body.split(" ")[0].length)), url };
      }
      // doc: pointing at a repo path → reuse code linking
      const asCode = parseCodeRef(body, ctx);
      return { ...asCode, kind: "doc" };
    }

    if (kind === "research") {
      return { kind: "research", label: body.split("(")[0].trim() || "research", note: undefined, url: firstUrl(body) };
    }

    if (kind === "onchain" || kind === "source") {
      return { kind: "onchain", label: body };
    }

    return { kind: "other", label: tok };
  });
}
