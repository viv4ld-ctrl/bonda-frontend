# DFD 정적 SVG — 전체 인덱스 (4 DA × 2~4 diagrams = 13 total)

work AI 참고용. 각 다이어그램의 **diagram id / SVG 경로 / 노드명(매칭키) / 단계번호**.
- node 하이라이트 = `<tspan>` 첫 줄이 아래 **노드명과 정확히 일치**해야 함
- step 하이라이트 = `<tspan>`이 ①②③… 으로 시작
- 재생성: `node scripts/gen-excalidraw-dfd.mjs` → `node scripts/excalidraw-to-svg.mjs dfd/<id>.excalidraw public/dfd/<id>.svg`

## DfdDiagramId 유니온
```ts
export type DfdDiagramId =
  | "dispersal" | "retrieval"
  | "ethereum-write" | "ethereum-read" | "ethereum-l1"
  | "celestia-write" | "celestia-read" | "celestia-consensus" | "celestia-bridge"
  | "avail-write" | "avail-read" | "avail-l1" | "avail-light";
```

## DFD_IMAGE_SRC
```ts
{
  "dispersal": "/dfd/eigenda-dispersal.svg",
  "retrieval": "/dfd/eigenda-retrieval.svg",
  "ethereum-write": "/dfd/ethereum-write.svg",
  "ethereum-read":  "/dfd/ethereum-read.svg",
  "ethereum-l1":    "/dfd/ethereum-l1.svg",
  "celestia-write": "/dfd/celestia-write.svg",
  "celestia-read":  "/dfd/celestia-read.svg",
  "celestia-consensus": "/dfd/celestia-consensus.svg",
  "celestia-bridge":    "/dfd/celestia-bridge.svg",
  "avail-write":    "/dfd/avail-write.svg",
  "avail-read":     "/dfd/avail-read.svg",
  "avail-l1":       "/dfd/avail-l1.svg",
  "avail-light":    "/dfd/avail-light.svg",
}
```

---

## EigenDA (2 diagrams — DO NOT MODIFY)
**dispersal** (`/dfd/eigenda-dispersal.svg`)
- 노드: `Rollup` `Proxy` `Disperser` `Controller` `Operators` `Encoder` `Store` `CertVerifier` `Governance` `Ethereum L1`
- 단계: ①payload ②disperse ③store-blob ④dispatch ⑤encode ⑥chunks ⑦store-req ⑧BLS-sig ⑨attest ⑩checkDACert ⑪DACert ⑫gov

**retrieval** (`/dfd/eigenda-retrieval.svg`)
- 노드: `Rollup`(Validator) `Proxy` `CertVerifier` `Secondary`(Cache) `Relay` `Operators`
- 단계: ①cert-URL ②checkDACert ③cache ④GetBlob ⑤fallback ⑥payload

## Ethereum (3 diagrams)
**ethereum-write** (`/dfd/ethereum-write.svg`) — EL blob inclusion
- 노드: `L2 Rollup` `Blobpool` `Engine API` `CL Builder` `PeerDAS` `KZG` `Blob Storage`
- 단계: ①blob-tx ②validate ③forward ④KZG-commit ⑤gossip ⑥store

**ethereum-read** (`/dfd/ethereum-read.svg`) — CL PeerDAS / reconstruct
- 노드: `Validators` `PeerDAS` `DA Checker` `Reconstruction` `Blob Storage` `L2 Consumer`
- 단계: ①sample ②DA-check ③rebuild ④read-shards ⑤serve

**ethereum-l1** (`/dfd/ethereum-l1.svg`) — L1 Trust Boundaries (NEW)
- 노드: `User / L2` `Blobpool` `Engine API` `CL Builder` `KZG Library` `PeerDAS` `DA Checker` `Reconstruction` `Blob Storage` `Beacon Chain`
- TB: TB-1(User↔EL, red) TB-2(EL↔CL, blue) TB-3(CL↔Peers, orange) TB-4(CL↔Crypto, purple)
- 엣지 라벨: `Blob TX` `Store` `Valid blobs` `engine_getBlobs` `KZG commit` `Data columns` `Verified cols` `Reconstruct` `verify_cell_kzg` `DA vote`

## Celestia (4 diagrams)
**celestia-write** (`/dfd/celestia-write.svg`) — consensus → Blobstream
- 노드: `Rollup` `Mempool` `Validators` `Blobstream` `SP1 Prover` `Ethereum L1` `EDS Store` `Guardian`
- 단계: ①submit ②CheckTx ③build-EDS ④commit ⑤prove ⑥post ⑦guardian

**celestia-read** (`/dfd/celestia-read.svg`) — Light Node DAS
- 노드: `Bridge Node` `Light Node` `DAS` `Sample Verifier` `EDS Store` `Consumer`
- 단계: ①header ②sample ③shrex ④get-share ⑤serve

**celestia-consensus** (`/dfd/celestia-consensus.svg`) — L2 CometBFT pipeline (NEW)
- 노드: `User / Rollup` `Mempool` `Tx Pool` `Proposer` `PrepareProposal` `ProcessProposal` `Prevote` `Precommit` `Commit` `Block Propagation` `Bridge Node` `Validator Set`
- 엣지 라벨: `BlobTx` `validated tx` `txs` `priority` `Block (square+EDS+DAH)` `accept → prevote` `+2/3 prevotes` `+2/3 precommits` `finalized block` `BlockParts (P2P)`

**celestia-bridge** (`/dfd/celestia-bridge.svg`) — L2 Bridge Node internals (NEW)
- 노드: `celestia-core` `Block Fetcher` `Listener` `EDS Constructor` `Shrex Server` `Bitswap Server` `Header Publisher` `ShrexSub Publisher` `EDS File Store` `LRU Cache` `Light Node` `Rollup Consumer`
- 엣지 라벨: `Raw block+header` `Header+Commit +Data+ValSet` `raw txs` `shares+proofs` `EDS` `DataHash notify` `PutODSQ4()` `ExtendedHeader` `samples` `blocks` `Blob+NMT proof`

## Avail (4 diagrams)
**avail-write** (`/dfd/avail-write.svg`) — consensus → VectorX
- 노드: `L2 Batcher` `Mempool` `BABE` `Erasure + KZG` `GRANDPA` `Chain State` `VectorX Relayer` `SP1 Prover` `Ethereum L1` `Guardian`
- 단계: ①submit ②appId ③build ④encode ⑤finalize ⑥read ⑦prove ⑧post ⑨guardian

**avail-read** (`/dfd/avail-read.svg`) — Light Client DAS
- 노드: `Full Node` `Light Client` `Sample Planner` `DHT/RPC Fetch` `KZG Verifier` `Confidence` `L2 Contract`
- 단계: ①header ②plan ③fetch ④verify ⑤store ⑥bridge

**avail-l1** (`/dfd/avail-l1.svg`) — L1 Trust Boundaries (NEW)
- 노드: `L2 Rollup` `Validator` `Light Client` `EDS + KZG` `Chain State` `DHT P2P` `VectorX Relayer` `SP1 Prover` `SP1Vector Contract` `L2 Smart Contract` `Guardian`
- TB: TB0(L2→Mempool, orange) TB3(DAS Network, green) TB4-5(VectorX→Ethereum, purple)
- 엣지 라벨: `submitData` `Finalized block` `EDS+KZG commit` `kate_queryProof` `Cell+KZG proof` `DHT re-share` `Data retrieval` `Headers+data roots` `SP1 prove request` `PLONK proof` `commitHeaderRange()` `verifyAttestation()` `upgrade/freeze`

**avail-light** (`/dfd/avail-light.svg`) — L2 Light Client DAS internals (NEW)
- 노드: `Full Node` `DHT P2P` `Finalized Header Listener` `Header Validator` `Header Store` `Sample Planner` `DHT Fetch` `RPC Fallback Fetch` `KZG Proof Verifier` `Confidence Calculator` `DHT Re-share` `Confidence Store`
- 엣지 라벨: `Finalized headers (WS)` `Raw header` `Validated header` `Height queue` `Random cell coords` `Kademlia GET` `DHT miss→fallback` `kate_queryProof (RPC)` `Cell+proof` `Verified cell count` `Confidence %` `Re-share to DHT`
