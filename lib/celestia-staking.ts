// =============================================================================
// Celestia mainnet staking snapshot
// =============================================================================
// Pulls from celestia-rest.publicnode.com (public Cosmos REST gateway).
// Cached for 6 hours via Next.js fetch revalidate — staking set changes slowly
// (jailing / unbonding / new entries on the order of hours-days), so we don't
// need real-time accuracy here.
// =============================================================================

const REST_BASE = "https://celestia-rest.publicnode.com";
const CACHE_SECONDS = 6 * 60 * 60; // 6h

export type CelestiaValidator = {
  moniker: string;
  tokensTia: number;
  stakePct: number;
  commissionPct: number;
};

export type CelestiaConsensusParams = {
  blockMaxBytes: number;
  avgBlockTimeSeconds: number;
  appVersion: string;
  fetchedAt: string;
};

export async function getCelestiaConsensusParams(): Promise<CelestiaConsensusParams | null> {
  try {
    const raw = await fetchJson<{
      params: { block: { max_bytes: string }; version: { app: string } };
    }>("/cosmos/consensus/v1/params");
    return {
      blockMaxBytes: parseInt(raw.params.block.max_bytes, 10),
      avgBlockTimeSeconds: 6, // v3 Ginger+ — constant until v9 Fibre lowers it to 3s
      appVersion: raw.params.version.app,
      fetchedAt: new Date().toISOString(),
    };
  } catch (e) {
    console.warn("[celestia-consensus] params fetch failed:", e);
    return null;
  }
}

export type CelestiaStakingSnapshot = {
  bondedCount: number;
  maxValidators: number;
  totalBondedTia: number;
  topValidators: CelestiaValidator[];
  minCommissionPct: number;
  unbondingDays: number;
  nakamotoLiveness: number;
  nakamotoSafety: number;
  fetchedAt: string;
};

/** Smallest N such that the sum of top-N stake exceeds `numerator/denominator` of total. */
function nakamotoCoefficient(
  sortedStakes: bigint[],
  totalBonded: bigint,
  numerator: number,
  denominator: number
): number {
  let acc = BigInt(0);
  const totalNumerator = totalBonded * BigInt(numerator);
  for (let i = 0; i < sortedStakes.length; i++) {
    acc += sortedStakes[i];
    if (acc * BigInt(denominator) > totalNumerator) return i + 1;
  }
  return sortedStakes.length;
}

type PoolResp = { pool: { bonded_tokens: string; not_bonded_tokens: string } };
type ParamsResp = {
  params: {
    max_validators: number;
    min_commission_rate: string;
    unbonding_time: string;
  };
};
type ValidatorsResp = {
  validators: Array<{
    description: { moniker: string };
    tokens: string;
    status: string;
    commission: { commission_rates: { rate: string } };
  }>;
};

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${REST_BASE}${path}`, {
    headers: { accept: "application/json" },
    next: { revalidate: CACHE_SECONDS },
  });
  if (!res.ok) throw new Error(`${path} returned ${res.status}`);
  return res.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// Validator status mix + uptime — Cosmos REST endpoints. These fill the
// EigenDA-style "Operator status mix" + "Operator uptime · last N" cards.
// ---------------------------------------------------------------------------

export type CelestiaValidatorStatusMix = {
  bonded: number;          // BOND_STATUS_BONDED, jailed=false
  jailed: number;          // any status, jailed=true
  unbonding: number;       // BOND_STATUS_UNBONDING (graceful exit)
  unbonded: number;        // BOND_STATUS_UNBONDED (out of active set)
  tombstoned: number;      // permanently slashed (sourced from signing_infos)
  fetchedAt: string;
};

export type CelestiaValidatorUptime = {
  consAddrBech32: string;       // celestiavalcons1...
  moniker: string | null;       // resolved when join succeeds, else null
  missedBlocks: number;         // in signed_blocks_window
  signedBlocksWindow: number;
  uptimePct: number;            // (window - missed)/window * 100
  jailed: boolean;
};

export type CelestiaUptimeSnapshot = {
  signedBlocksWindow: number;
  minSignedPct: number;           // chain-level threshold (jail-or-not)
  validators: CelestiaValidatorUptime[];   // sorted worst→best, BONDED only
  bondedTotal: number;            // size of the bonded set (for header copy)
  fetchedAt: string;
};

// Cosmos cons_address derivation: sha256(ed25519_pubkey)[:20] → bech32 encode.
// We need both for the join: signing_infos gives bech32, /staking/validators
// gives base64 pubkey from which we derive the bech32.

async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  const buf = await crypto.subtle.digest("SHA-256", bytes);
  return new Uint8Array(buf);
}

function base64Decode(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// Bech32 reference: https://github.com/sipa/bech32
const BECH32_CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";

function bech32Decode(input: string): Uint8Array | null {
  const sep = input.lastIndexOf("1");
  if (sep <= 0) return null;
  const data = input.slice(sep + 1).toLowerCase();
  if (data.length < 6) return null;
  const values: number[] = [];
  for (const c of data) {
    const idx = BECH32_CHARSET.indexOf(c);
    if (idx === -1) return null;
    values.push(idx);
  }
  // Strip 6-byte checksum, convert 5-bit groups to 8-bit bytes.
  const main = values.slice(0, -6);
  let acc = 0;
  let bits = 0;
  const out: number[] = [];
  for (const v of main) {
    acc = (acc << 5) | v;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((acc >>> bits) & 0xff);
    }
  }
  return Uint8Array.from(out);
}

const BECH32_HRP = "celestiavalcons";

function bech32Encode(data: Uint8Array): string {
  // Convert 8-bit bytes to 5-bit groups, then encode + checksum.
  const groups: number[] = [];
  let acc = 0;
  let bits = 0;
  for (const b of data) {
    acc = (acc << 8) | b;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      groups.push((acc >>> bits) & 0x1f);
    }
  }
  if (bits > 0) groups.push((acc << (5 - bits)) & 0x1f);
  // Polymod for checksum
  const polymod = (values: number[]): number => {
    const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
    let chk = 1;
    for (const v of values) {
      const top = chk >>> 25;
      chk = ((chk & 0x1ffffff) << 5) ^ v;
      for (let i = 0; i < 5; i++) {
        if ((top >>> i) & 1) chk ^= GEN[i];
      }
    }
    return chk;
  };
  const hrpExpand = (hrp: string): number[] => {
    const out: number[] = [];
    for (let i = 0; i < hrp.length; i++) out.push(hrp.charCodeAt(i) >>> 5);
    out.push(0);
    for (let i = 0; i < hrp.length; i++) out.push(hrp.charCodeAt(i) & 0x1f);
    return out;
  };
  const values = [...hrpExpand(BECH32_HRP), ...groups];
  const chk = polymod([...values, 0, 0, 0, 0, 0, 0]) ^ 1;
  const checksum: number[] = [];
  for (let i = 0; i < 6; i++) checksum.push((chk >>> (5 * (5 - i))) & 0x1f);
  return BECH32_HRP + "1" + [...groups, ...checksum].map((g) => BECH32_CHARSET[g]).join("");
}

async function consAddrFromPubkey(pubkeyBase64: string): Promise<string> {
  const pk = base64Decode(pubkeyBase64);
  const hash = await sha256(pk);
  return bech32Encode(hash.slice(0, 20));
}

type SigningInfo = {
  address: string;
  start_height: string;
  index_offset: string;
  jailed_until: string;
  tombstoned: boolean;
  missed_blocks_counter: string;
};
type SigningInfosResp = { info: SigningInfo[] };

type SlashingParamsResp = {
  params: {
    signed_blocks_window: string;
    min_signed_per_window: string;
  };
};

type ValidatorFull = {
  description: { moniker: string };
  consensus_pubkey: { key: string };
  status: string;          // BOND_STATUS_BONDED | UNBONDING | UNBONDED
  jailed: boolean;
};
type ValidatorsFullResp = { validators: ValidatorFull[] };

export async function getCelestiaValidatorStatusMix(): Promise<CelestiaValidatorStatusMix | null> {
  try {
    const [bondedR, unbondingR, unbondedR, signingR] = await Promise.all([
      fetchJson<ValidatorsFullResp>(
        "/cosmos/staking/v1beta1/validators?status=BOND_STATUS_BONDED&pagination.limit=300"
      ),
      fetchJson<ValidatorsFullResp>(
        "/cosmos/staking/v1beta1/validators?status=BOND_STATUS_UNBONDING&pagination.limit=300"
      ),
      fetchJson<ValidatorsFullResp>(
        "/cosmos/staking/v1beta1/validators?status=BOND_STATUS_UNBONDED&pagination.limit=300"
      ),
      fetchJson<SigningInfosResp>(
        "/cosmos/slashing/v1beta1/signing_infos?pagination.limit=300"
      ),
    ]);
    const bondedActive = bondedR.validators.filter((v) => !v.jailed).length;
    // Currently jailed = jailed validators still in or leaving the active set
    // (bonded + unbonding). Fully unbonded+jailed are long-exited churn (often
    // hundreds over a chain's life); counting them made "jailed" read as a huge
    // live number when the active set has none. Tombstoned stays all-time below.
    const jailed =
      bondedR.validators.filter((v) => v.jailed).length +
      unbondingR.validators.filter((v) => v.jailed).length;
    const unbondingCount = unbondingR.validators.length;
    const unbondedCount = unbondedR.validators.length;
    const tombstoned = signingR.info.filter((i) => i.tombstoned).length;
    return {
      bonded: bondedActive,
      jailed,
      unbonding: unbondingCount,
      unbonded: unbondedCount,
      tombstoned,
      fetchedAt: new Date().toISOString(),
    };
  } catch (e) {
    console.warn("[celestia-status-mix] fetch failed:", e);
    return null;
  }
}

export async function getCelestiaValidatorUptime(): Promise<CelestiaUptimeSnapshot | null> {
  try {
    const [signingR, paramsR, valsR] = await Promise.all([
      fetchJson<SigningInfosResp>(
        "/cosmos/slashing/v1beta1/signing_infos?pagination.limit=300"
      ),
      fetchJson<SlashingParamsResp>("/cosmos/slashing/v1beta1/params"),
      fetchJson<ValidatorsFullResp>(
        // Need monikers + consensus_pubkey to derive cons_address. Pull all
        // statuses so even jailed/unbonded validators get their moniker mapped.
        "/cosmos/staking/v1beta1/validators?pagination.limit=300"
      ),
    ]);
    const window = parseInt(paramsR.params.signed_blocks_window, 10);
    const minSignedPct = parseFloat(paramsR.params.min_signed_per_window) * 100;

    // Build cons_address → {moniker, jailed, bonded} from validators.
    // We need BOTH moniker (for all statuses, so signing_infos rows can be
    // labelled) AND a bonded-set membership flag (so we can filter the
    // worst-N list to validators that are actually expected to sign).
    type ValMeta = { moniker: string; jailed: boolean; bonded: boolean };
    const monikers = new Map<string, ValMeta>();
    await Promise.all(
      valsR.validators.map(async (v) => {
        const consAddr = await consAddrFromPubkey(v.consensus_pubkey.key);
        monikers.set(consAddr, {
          moniker: v.description.moniker,
          jailed: v.jailed,
          bonded: v.status === "BOND_STATUS_BONDED",
        });
      })
    );
    const bondedTotal = Array.from(monikers.values()).filter((m) => m.bonded && !m.jailed).length;

    // Filter to BONDED-only: signing_infos contains historical validators
    // (unbonded/decommissioned) whose missed_blocks_counter is stale or
    // accumulated post-deactivation. Showing them in worst-N misleads users
    // into thinking active set members are failing.
    const validators: CelestiaValidatorUptime[] = signingR.info
      .flatMap((info) => {
        const meta = monikers.get(info.address);
        if (!meta || !meta.bonded) return [];   // drop non-bonded
        const missed = parseInt(info.missed_blocks_counter, 10);
        // missed_blocks_counter is the standard Cosmos WINDOWED counter (misses
        // in the last signed_blocks_window=10000 blocks), so this is RECENT
        // uptime. It never exceeds the window (max observed ~9906). Celestia's
        // min_signed_per_window is only 0.1%, so a mostly-offline validator can
        // stay bonded at very low uptime without being jailed — that low number
        // is real, not a bug.
        const uptimePct = window > 0 ? Math.max(0, ((window - missed) / window) * 100) : 0;
        // Tombstoned validators still appear in signing_infos but have stale
        // missed counters — they're effectively dead. Mark as jailed.
        const jailed = meta.jailed || info.tombstoned;
        return [{
          consAddrBech32: info.address,
          moniker: meta.moniker,
          missedBlocks: missed,
          signedBlocksWindow: window,
          uptimePct,
          jailed,
        }];
      });
    // Sort worst → best (lowest uptime first), so top-N worst is the head.
    validators.sort((a, b) => a.uptimePct - b.uptimePct);

    return {
      signedBlocksWindow: window,
      minSignedPct,
      validators,
      bondedTotal,
      fetchedAt: new Date().toISOString(),
    };
  } catch (e) {
    console.warn("[celestia-uptime] fetch failed:", e);
    return null;
  }
}

export async function getCelestiaStakingSnapshot(
  topN = 10
): Promise<CelestiaStakingSnapshot | null> {
  try {
    const [poolResp, paramsResp, valsResp] = await Promise.all([
      fetchJson<PoolResp>("/cosmos/staking/v1beta1/pool"),
      fetchJson<ParamsResp>("/cosmos/staking/v1beta1/params"),
      fetchJson<ValidatorsResp>(
        "/cosmos/staking/v1beta1/validators?status=BOND_STATUS_BONDED&pagination.limit=200"
      ),
    ]);

    const totalBondedBI = BigInt(poolResp.pool.bonded_tokens);
    const totalBondedTia = Number(totalBondedBI) / 1e6;

    const bonded = valsResp.validators.filter(
      (v) => v.status === "BOND_STATUS_BONDED"
    );
    const sorted = bonded
      .map((v) => ({
        moniker: v.description.moniker,
        rawTokens: BigInt(v.tokens),
        tokensTia: Number(BigInt(v.tokens)) / 1e6,
        commissionPct: parseFloat(v.commission.commission_rates.rate) * 100,
      }))
      .sort((a, b) => (a.rawTokens < b.rawTokens ? 1 : a.rawTokens > b.rawTokens ? -1 : 0));

    const allStakes = sorted.map((v) => v.rawTokens);
    const nakamotoLiveness = nakamotoCoefficient(allStakes, totalBondedBI, 1, 3);
    const nakamotoSafety = nakamotoCoefficient(allStakes, totalBondedBI, 2, 3);

    const topValidators: CelestiaValidator[] = sorted.slice(0, topN).map((v) => ({
      moniker: v.moniker,
      tokensTia: v.tokensTia,
      stakePct: (v.tokensTia / totalBondedTia) * 100,
      commissionPct: v.commissionPct,
    }));

    const unbondingSecs = parseInt(
      paramsResp.params.unbonding_time.replace("s", ""),
      10
    );
    const unbondingDays = Math.round(unbondingSecs / 86400);

    return {
      bondedCount: sorted.length,
      maxValidators: paramsResp.params.max_validators,
      totalBondedTia,
      topValidators,
      minCommissionPct: parseFloat(paramsResp.params.min_commission_rate) * 100,
      unbondingDays,
      nakamotoLiveness,
      nakamotoSafety,
      fetchedAt: new Date().toISOString(),
    };
  } catch (e) {
    console.warn("[celestia-staking] snapshot fetch failed:", e);
    return null;
  }
}
