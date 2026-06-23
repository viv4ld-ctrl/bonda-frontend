# BONDA DA Observatory Frontend

Next.js 14 App Router dashboard for the BONDA DA Observatory backend.
Hybrid layout — per-DA **Explorer** (raw source-native facts) +
cross-cutting **Observatory** (evidence-derived claims).

## Routes

```text
/                                  Overview — observatory summary cards
/explorer                          DA-level entry: 4 cards, fact counts
/explorer/[da]                     Fact list for one DA (catalog-driven)
/explorer/[da]/[fact]              Generic paged table viewer
/explorer/eigenda/quorums          [specialized] HHI sparklines + top operators
/explorer/eigenda/attestations     [specialized] BFT 4-band stack bars
/explorer/eigenda/relay-retrievals [specialized] per-relay success / KZG
/explorer/celestia/self-submissions[specialized] namespace breakdown + fee
/explorer/avail/self-submissions   [specialized] app_id breakdown + fee
/availability                      observatory: survival curves + recent posted
/integrity                         observatory: coverage + recent checks
/risk                              observatory: signal timeline (24h default)
/spec-vs-impl                      static spec content
/threat-model                      static threat model content
/claims                            spec ↔ measured evidence summary
/incidents                         all incidents table
```

Retired but kept as redirects/stubs (no link from nav):

```text
/sources, /compare, /liveness-safety/*, /liveness, /evidence
```

## Architecture

```text
┌───── Observatory (claims) ───────────────┐  ┌── Explorer (raw facts) ──┐
│ Overview      → /api/metrics/summary │  │ /explorer                │
│ Availability  → /api/metrics/avail.. │  │ /explorer/[da]           │
│ Integrity     → /api/metrics/integ.. │  │ /explorer/[da]/[fact]    │
│ Risk          → /api/metrics/risk    │  │ + specialized pages      │
└──────────────────────────────────────────┘  └──────────────────────────┘
                  │                                      │
                  └──────────── lib/api.ts ──────────────┘
                                  │
                            Backend (FastAPI)
                                  │
                          Central TimescaleDB
                          ├ source-native facts
                          ├ evidence VIEWs
                          └ aggregate MVs
```

## Design system

- Sans-only typography (Inter). No serif display per BONDA brand guideline.
- Per-DA brand accent driven by `data-source="..."` (Ethereum `#6366f1`,
  EigenDA `#0ea5e9`, Celestia `#7c3aed`, Avail `#06b6d4`).
- KPI state colors via `data-state="good|warn|bad|unknown"`:
  - good `--green` / warn `--amber` / bad `--red` / unknown subtle grey
- Inline-SVG charts only (no Recharts dep). HHI sparkline, BFT stack bar,
  survival curve, top-N stake bar all hand-rolled in component files.

## Auto-refresh

`<AutoRefresh intervalMs={30000} />` mounted on `/`, `/availability`,
`/integrity`, `/risk`, and all specialized explorer pages. Triggers
`router.refresh()` on the client which re-runs the server component fetches
without a full page reload.

Backend MV refresh runs every collector cycle (default 60s), so dashboard
freshness is bounded by `max(collector_interval, AutoRefresh interval)`.

## Local run

```bash
cp .env.local.example .env.local   # NEXT_PUBLIC_BACKEND_URL=http://localhost:8000
npm install
npm run dev                         # http://localhost:3000
```

```bash
npm run typecheck
npm run build                       # production smoke
```

Requires the backend running on `:8000` and the central DB populated by at
least one collector cycle. Without backend, every page renders the
`ErrorState` fallback.

## Adding a new fact

1. Backend: add the column list to `app/api/explorer.py:CATALOG` under the
   appropriate DA.
2. (Optional) Add a specialized route at
   `app/explorer/[da]/[fact-id]/page.tsx`. Next.js routes static segments
   ahead of dynamic ones, so the specialized page wins automatically.
3. Generic table viewer works unchanged from CATALOG metadata.

## Adding a new DA

1. Backend: add fact tables in `sql/schema.sql`, add to `CATALOG` in
   `app/api/explorer.py`, add adapter under `app/adapters/`.
2. Frontend: extend `SOURCES` + `SOURCE_LABEL` in `lib/format.ts`
   (single source of truth — `isKnownDA()` derives from `SOURCES`). Then add
   brand accent in `app/globals.css` and SVG to `components/DALogo.tsx`.

## Deleted in v2 rebuild

- `lib/decision.ts` — the `buildSourceDecisions` editorial verdict layer.
  Pages now drive directly from observatory summary + source-native fact
  values.
- `components/Charts.tsx`, `SafetyCharts.tsx`, `L2UsageSection.tsx`,
  `HealthSnapshot.tsx`, `DACard.tsx` — Recharts-dependent components, all
  bound to retired API endpoints. Replaced with inline-SVG widgets in the
  pages that need them.
- All client functions targeting `/api/overview`, `/api/metrics/*`,
  `/api/liveness/*`, `/api/eigenda/dashboard`.
