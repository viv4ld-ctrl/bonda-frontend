/**
 * GitBook (canonical BonDA docs) integration.
 *
 * The docs are a PUBLISHED GitBook site at `upside4th.gitbook.io/bonda`. Threat
 * pages live at `/bonda/<da>/<category>/<slug>` where `<category>` is the
 * 4-tier classification slug and `<slug>` is the page's URL segment (the
 * lowercased SID for numbered findings, or an explicit `gitbook_slug` for
 * findings GitBook publishes under a descriptive slug). GitBook is the source
 * of truth: every finding rendered in the app must exist on the site, so the
 * SID -> {da, category, slug} index below is derived straight from the threat
 * datasets and must stay in lockstep with the published site.
 */
import eigenda from "./data/eigenda-threats.json";
import ethereum from "./data/ethereum-threats.json";
import celestia from "./data/celestia-threats.json";
import avail from "./data/avail-threats.json";

export const GITBOOK_ORIGIN = "https://upside4th.gitbook.io";

const DA_ALLOWLIST = new Set(["eigenda", "ethereum", "celestia", "avail"]);

/** 4-tier classification -> GitBook category path segment. */
const CATEGORY_SLUG: Record<string, string> = {
  Vulnerability: "vulnerability",
  "Operational Risk": "operational-risk",
  "Governance Observation": "governance-observation",
  "Design Note": "design-note",
};

type RawThreat = { SID?: string; sid?: string; classification?: string; gitbook_slug?: string };
type ThreatLoc = { da: string; category: string; slug: string };

/** SID (lowercased) -> canonical GitBook location, built once at module load. */
const THREAT_INDEX: Record<string, ThreatLoc> = (() => {
  const idx: Record<string, ThreatLoc> = {};
  const groups: [string, RawThreat[]][] = [
    ["eigenda", eigenda as unknown as RawThreat[]],
    ["ethereum", ethereum as unknown as RawThreat[]],
    ["celestia", celestia as unknown as RawThreat[]],
    ["avail", avail as unknown as RawThreat[]],
  ];
  for (const [da, list] of groups) {
    for (const t of list) {
      const sid = String(t.SID ?? t.sid ?? "").toLowerCase();
      if (!sid) continue;
      const category = CATEGORY_SLUG[t.classification ?? ""] ?? "";
      const slug = String(t.gitbook_slug ?? sid).toLowerCase();
      idx[sid] = { da, category, slug };
    }
  }
  return idx;
})();

/**
 * Public URL of a single threat's GitBook page (for the "Docs ↗" link and the
 * /api/gitbook proxy). The category and URL slug are resolved from the threat
 * datasets; unknown SIDs fall back to the DA overview rather than a 404.
 */
export function gitbookThreatUrl(da: string, sid: string): string {
  const loc = THREAT_INDEX[sid.toLowerCase()];
  if (loc && loc.category) {
    return `${GITBOOK_ORIGIN}/bonda/${loc.da}/${loc.category}/${loc.slug}`;
  }
  return gitbookDaUrl(da);
}

/** Public URL of a DA layer's overview page (GitBook 307s to `/bonda/<da>/<da>`). */
export function gitbookDaUrl(da: string): string {
  return `${GITBOOK_ORIGIN}/bonda/${da}`;
}

/**
 * Public URL of the structural-baseline page, anchored at a specific
 * DA × axis heading (e.g. "Eigenda · Retrievability"). Heading anchors are
 * `#<da>-<axis-slug>`. The `cost` axis is titled "Scalability" on the page, so
 * its slug is `scalability`.
 */
const GITBOOK_AXIS_SLUG: Record<string, string> = { cost: "scalability" };
export function gitbookBaselineUrl(da: string, axis: string): string {
  const axisSlug = GITBOOK_AXIS_SLUG[axis] ?? axis;
  return `${GITBOOK_ORIGIN}/bonda/cross-da-comparison/baselines#${da}-${axisSlug}`;
}

export function isValidDa(da: string): boolean {
  return DA_ALLOWLIST.has(da);
}

/** SID path segment looks like `eda-01`, `eth-12`, `cel-03`, `avl-09`. */
export function isValidSid(sid: string): boolean {
  return /^[a-z]{3}-\d{2}$/i.test(sid);
}
