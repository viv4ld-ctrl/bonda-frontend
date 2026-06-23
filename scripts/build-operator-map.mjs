// =============================================================================
// One-shot: build BLS pubkey hash -> { eth_address, name } mapping.
// =============================================================================
// 1) Pull unique operator_id (latest snapshot) from source DB via SSH tunnel
//    (localhost:15434).
// 2) Resolve EigenDA BLSApkRegistry address via the EigenDADirectory contract.
// 3) For each operator_id, call BLSApkRegistry.pubkeyHashToOperator(bytes32).
// 4) Pull metadata_name by eth_address from operator_status_snapshots.
// 5) Emit lib/eigenda-operator-map.json.
//
// usage:  node scripts/build-operator-map.mjs
// =============================================================================

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http, getAddress } from "viem";
import { mainnet } from "viem/chains";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "lib", "eigenda-operator-map.json");

const DIRECTORY = "0x64AB2e9A86FA2E183CB6f01B2D4050c1c2dFAad4"; // EigenDADirectory mainnet
const RPC_URLS = [
  "https://eth.llamarpc.com",
  "https://ethereum-rpc.publicnode.com",
  "https://rpc.ankr.com/eth",
  "https://cloudflare-eth.com",
];
const SRC_DB = process.env.SRC_DB || "postgresql://localhost:15434/bonda?sslmode=disable";

const directoryAbi = [
  {
    inputs: [{ name: "name", type: "string" }],
    name: "getAddress",
    outputs: [{ type: "address" }],
    stateMutability: "view",
    type: "function",
  },
];
const blsApkRegistryAbi = [
  {
    inputs: [{ name: "pubkeyHash", type: "bytes32" }],
    name: "pubkeyHashToOperator",
    outputs: [{ type: "address" }],
    stateMutability: "view",
    type: "function",
  },
];

async function pickWorkingRpc() {
  for (const url of RPC_URLS) {
    try {
      const client = createPublicClient({ chain: mainnet, transport: http(url, { retryCount: 0 }) });
      const block = await Promise.race([
        client.getBlockNumber(),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 4000)),
      ]);
      console.log(`[rpc] ok ${url} @ block ${block}`);
      return client;
    } catch (err) {
      console.log(`[rpc] skip ${url}: ${err.message ?? err}`);
    }
  }
  throw new Error("no working RPC");
}

async function main() {
  const client = await pickWorkingRpc();

  // 1) Resolve BLSApkRegistry via directory
  const blsApkRegistry = await client.readContract({
    address: DIRECTORY,
    abi: directoryAbi,
    functionName: "getAddress",
    args: ["BLS_APK_REGISTRY"],
  });
  console.log(`[directory] BLS_APK_REGISTRY = ${blsApkRegistry}`);

  // 2) DB: unique operator_id (latest snapshot)
  const db = new pg.Client({ connectionString: SRC_DB });
  await db.connect();
  const { rows: opRows } = await db.query(`
    WITH latest AS (
      SELECT MAX(snapshot_time) AS ts FROM eigenda.stake_snapshot_operators
    )
    SELECT DISTINCT operator_id
    FROM eigenda.stake_snapshot_operators s, latest l
    WHERE s.snapshot_time = l.ts
    ORDER BY operator_id;
  `);
  console.log(`[db] distinct operator_ids (latest snapshot): ${opRows.length}`);

  // 3) BLSApkRegistry.pubkeyHashToOperator(bytes32) for each
  const blsToEth = new Map();
  let resolved = 0;
  for (const r of opRows) {
    const pubkeyHash = r.operator_id.startsWith("0x") ? r.operator_id : "0x" + r.operator_id;
    try {
      const ethAddr = await client.readContract({
        address: blsApkRegistry,
        abi: blsApkRegistryAbi,
        functionName: "pubkeyHashToOperator",
        args: [pubkeyHash],
      });
      blsToEth.set(pubkeyHash.toLowerCase(), getAddress(ethAddr));
      resolved += 1;
      process.stdout.write(`\r[rpc] resolved ${resolved}/${opRows.length}`);
    } catch (err) {
      console.log(`\n[rpc] fail ${pubkeyHash}: ${err.message ?? err}`);
    }
  }
  console.log("");

  // 4) Pull metadata_name by ETH addr
  const { rows: statusRows } = await db.query(`
    SELECT operator_address, metadata_name
    FROM eigenda.operator_status_snapshots
    WHERE snapshot_time = (SELECT max(snapshot_time) FROM eigenda.operator_status_snapshots);
  `);
  const ethToName = new Map();
  for (const r of statusRows) {
    if (r.operator_address) ethToName.set(getAddress(r.operator_address), r.metadata_name || null);
  }
  console.log(`[db] operator_status entries: ${statusRows.length}`);

  await db.end();

  // 5) Merge
  const mapping = {};
  let namedCount = 0;
  for (const [bls, eth] of blsToEth.entries()) {
    const name = ethToName.get(eth) ?? null;
    if (name) namedCount += 1;
    mapping[bls] = { eth_address: eth, name };
  }

  // Write JSON
  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(
    OUT,
    JSON.stringify(
      {
        _meta: {
          generated_at: new Date().toISOString(),
          source: "EigenDA mainnet BLSApkRegistry + source DB operator_status_snapshots",
          total: opRows.length,
          resolved_to_eth: blsToEth.size,
          named: namedCount,
        },
        operators: mapping,
      },
      null,
      2
    ) + "\n"
  );
  console.log(`[out] wrote ${OUT}`);
  console.log(`[out] total=${opRows.length} eth_resolved=${blsToEth.size} named=${namedCount}`);
}

main().catch((err) => {
  console.error("[fatal]", err);
  process.exit(1);
});
