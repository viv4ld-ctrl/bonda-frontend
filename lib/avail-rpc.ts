// =============================================================================
// Avail substrate JSON-RPC client. Server-only. Public mainnet endpoint, no
// auth required.
//
// Used for the two fields that Subscan exposes less promptly:
//   - latest block height (Subscan metadata caches; RPC is freshest)
//   - runtime / node version (Subscan doesn't always surface it)
// Everything else (validator set, total issuance) goes through Subscan.
// =============================================================================

const AVAIL_RPC = "https://mainnet-rpc.avail.so/rpc";

type RpcRequest = {
  jsonrpc: "2.0";
  id: number;
  method: string;
  params: unknown[];
};

async function rpcCall<T>(method: string, params: unknown[] = [], revalidate = 30): Promise<T> {
  const body: RpcRequest = { jsonrpc: "2.0", id: 1, method, params };
  const res = await fetch(AVAIL_RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    next: { revalidate },
  });
  if (!res.ok) throw new Error(`avail rpc ${method} returned ${res.status}`);
  const json = (await res.json()) as { result?: T; error?: { code: number; message: string } };
  if (json.error) throw new Error(`avail rpc ${method} error: ${json.error.message}`);
  if (json.result === undefined) throw new Error(`avail rpc ${method} returned no result`);
  return json.result;
}

export async function getAvailChainName(): Promise<string> {
  return rpcCall<string>("system_chain", [], 3600); // 1h — chain name never changes mid-cycle
}

export async function getAvailNodeVersion(): Promise<string> {
  return rpcCall<string>("system_version", [], 3600);
}

export async function getAvailLatestHeader(): Promise<{ number: number; hash: string }> {
  // chain_getHeader returns {parentHash, number: "0x..", stateRoot, extrinsicsRoot, digest}
  const header = await rpcCall<{ number: string }>("chain_getHeader", [], 6); // 6s — block time
  const hashStr = await rpcCall<string>("chain_getBlockHash", [parseInt(header.number, 16)], 6);
  return { number: parseInt(header.number, 16), hash: hashStr };
}

export async function getAvailFinalizedHeader(): Promise<{ number: number; hash: string }> {
  const hash = await rpcCall<string>("chain_getFinalizedHead", [], 12);
  const header = await rpcCall<{ number: string }>("chain_getHeader", [hash], 12);
  return { number: parseInt(header.number, 16), hash };
}
