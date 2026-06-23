// =============================================================================
// BONDA DA Observatory — frontend API client
// =============================================================================
// Only endpoints that exist after the schema-v2 / source-native rebuild remain
// here. Anything that targeted /api/overview, /api/metrics/*, /api/liveness/*
// or /api/eigenda/dashboard was retired.
// =============================================================================

import { lookupOperatorByFullId } from "@/lib/operator-names";

export type SourceName = "ethereum" | "eigenda" | "celestia" | "avail";

export type SourceStatus = {
  source: SourceName;
  network: string;
  status: string;
  last_seen: string | null;
  last_success_at?: string | null;
  last_error_at?: string | null;
  last_error?: string | null;
  latency_ms?: number | null;
  freshness_lag_seconds: number | null;
  metadata: Record<string, unknown>;
  updated_at: string;
};

export type Incident = {
  source: SourceName;
  network: string;
  incident_key?: string;
  incident_type: string;
  severity: string;
  status: string;
  started_at: string;
  ended_at?: string | null;
  title: string;
  description?: string | null;
  evidence: Record<string, unknown>;
  updated_at?: string;
};

const backendUrl = (process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:8000").replace(/\/$/, "");

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(`${backendUrl}${path}`, {
    headers: { accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`${path} returned ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export function getBackendUrl(): string {
  return backendUrl;
}

// ---------------------------------------------------------------------------
// Survivors of the rewrite (incidents, events, sources, spec content)
// ---------------------------------------------------------------------------

export async function getSourceStatus(): Promise<{ sources: SourceStatus[] }> {
  return fetchJson<{ sources: SourceStatus[] }>("/api/sources/status");
}

// ---------------------------------------------------------------------------
// Explorer (Phase 3) — per-DA source-native facts
// ---------------------------------------------------------------------------

export type FactDescriptor = {
  id: string;
  label: string;
  time_col: string;
  columns: string[];
  table: string;
};
export type DaCatalogEntry = { da: string; facts: FactDescriptor[] };
export type CatalogResponse = { das: DaCatalogEntry[] };

export async function getExplorerCatalog(): Promise<CatalogResponse> {
  return fetchJson<CatalogResponse>("/api/explorer/catalog");
}

export async function getDaCatalog(da: string): Promise<DaCatalogEntry> {
  return fetchJson<DaCatalogEntry>(`/api/explorer/${da}/catalog`);
}

export type FactPage = {
  da: string;
  fact: string;
  table: string;
  time_col: string;
  columns: string[];
  label: string;
  limit: number;
  offset: number;
  since: string | null;
  until: string | null;
  total: number;
  rows: Record<string, unknown>[];
};

export async function getFact(
  da: string,
  fact: string,
  opts: { limit?: number; offset?: number; since?: string; until?: string } = {}
): Promise<FactPage> {
  const params = new URLSearchParams();
  if (opts.limit !== undefined) params.set("limit", String(opts.limit));
  if (opts.offset !== undefined) params.set("offset", String(opts.offset));
  if (opts.since) params.set("since", opts.since);
  if (opts.until) params.set("until", opts.until);
  const q = params.toString();
  const url = `/api/explorer/${da}/${fact}${q ? "?" + q : ""}`;
  return fetchJson<FactPage>(url);
}

// ---------------------------------------------------------------------------
// Observatory (Phase 4) — claim-level views built from evidence views + MVs
// ---------------------------------------------------------------------------

export type ObservatorySourceSummary = {
  source: SourceName;
  network: string;
  heartbeat_status: string | null;
  heartbeat_last_seen: string | null;
  freshness_lag_seconds: number | null;
  posted_24h: number;
  /** Organic data volume in BYTES over 24h (throughput). Blob COUNT is not
   *  comparable cross-DA (organic blob size spans ~476×); bytes/s is.
   *  Optional: present only after the honest-metrics backend deploy. */
  posted_bytes_24h?: number | null;
  self_posted_24h: number;
  last_posted_at: string | null;
  retrieval_attempts_24h: number;
  retrieval_successes_24h: number;
  retrieval_success_rate_24h: number | null;
  /** Honest split of the 24h retrieval rate (within each DA's retention
   *  horizon). probe_failures = clear OUR-side transport errors (timeout/HTTP
   *  5xx/RST/429…) excluded from the DA score; da_failures = genuine/ambiguous
   *  unavailability kept against the DA. da_success_rate = successes /
   *  (successes + da_failures). Optional until the backend deploy; fall back
   *  to retrieval_success_rate_24h via daAvailability(). */
  retrieval_probe_failures_24h?: number | null;
  retrieval_da_failures_24h?: number | null;
  retrieval_da_success_rate_24h?: number | null;
  last_retrieval_at: string | null;
  integrity_checks_24h: number;
  integrity_passes_24h: number;
  active_incidents: number;
  active_critical_incidents: number;
  refreshed_at: string;
  // EigenDA reality-score inputs (Option C — null for other sources).
  // Let computeReality score EigenDA from the summary, symmetric with Ethereum.
  eigenda_avg_signing_pct?: number | null;
  eigenda_relay_success_rate?: number | null;
  eigenda_blobs_24h?: number | null;
  eigenda_terminal_24h?: number | null;
  eigenda_worst_nakamoto_33?: number | null;
};

export async function getObservatorySummary(): Promise<{ sources: ObservatorySourceSummary[] }> {
  return fetchJson<{ sources: ObservatorySourceSummary[] }>("/api/metrics/summary");
}

// ---------------------------------------------------------------------------
// Availability

export type SurvivalRow = {
  source: SourceName;
  bucket: string;
  attempts: number;
  successes: number;
  success_rate: number | null;
  p50_latency_ms: number | null;
  p95_latency_ms: number | null;
};

export type PostedEvent = {
  source: SourceName;
  event_time: string;
  source_ref: string;
  payload_size_bytes: number | null;
  fee_native: string | number | null;
  fee_unit: string | null;
  account_or_namespace: string | null;
  is_self_probe: boolean;
};

export async function getAvailability(
  source?: string
): Promise<{ survival: SurvivalRow[]; recent_posted: PostedEvent[] }> {
  const q = source ? `?source=${encodeURIComponent(source)}` : "";
  return fetchJson(`/api/metrics/availability${q}`);
}

// ---------------------------------------------------------------------------
// Celestia DA throughput — measured on-chain from block headers

export type CelestiaDaThroughput = {
  window_hours: number;
  blocks: number;
  total_bytes: number;
  /** Real blob payload bytes (from celestia_block_blobs). `total_bytes` is the
   *  erasure-coded square (~10x larger), so use this for the "data posted" figure. */
  total_blob_bytes: number;
  span_seconds: number;
  avg_bytes_per_sec: number;
  /** Real blob payload throughput (bytes/s). avg_bytes_per_sec is the erasure
   *  square rate (~10x), so use this for the honest "throughput" figure. */
  avg_blob_bytes_per_sec: number;
  avg_block_time_seconds: number;
  max_block_bytes_observed: number;
  max_square_size_observed: number;
  first_block_at: string | null;
  last_block_at: string | null;
};

export async function getCelestiaDaThroughput(
  windowHours = 24
): Promise<CelestiaDaThroughput> {
  return fetchJson<CelestiaDaThroughput>(
    `/api/da/celestia/throughput?window_hours=${windowHours}`
  );
}

// ---------------------------------------------------------------------------
// Celestia operational stats — DAS sampling + posting latency

export type CelestiaOperationalStats = {
  window_hours: number;
  proposers: {
    total_blocks: number;
    unique_proposers: number;
    top_proposer_blocks: number;
    top_proposer_pct: number | null;
  };
  das_sampling: {
    samples: number;
    available: number;
    unavailable: number;
    errors: number;
    available_pct: number | null;
    avg_latency_ms: number | null;
    last_sample_at: string | null;
  };
  posting: {
    submissions: number;
    successes: number;
    failures: number;
    success_rate_pct: number | null;
    avg_latency_ms: number | null;
    p50_latency_ms: number | null;
    p95_latency_ms: number | null;
    last_submission_at: string | null;
  };
  settlement_time?: {
    samples: number;
    avg_seconds: number | null;
    p50_seconds: number | null;
    p95_seconds: number | null;
    max_seconds: number | null;
  };
};

export async function getCelestiaOperationalStats(
  windowHours = 24
): Promise<CelestiaOperationalStats> {
  return fetchJson<CelestiaOperationalStats>(
    `/api/da/celestia/operational-stats?window_hours=${windowHours}`
  );
}

// ---------------------------------------------------------------------------
// Celestia hourly trends — typed wrapper over /api/da/celestia/trends.
// Schema mirrors backend bonda-backend/app/api/da.py:celestia_trends.

export type CelestiaTrendPoint = {
  hour: string;
  blocks: number | null;
  blobs: number | null;
  bytes: number | null;
  avg_confidence: number | null;
  namespaces: number | null;
};

export async function getCelestiaTrends(): Promise<{ hourly: CelestiaTrendPoint[] }> {
  return fetchJson("/api/da/celestia/trends");
}

// ---------------------------------------------------------------------------
// Integrity

export type IntegrityCoverage = {
  source: SourceName;
  posted_24h: number;
  posted_7d: number;
  checked_24h: number;
  checked_7d: number;
  passed_24h: number;
  failed_24h: number;
  inconclusive_24h: number;
  coverage_pct_24h: number | null;
  refreshed_at: string;
};

export type IntegrityCheckEvent = {
  source: SourceName;
  checked_at: string;
  source_ref: string;
  check_type: string;
  verified: boolean | null;
  evidence_ref: string | null;
};

export async function getIntegrity(
  source?: string
): Promise<{ coverage: IntegrityCoverage[]; recent_checks: IntegrityCheckEvent[] }> {
  const q = source ? `?source=${encodeURIComponent(source)}` : "";
  return fetchJson(`/api/metrics/integrity${q}`);
}

// Ethereum consensus-client diversity — the CL client mix among the peers our
// observer node connects to. A liveness / censorship-resistance signal, NOT
// stake or validator decentralization (and a peer-set sample, not the global
// network). Backend `/api/da/ethereum/client-diversity`.
export type EthereumClientDiversity = {
  snapshot_time: string | null;
  total_peers: number;
  clients: { client_kind: string; peers: number; pct: number }[];
  note?: string | null;
};

// ---------------------------------------------------------------------------
// Probe diagnostics — operational lens for /status

export type EthereumSubmitDiag = {
  probe_id: string;
  submit_timestamp: string;
  submit_status: string | null;
  tx_hash: string | null;
  submit_latency_ms: number | null;
};

export type SurvivalBucketDiag = {
  source: SourceName;
  age_bucket: string;
  rows_24h: number;
  last_checked_at: string | null;
};

export type ProbeDiagnostics = {
  ethereum_self_submissions_24h: { status: string; n: number }[];
  ethereum_recent_submissions: EthereumSubmitDiag[];
  survival_bucket_freshness: SurvivalBucketDiag[];
};

export async function getProbeDiagnostics(): Promise<ProbeDiagnostics> {
  return fetchJson<ProbeDiagnostics>("/api/metrics/probe-diagnostics");
}

// ---------------------------------------------------------------------------
// Per-DA curated drilldown (Phase A)
// ---------------------------------------------------------------------------

export type DaOverview = Record<string, unknown> & {
  stats: Record<string, unknown>;
};

export async function getDaOverview(da: string): Promise<DaOverview> {
  return fetchJson<DaOverview>(`/api/da/${da}/overview`);
}

export async function getDaDetail<T = Record<string, unknown>>(path: string): Promise<T> {
  return fetchJson<T>(`/api/da/${path}`);
}

export type HourPoint = Record<string, number | string | null>;
export async function getDaTrends(da: string): Promise<{ hourly: HourPoint[] }> {
  return fetchJson(`/api/da/${da}/trends`);
}

// ---------------------------------------------------------------------------
// Avail liveness — one round-trip backing the Liveness section.
// Schema mirrors backend app/api/da.py:avail_liveness.
// ---------------------------------------------------------------------------

export type AvailBlockProductionBucket = {
  hour: string;
  blocks: number;
  avg_size_bytes: number;
  total_size_bytes: number;
  max_size_bytes: number;
};

export type AvailBlockTimeStats = {
  samples: number;
  avg_seconds: number | null;
  p50_seconds: number | null;
  p95_seconds: number | null;
  min_seconds: number | null;
  max_seconds: number | null;
};

export type AvailLcHealthBucket = {
  ts: string;
  avg_sync_lag: number | null;
  max_sync_lag: number | null;
  rpc_success_pct: number | null;
  avg_peers: number | null;
  network_head: number | null;
  local_head: number | null;
  any_syncing: boolean | null;
};

export type AvailSelfProbeRow = {
  submit_timestamp: string;
  submit_success: boolean | null;
  submit_latency_ms: number | null;
  gap_seconds: number | null;
};

export type AvailSettlementStats = {
  samples: number;
  avg_seconds: number | null;
  p50_seconds: number | null;
  p95_seconds: number | null;
  max_seconds: number | null;
};

export type AvailBlockSizeBucket = {
  bucket: string;
  blocks: number;
  avg_size_bytes: number;
};

export type AvailLiveness = {
  window_hours: number;
  spec: { target_block_time_seconds: number; target_blocks_per_hour: number };
  block_production: AvailBlockProductionBucket[];
  block_time: AvailBlockTimeStats;
  lc_health: AvailLcHealthBucket[];
  self_probe_cadence: AvailSelfProbeRow[];
  settlement_time: AvailSettlementStats;
  block_size_distribution: AvailBlockSizeBucket[];
};

export async function getAvailLiveness(windowHours = 24): Promise<AvailLiveness> {
  return fetchJson<AvailLiveness>(`/api/da/avail/liveness?window_hours=${windowHours}`);
}

// ---------------------------------------------------------------------------
// Avail validator participation — backend-RPC sourced (bonda-backend PR #19,
// 2026-05-24). Populated by AvailParticipationService when
// AVAIL_PARTICIPATION_ENABLED=1 is set in BE deployment env. Without the
// flag, endpoints return empty arrays / nulls — handle empty-state in
// consumers.

export type AvailValidatorParticipationRow = {
  validator_address: string;            // SS58 stash
  validator_index: number | null;
  authored_blocks_total: number;
  sessions_seen: number;
  heartbeat_received_latest: boolean | null;
  observed_at: string;
};

export type AvailValidatorParticipation = {
  sessions_covered: number;
  latest_session_index: number | null;
  validators: AvailValidatorParticipationRow[];
};

export async function getAvailValidatorParticipation(
  sessions = 1
): Promise<AvailValidatorParticipation> {
  return fetchJson<AvailValidatorParticipation>(
    `/api/da/avail/validator-participation?sessions=${sessions}`
  );
}

export type AvailChainEvent = {
  event_id: string;
  block_num: number;
  block_timestamp: string;
  module: string;                       // staking | imOnline | offences
  event: string;                        // Slashed | Chilled | SomeOffline | Offence
  validator_address: string | null;
  amount_planck: string | null;         // numeric(40,0) as string to preserve precision
  raw_data: Record<string, unknown> | null;
};

export type AvailChainEventsResponse = {
  window_hours: number;
  events: AvailChainEvent[];
  summary: { module: string; event: string; n: number }[];
};

export async function getAvailChainEvents(
  hours = 168,
  limit = 200,
  opts?: { module?: string; event?: string }
): Promise<AvailChainEventsResponse> {
  const params = new URLSearchParams({ hours: String(hours), limit: String(limit) });
  if (opts?.module) params.set("module", opts.module);
  if (opts?.event) params.set("event", opts.event);
  return fetchJson<AvailChainEventsResponse>(`/api/da/avail/chain-events?${params.toString()}`);
}

export type AvailEraSnapshot = {
  era: number;
  total_stake_planck: string;
  validator_count: number;
  start_block: number | null;
  observed_at: string;
};

export async function getAvailEraInfo(): Promise<{ eras: AvailEraSnapshot[] }> {
  return fetchJson<{ eras: AvailEraSnapshot[] }>("/api/da/avail/era-info");
}

export type AvailNetworkStats = {
  observed_at: string | null;
  total_issuance_planck: string | null;
  active_validators: number | null;
  current_era: number | null;
  current_session: number | null;
  finalized_block: number | null;
  latest_block: number | null;
};

export async function getAvailNetworkStats(): Promise<AvailNetworkStats> {
  return fetchJson<AvailNetworkStats>("/api/da/avail/network-stats");
}

// Accurate 24h blob/byte totals from avail_block_blobs. /trends and /overview
// source blob counts from the empty avail_appid_observations table and report 0;
// this endpoint reads block_blobs, the only correct source.
export type AvailBlobTotals = { blobs: number; bytes: number; blocks: number };

export async function getAvailBlobTotals(hours = 24): Promise<AvailBlobTotals> {
  return fetchJson<AvailBlobTotals>(`/api/da/avail/blob-totals?hours=${hours}`);
}

export type EigendaOverview = {
  stats: {
    blobs_24h: number;
    terminal_24h: number;
    self_dispersed_24h: number;
    bytes_24h: number | null;
    organic_blobs_24h: number | null;
    organic_bytes_24h: number | null;
    confirmed_pct_24h: number | null;
    relay_probes_24h: number;
    relay_success_24h: number;
    relay_kzg_ok_24h: number;
    ejections_7d: number;
  };
  latest_blobs: {
    blob_key: string;
    blob_status: string | null;
    blob_size_bytes: number | null;
    first_observed_at: string;
    is_self_dispersed: boolean;
    account_id: string | null;
  }[];
  /** Per-account blob demand (24h), synth + self excluded. No rollup-name column
   *  exists; render with a small known-account label map (RISE 0x78d5…). */
  top_accounts?: { account_id: string | null; blob_count: number; total_bytes: number }[];
};
export async function getEigendaOverview(): Promise<EigendaOverview> {
  return fetchJson<EigendaOverview>("/api/da/eigenda/overview");
}

export type EigendaTrendPoint = {
  hour: string;
  blobs: number | null;
  terminal: number | null;
  relay_probes: number | null;
  relay_ok: number | null;
  avg_signing_pct: number | null;
};
export async function getEigendaTrends(): Promise<{ hourly: EigendaTrendPoint[] }> {
  return fetchJson("/api/da/eigenda/trends");
}

export type EigendaOperatorDecode = {
  probes_24h: number;
  decode_ok_24h: number;
  decode_success_rate: number | null;
  kzg_pass_rate: number | null;
  chunk_margin: number | null;
  avg_operators_ok: number | null;
  avg_operators_total: number | null;
  p50_decode_ms: number | null;
  p95_decode_ms: number | null;
  last_probe_at: string | null;
  hourly: { hour: string; probes: number; decode_ok: number }[];
  /** Operator-direct decode survival by blob age (daily buckets) — the honest
   *  EigenDA retention curve (the relay overstates). Fills 1d..16d over time. */
  survival: SurvivalRow[];
};

/** Operator-direct reconstruction (decode_success) — EigenDA's strongest
 *  retrievability signal: the blob is rebuildable from the distributed
 *  operator set, not merely cached by a relay. */
export async function getEigendaOperatorDecode(): Promise<EigendaOperatorDecode> {
  return fetchJson<EigendaOperatorDecode>("/api/da/eigenda/operator-decode");
}

export type EigendaQuorumStakePoint = {
  snapshot_time: string;
  total_stake: string;
  operator_count: number;
  hhi: number;
};
export type EigendaQuorumDetail = {
  quorum_id: number;
  latest: (EigendaQuorumStakePoint & { quorum_id: number; network?: string; inserted_at?: string }) | null;
  stake_series: EigendaQuorumStakePoint[];
};
// ---------------------------------------------------------------------------
// Truth layer (Phase A: Promise · Reality · Code)
// ---------------------------------------------------------------------------

export type SpecTopic = {
  id: string;
  title: string;
  dimension: string | null;
  expected_value: string | null;
  actual_metric: string | null;
  divergence_type: "aligned" | "partial" | "divergent" | "superseded" | "unspecified";
  summary: string | null;
  sort_order: number;
  spec_title: string | null;
  spec_version: string | null;
  spec_section: string | null;
  spec_text: string | null;
  spec_source_url: string | null;
  code_repo: string | null;
  code_commit: string | null;
  code_file: string | null;
  code_line_start: number | null;
  code_line_end: number | null;
  code_excerpt: string | null;
  code_note: string | null;
};
export type SpecTopicsResponse = { da: string; topics: SpecTopic[] };
export async function getSpecTopicsResponse(da: string): Promise<SpecTopicsResponse> {
  return fetchJson<SpecTopicsResponse>(`/api/spec/${da}/topics`);
}

export type Threat = {
  id: string;
  title: string;
  assumption: string;
  trigger_condition: string;
  trigger_condition_sql: string | null;
  impact: string;
  mitigation_status: "unmitigated" | "partial" | "mitigated";
  severity: "info" | "warn" | "high" | "critical";
  related_dimension: string | null;
  last_evaluated_at: string | null;
  last_status: string | null;
  last_value: string | null;
  sort_order: number;
};
export type ThreatsResponse = { da: string; threats: Threat[] };
export async function getThreatsResponse(da: string): Promise<ThreatsResponse> {
  return fetchJson<ThreatsResponse>(`/api/spec/${da}/threats`);
}

export type MethodologyFact = {
  da: string;
  fact: string;
  label: string;
  table: string;
  time_col: string;
  columns: string[];
  source_db: string;
  description: string;
  limitations: string;
};

// ---------------------------------------------------------------------------
// EigenDA extras — previously hit the source DB directly via pg pool from
// the Next.js process (lib/source-db.ts). Now served by central-DB-backed
// BE endpoints added in backend perf/eigenda-extras-endpoints. Operator
// name decoration is applied client-side using the local map.
// ---------------------------------------------------------------------------

export type TopOperator = {
  quorum_id: number;
  operator_id: string;
  stake_pct: number;
  eth_address: string | null;
  name: string | null;
};

export type QuorumNakamoto = {
  quorum_id: number;
  nakamoto_33: number | null;
  nakamoto_67: number | null;
  total_operators: number;
  top_stake_pct: number;
  snapshot_time: string;
};

export type RelayLatencyRow = {
  relay_key: number;
  probes_24h: number;
  ok_24h: number;
  success_pct: number;
  p50_ms: number | null;
  p95_ms: number | null;
  p99_ms: number | null;
};

export type SigningBucket = {
  bucket: string;
  samples: number;
  avg_signing_pct: number;
  min_signing_pct: number | null;
};

export async function getEigendaTopOperators(limit = 200): Promise<TopOperator[]> {
  try {
    const data = await fetchJson<{ rows: Array<{ quorum_id: number; operator_id: string; stake_pct: number | string }> }>(
      `/api/da/eigenda/top-operators?limit=${limit}`
    );
    return data.rows.map((r) => {
      const meta = lookupOperatorByFullId(r.operator_id);
      return {
        quorum_id: Number(r.quorum_id),
        operator_id: r.operator_id,
        stake_pct: Number(r.stake_pct),
        eth_address: meta?.eth_address ?? null,
        name: meta?.name ?? null,
      };
    });
  } catch {
    return [];
  }
}

export async function getEigendaRelayLatency(): Promise<RelayLatencyRow[]> {
  try {
    const data = await fetchJson<{ rows: Array<Record<string, number | string | null>> }>(
      "/api/da/eigenda/relay-latency"
    );
    return data.rows.map((r) => ({
      relay_key: Number(r.relay_key),
      probes_24h: Number(r.probes_24h),
      ok_24h: Number(r.ok_24h),
      success_pct: Number(r.success_pct),
      p50_ms: r.p50_ms === null ? null : Number(r.p50_ms),
      p95_ms: r.p95_ms === null ? null : Number(r.p95_ms),
      p99_ms: r.p99_ms === null ? null : Number(r.p99_ms),
    }));
  } catch {
    return [];
  }
}

export async function getEigendaSigningTimeseries(
  opts: { minutesPerBucket?: number; hours?: number } = {}
): Promise<SigningBucket[]> {
  const mins = Math.max(1, opts.minutesPerBucket ?? 5);
  const hours = Math.max(1, opts.hours ?? 24);
  try {
    const data = await fetchJson<{ rows: Array<{ bucket: string; samples: number | string; avg_signing_pct: number | string; min_signing_pct: number | string | null }> }>(
      `/api/da/eigenda/signing-timeseries?minutes_per_bucket=${mins}&hours=${hours}`
    );
    return data.rows.map((r) => ({
      bucket: String(r.bucket),
      samples: Number(r.samples),
      avg_signing_pct: Number(r.avg_signing_pct),
      min_signing_pct: r.min_signing_pct === null ? null : Number(r.min_signing_pct),
    }));
  } catch {
    return [];
  }
}

export async function getEigendaNakamoto(): Promise<QuorumNakamoto[]> {
  try {
    const data = await fetchJson<{ rows: Array<Record<string, number | string | null>> }>(
      "/api/da/eigenda/nakamoto"
    );
    return data.rows.map((r) => ({
      quorum_id: Number(r.quorum_id),
      nakamoto_33: r.nakamoto_33 === null ? null : Number(r.nakamoto_33),
      nakamoto_67: r.nakamoto_67 === null ? null : Number(r.nakamoto_67),
      total_operators: Number(r.total_operators),
      top_stake_pct: Number(r.top_stake_pct),
      snapshot_time: String(r.snapshot_time),
    }));
  } catch {
    return [];
  }
}

export type OperatorSigningRetrievalRow = {
  operator_id: string;
  stake_pct: number;
  quorum_id: number;
  retrieval_total: number;
  retrieval_ok: number;
  retrieval_pct: number;
  /** Included from merged phantom-probe-detail (was separate endpoint). */
  operator_socket: string;
  errors: string[];
  last_probe: string | null;
  unsigned_blobs: number;
  total_observed_blobs: number;
  signing_status: string;
};

export async function getEigendaSigningRetrieval(hours = 24): Promise<OperatorSigningRetrievalRow[]> {
  try {
    const data = await fetchJson<{ rows: Array<Record<string, number | string | null>> }>(
      `/api/da/eigenda/operator-signing-retrieval?hours=${hours}`
    );
    return data.rows.map((r) => ({
      operator_id: String(r.operator_id ?? ""),
      stake_pct: Number(r.stake_pct ?? 0),
      quorum_id: Number(r.quorum_id ?? 0),
      retrieval_total: Number(r.retrieval_total ?? 0),
      retrieval_ok: Number(r.retrieval_ok ?? 0),
      retrieval_pct: Number(r.retrieval_pct ?? -1),
      operator_socket: String(r.operator_socket ?? ""),
      errors: Array.isArray(r.errors) ? (r.errors as string[]).map(String) : [],
      last_probe: r.last_probe != null ? String(r.last_probe) : null,
      unsigned_blobs: Number(r.unsigned_blobs ?? 0),
      total_observed_blobs: Number(r.total_observed_blobs ?? 0),
      signing_status: String(r.signing_status ?? "unknown"),
    }));
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// EigenDA Cost Summary
// ---------------------------------------------------------------------------
export type EigendaCostTrendPoint = {
  hour: string;
  blob_count: number;
  avg_cost_wei: string | null;
  avg_cost_per_mb_wei: string | null;
};

export type EigendaCostSummary = {
  blob_count_24h: number;
  avg_cost_per_blob_wei: string | null;
  avg_cost_per_mb_wei: string | null;
  min_cost_wei: string | null;
  max_cost_wei: string | null;
  trend: EigendaCostTrendPoint[];
};

export async function getEigendaCostSummary(): Promise<EigendaCostSummary> {
  return fetchJson<EigendaCostSummary>("/api/da/eigenda/cost-summary");
}

// Phantom-operator probe detail row — the fetch wrapper was removed (unused),
// but this type is still consumed by EigendaLivenessSafety (EigendaExtras shape).
export type PhantomProbeDetailRow = {
  operator_id: string;
  stake_pct: number;
  quorum_id: number;
  operator_socket: string;
  probe_total: number;
  probe_ok: number;
  probe_pct: number;
  errors: string[];
  last_probe: string | null;
};

