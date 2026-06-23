# Threat → GitBook Docs Mapping Plan

## Goal
Each threat scenario card gets a "Docs" link opening the matching GitBook page.

**GitBook base**: `https://upside-1.gitbook.io/upside-docs/`

## URL Pattern
```
https://upside-1.gitbook.io/upside-docs/{section}/{sid-lowercase}.md
```

| SID prefix | Section slug |
|-----------|-------------|
| `EDA-*` | `eigenda` |
| `ETH-*` | `ethereum-peerdas` |
| `CEL-*` | `celestia` |
| `AVL-*` | `avail` |
| `G-*` | *(no docs page — cross-DA generic)* |

---

## Comparison: Frontend SIDs vs GitBook Pages

### EigenDA (17 frontend / 13 docs)

| SID | Frontend | Docs | URL |
|-----|----------|------|-----|
| EDA-D02 | Y | Y | `/eigenda/eda-d02` |
| EDA-S03 | Y | Y | `/eigenda/eda-s03` |
| EDA-D03 | Y | Y | `/eigenda/eda-d03` |
| EDA-E01 | Y | Y | `/eigenda/eda-e01` |
| EDA-D04 | Y | **N** | — |
| EDA-I02 | Y | **N** | — |
| EDA-D06 | Y | Y | `/eigenda/eda-d06` |
| EDA-D07 | Y | Y | `/eigenda/eda-d07` |
| EDA-E02 | Y | Y | `/eigenda/eda-e02` |
| EDA-T09 | Y | Y | `/eigenda/eda-t09` |
| EDA-T10 | Y | **N** | — |
| EDA-D10 | Y | **N** | — |
| EDA-D12 | Y | Y | `/eigenda/eda-d12` |
| EDA-E03 | Y | Y | `/eigenda/eda-e03` |
| G-CON-03 | Y | **N** | — (generic SID) |
| EDA-P01 | Y | Y | `/eigenda/eda-p01` |
| EDA-P02 | Y | Y | `/eigenda/eda-p02` |
| EDA-G01 | **N** | Y | `/eigenda/eda-g01` |

**Match: 12/17** — 5 frontend-only (no docs page), 1 docs-only (not in frontend)

### Ethereum PeerDAS (11 frontend / 4 docs)

| SID | Frontend | Docs | URL |
|-----|----------|------|-----|
| ETH-S01 | Y | **N** | — |
| ETH-S02 | Y | **N** | — |
| ETH-T01 | Y | **N** | — |
| ETH-T02 | Y | **N** | — |
| ETH-T03 | Y | **N** | — |
| ETH-T04 | Y | **N** | — |
| ETH-T05 | Y | **N** | — |
| ETH-R01 | Y | Y | `/ethereum-peerdas/eth-r01` |
| ETH-D01 | Y | **N** | — |
| ETH-D02 | Y | **N** | — |
| ETH-E01 | Y | **N** | — |
| ETH-R02 | **N** | Y | `/ethereum-peerdas/eth-r02` |
| ETH-R03 | **N** | Y | `/ethereum-peerdas/eth-r03` |
| ETH-R04 | **N** | Y | `/ethereum-peerdas/eth-r04` |

**Match: 1/11** — 10 frontend-only, 3 docs-only

### Celestia (19 frontend / 12 docs)

| SID | Frontend | Docs | URL |
|-----|----------|------|-----|
| CEL-D01 | Y | **N** | — |
| CEL-D02 | Y | Y | `/celestia/cel-d02` |
| CEL-D03 | Y | Y | `/celestia/cel-d03` |
| CEL-D04 | Y | **N** | — |
| CEL-D05 | Y | Y | `/celestia/cel-d05` |
| CEL-D06 | Y | Y | `/celestia/cel-d06` |
| CEL-D10 | Y | **N** | — |
| CEL-D11 | Y | **N** | — |
| CEL-D12 | Y | **N** | — |
| CEL-D13 | Y | Y | `/celestia/cel-d13` |
| CEL-D14 | Y | **N** | — |
| CEL-D15 | Y | Y | `/celestia/cel-d15` |
| CEL-D17 | Y | Y | `/celestia/cel-d17` |
| CEL-T01 | Y | **N** | — |
| CEL-E01 | Y | Y | `/celestia/cel-e01` |
| CEL-S01 | Y | Y | `/celestia/cel-s01` |
| CEL-P01 | Y | Y | `/celestia/cel-p01` |
| G-CON-01 | Y | **N** | — (generic SID) |
| G-OPS-01 | Y | **N** | — (generic SID) |
| CEL-G01 | **N** | Y | `/celestia/cel-g01` |
| CEL-G02 | **N** | Y | `/celestia/cel-g02` |

**Match: 10/19** — 9 frontend-only, 2 docs-only

### Avail (14 frontend / 9 docs)

| SID | Frontend | Docs | URL |
|-----|----------|------|-----|
| AVL-D01 | Y | Y | `/avail/avl-d01` |
| AVL-D02 | Y | Y | `/avail/avl-d02` |
| AVL-E01 | Y | Y | `/avail/avl-e01` |
| AVL-E02 | Y | Y | `/avail/avl-e02` |
| AVL-E03 | Y | Y | `/avail/avl-e03` |
| AVL-E04 | Y | **N** | — |
| AVL-T01 | Y | Y | `/avail/avl-t01` |
| AVL-T02 | Y | **N** | — |
| AVL-T03 | Y | Y | `/avail/avl-t03` |
| AVL-T04 | Y | **N** | — |
| AVL-T05 | Y | **N** | — |
| AVL-I01 | Y | **N** | — |
| AVL-R01 | Y | **N** | — |
| AVL-S01 | Y | **N** | — |
| AVL-P01 | **N** | Y | `/avail/avl-p01` |
| AVL-P02 | **N** | Y | `/avail/avl-p02` |

**Match: 7/14** — 7 frontend-only, 2 docs-only

---

## Summary

| DA | Frontend | Docs | Matched | Frontend-only | Docs-only |
|----|----------|------|---------|--------------|-----------|
| EigenDA | 17 | 13 | 12 | 5 | 1 |
| Ethereum | 11 | 4 | 1 | 10 | 3 |
| Celestia | 19 | 12 | 10 | 9 | 2 |
| Avail | 14 | 9 | 7 | 7 | 2 |
| **Total** | **61** | **38** | **30** | **31** | **8** |

---

## Implementation Plan

### 1. Add `docsUrl` helper (`lib/threat-docs.ts`)

```ts
const DOCS_BASE = "https://upside-1.gitbook.io/upside-docs";
const SECTION: Record<string, string> = {
  EDA: "eigenda",
  ETH: "ethereum-peerdas",
  CEL: "celestia",
  AVL: "avail",
};

// SIDs that exist in frontend but have NO docs page
const NO_DOCS = new Set([
  "EDA-D04", "EDA-I02", "EDA-T10", "EDA-D10", "G-CON-03",
  "ETH-S01", "ETH-S02", "ETH-T01", "ETH-T02", "ETH-T03",
  "ETH-T04", "ETH-T05", "ETH-D01", "ETH-D02", "ETH-E01",
  "CEL-D01", "CEL-D04", "CEL-T01", "CEL-D10", "CEL-D11",
  "CEL-D12", "CEL-D14", "G-CON-01", "G-OPS-01",
  "AVL-E04", "AVL-T05", "AVL-T04", "AVL-I01", "AVL-R01",
  "AVL-T02", "AVL-S01",
]);

export function threatDocsUrl(sid: string): string | null {
  if (NO_DOCS.has(sid)) return null;
  const prefix = sid.split("-")[0];
  const section = SECTION[prefix];
  if (!section) return null;
  return `${DOCS_BASE}/${section}/${sid.toLowerCase()}`;
}
```

### 2. Modify `ThreatCard.tsx`
- Import `threatDocsUrl`
- If `threatDocsUrl(threat.SID)` returns URL → render small "Docs" icon-link next to SID badge
- Opens in new tab (`target="_blank"`)
- No link rendered for SIDs without docs pages (31 out of 61)

### 3. Files to change

| # | File | Change |
|---|------|--------|
| 1 | `lib/threat-docs.ts` | **NEW** — `threatDocsUrl()` + NO_DOCS set |
| 2 | `components/threat/ThreatCard.tsx` | Add docs link next to SID |
| 3 | `messages/en.json` | Add `"threat.docsLink": "View docs"` |
| 4 | `messages/ko.json` | Add `"threat.docsLink": "문서 보기"` |

### 4. Docs-only SIDs (not in frontend)

8 SIDs exist in GitBook but not in frontend. These may represent:
- Newer findings added to docs after frontend freeze
- Findings that were deprioritized from the dashboard

| SID | DA |
|-----|------|
| EDA-G01 | EigenDA |
| ETH-R02 | Ethereum |
| ETH-R03 | Ethereum |
| ETH-R04 | Ethereum |
| CEL-G01 | Celestia |
| CEL-G02 | Celestia |
| AVL-P01 | Avail |
| AVL-P02 | Avail |

**Decision needed**: Add these to frontend threat JSON, or ignore?

### 5. Generic SIDs (`G-*`)

3 threats use cross-DA generic SIDs: `G-CON-03` (EigenDA), `G-CON-01` (Celestia), `G-OPS-01` (Celestia). These have no docs pages and won't get links.
