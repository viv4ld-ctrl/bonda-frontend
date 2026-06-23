// =============================================================================
// Subscan client for Avail mainnet. Server-only — the SUBSCAN_API_KEY is read
// from process.env at request time inside Next.js Route Handlers and never
// reaches the browser.
//
// Free tier: 5 rps. Route Handlers cache aggressively (`revalidate`), so user
// traffic almost never hits Subscan directly.
// =============================================================================

const SUBSCAN_BASE = "https://avail.api.subscan.io/api";

type FetchOpts = {
  // Cache horizon hint for the upstream call. Route Handlers set their own
  // revalidate too; this one drives next.revalidate to deduplicate within a
  // single render and across Route Handler invocations.
  revalidate?: number;
};

async function subscanPost<T>(path: string, body: Record<string, unknown>, opts: FetchOpts = {}): Promise<T> {
  const key = process.env.SUBSCAN_API_KEY;
  if (!key) throw new Error("SUBSCAN_API_KEY is missing — set it in .env.local");
  const res = await fetch(`${SUBSCAN_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": key,
    },
    body: JSON.stringify(body),
    next: { revalidate: opts.revalidate ?? 60 },
  });
  if (!res.ok) {
    throw new Error(`subscan ${path} returned ${res.status}`);
  }
  const json = (await res.json()) as { code: number; message: string; data: T };
  if (json.code !== 0) {
    throw new Error(`subscan ${path} error code=${json.code} ${json.message}`);
  }
  return json.data;
}

// -----------------------------------------------------------------------------
// Validator stake — used by AvailValidatorCard
// -----------------------------------------------------------------------------

export type SubscanValidator = {
  rank?: number;
  stash_account_display?: {
    address: string;
    display?: string;
    identity?: boolean;
    judgements?: unknown;
  } | null;
  controller_account_display?: { address: string } | null;
  bonded_total: string;     // planck (1e18) — bonded for the validator (self + nominators)
  bonded_owner?: string;    // self-bond
  bonded_nominators?: string;
  count_nominators?: number;
  validator_prefs_value?: string;  // commission * 1e7 (so 0.05 = 50000000)
  reward_account?: string;
  session_key?: { grandpa?: string; babe?: string; im_online?: string };
};

export type ValidatorsResponse = {
  count: number;
  list: SubscanValidator[];
};

export async function getAvailValidators(rows = 100): Promise<ValidatorsResponse> {
  // Returns *active* validators in the current era; rows up to 100 is well
  // within the realistic Avail validator set size. Subscan's `order` param
  // takes "desc" / "asc" only — sort column is fixed (bonded_total). The
  // top-level `count` field in the response often comes back as 0; rely on
  // list.length instead.
  return subscanPost<ValidatorsResponse>(
    "/scan/staking/validators",
    { row: rows, page: 0, order: "desc" },
    { revalidate: 21600 } // 6h — validator set changes era-by-era
  );
}

// -----------------------------------------------------------------------------
// Chain metadata — finalized block, total issuance, avg block time
// -----------------------------------------------------------------------------

// Field set returned by /api/scan/metadata on Avail mainnet (May 2026). The
// `totalIssuance` you'd expect is *not* here — Subscan exposes account /
// validator counts and block timing only. Total issuance requires a substrate
// RPC state_getStorage(Balances::TotalIssuance) call with SCALE decoding.
export type SubscanMetadata = {
  blockNum?: string;
  finalized_blockNum?: string;
  avgBlockTime?: string;
  blockTime?: string;
  current_validator_count?: string;
  validator_count?: string;
  waiting_validator?: string;
  current_era?: string;
  networkNode?: string;          // e.g. "avail"
  count_account?: string;
  count_account_all?: string;
  tps_15min?: string;
  // Keep loose for future fields.
  [key: string]: unknown;
};

export async function getAvailMetadata(): Promise<SubscanMetadata> {
  return subscanPost<SubscanMetadata>(
    "/scan/metadata",
    {},
    { revalidate: 60 } // 1min — block height changes every ~20s
  );
}

// -----------------------------------------------------------------------------
// Data submissions — Avail-specific endpoint, per app_id activity
// -----------------------------------------------------------------------------

// -----------------------------------------------------------------------------
// Runtime upgrade history — pair runtime/list (spec versions) with CodeUpdated
// events (when each one activated). Two separate calls; the panel renders
// whichever data is available.
// -----------------------------------------------------------------------------

export type RuntimeEntry = {
  spec_version: number;
};

export type CodeUpdatedEvent = {
  block_num: number;
  block_timestamp: number; // unix seconds
  extrinsic_hash?: string;
};

export type UpgradeHistory = {
  total: number;
  current_spec: number | null;
  versions: number[];                 // descending order, e.g. [51,50,49,...]
  activations: CodeUpdatedEvent[];    // descending block_num
};

export async function getAvailUpgradeHistory(): Promise<UpgradeHistory> {
  const [runtimeList, codeUpdated] = await Promise.all([
    subscanPost<{ list?: RuntimeEntry[] }>("/scan/runtime/list", {}, { revalidate: 86400 })
      .catch(() => ({ list: [] })),
    subscanPost<{ count?: number; events?: Array<{ event_index: string; block_timestamp: number; extrinsic_hash?: string }> }>(
      "/v2/scan/events",
      { row: 100, page: 0, module: "system", event_id: "CodeUpdated" },
      { revalidate: 86400 }
    ).catch(() => ({ count: 0, events: [] })),
  ]);

  const versions = (runtimeList.list ?? [])
    .map((r) => r.spec_version)
    .filter((v) => Number.isFinite(v))
    .sort((a, b) => b - a);

  const activations: CodeUpdatedEvent[] = (codeUpdated.events ?? [])
    .map((e) => ({
      block_num: parseInt(e.event_index.split("-")[0] ?? "0", 10),
      block_timestamp: e.block_timestamp,
      extrinsic_hash: e.extrinsic_hash,
    }))
    .filter((e) => Number.isFinite(e.block_num) && e.block_timestamp > 0)
    .sort((a, b) => b.block_num - a.block_num);

  return {
    total: versions.length,
    current_spec: versions[0] ?? null,
    versions,
    activations,
  };
}

// -----------------------------------------------------------------------------
// Avail-wide submit_data activity — recent submissions across the whole chain
// (NOT just BONDA-monitored app_ids). The /scan/celenium/trends path stays
// scoped to monitored_namespaces (which currently includes app 11/7/1 only,
// all idle); this surfaces the real network throughput from Subscan.
// -----------------------------------------------------------------------------

export type AvailWideActivity = {
  total_chain_submit_data: number;     // cumulative since launch
  sample_size: number;                 // latest N submissions we just read
  sample_first_ts: number;             // unix seconds, oldest in sample
  sample_last_ts: number;              // newest in sample
  unique_senders_sample: number;       // distinct accounts in sample
  avg_payload_bytes: number;
  total_payload_bytes_sample: number;
  top_senders: { address: string; display: string | null; submissions: number; bytes: number }[];
};

export async function getAvailWideActivity(rows = 100): Promise<AvailWideActivity> {
  // Subscan caps `row` at 100; larger values return 400.
  type Row = {
    block_timestamp: number;
    account_display?: { address: string; display?: string };
    additional_meta?: { submit_data_size?: number; submit_data_count?: number };
  };
  type Resp = { count?: number; extrinsics?: Row[] };
  const resp = await subscanPost<Resp>(
    "/v2/scan/extrinsics",
    { row: rows, page: 0, module: "dataavailability", call: "submit_data" },
    { revalidate: 300 } // 5min — chain activity ticks
  );
  const exs = resp.extrinsics ?? [];
  const byAccount = new Map<string, { display: string | null; submissions: number; bytes: number }>();
  let totalBytes = 0;
  let firstTs = 0;
  let lastTs = 0;
  for (const e of exs) {
    const ts = e.block_timestamp;
    if (ts > lastTs) lastTs = ts;
    if (firstTs === 0 || ts < firstTs) firstTs = ts;
    const addr = e.account_display?.address;
    if (!addr) continue;
    const display = e.account_display?.display ?? null;
    const size = e.additional_meta?.submit_data_size ?? 0;
    totalBytes += size;
    const cur = byAccount.get(addr) ?? { display, submissions: 0, bytes: 0 };
    cur.submissions += 1;
    cur.bytes += size;
    if (!cur.display && display) cur.display = display;
    byAccount.set(addr, cur);
  }
  const topSenders = [...byAccount.entries()]
    .map(([address, v]) => ({ address, display: v.display, submissions: v.submissions, bytes: v.bytes }))
    .sort((a, b) => b.submissions - a.submissions)
    .slice(0, 5);

  return {
    total_chain_submit_data: resp.count ?? 0,
    sample_size: exs.length,
    sample_first_ts: firstTs,
    sample_last_ts: lastTs,
    unique_senders_sample: byAccount.size,
    avg_payload_bytes: exs.length > 0 ? Math.round(totalBytes / exs.length) : 0,
    total_payload_bytes_sample: totalBytes,
    top_senders: topSenders,
  };
}

