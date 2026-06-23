# DFD SVG 강화 계획서

> **목적**: 현재 DA별 2장 SVG(Write/Read)가 원본 DFD 데이터 대비 지나치게 단순화됨.
> 각 DA별로 원본 richness를 최대한 복원하되, 3~4장 이내로 유지.
> 상단 여백 최소화.

---

## 공통 사항

### 상단 여백 축소
- 현재: 모든 SVG에서 title `y=38.8`, 첫 노드 `y≈270~290` → **~230px 여백**
- 목표: title `y=28`, 첫 노드 `y≈140` → **~110px 여백** (50% 감소)
- 방법: `gen-excalidraw-dfd.mjs`에서 `PADDING_TOP` 상수 도입, 전체 y 좌표를 `−130` shift
- excalidraw-to-svg.mjs의 viewBox 계산은 element 기반이므로 자동 대응

### 추가 다이어그램 규칙
- DA별 최대 4장 (현재 2장 → 3~4장으로 확장)
- `DfdDiagramId` 유니온에 새 ID 추가 (e.g. `"ethereum-l1"`, `"celestia-consensus"`)
- `StaticDfd.tsx`의 `DFD_DIAGRAMS` 테이블에 탭 추가
- 새 다이어그램은 원본 DFD의 L1/L2 레벨 중 **가장 정보 밀도가 높은** 것 기준

### 색상 규칙 (Trust Boundary)
기존 Excalidraw 색상 팔레트 유지:
- 내부: `#333` (기본)
- TB crossing: 빨강/주황/보라/초록 (DA별 EDGE_COLOR_MAP 참조)
- 화살표에 TB 색상 적용 → 시각적으로 trust boundary 표현

---

## DA별 분석 & 계획

---

### 1. EigenDA (기존 2장 — 변경 없음)

| | 원본 | 현재 SVG |
|--|------|---------|
| 다이어그램 | 5개 (L0, L1 TB, L2 Controller, L2 Proxy Write, L2 Proxy Read) | 2개 (dispersal, retrieval) |
| 노드 | 50개 (16 external, 12 process, 22 datastore) | ~25 tspans |
| 엣지 | 76개 | ~18 steps |
| Trust Boundaries | 5개 (TB0, TB1, TB2, TB3, TB-D) | 없음 (색상으로 간접 표현) |

**결정: 변경 없음.** EigenDA SVG는 이미 최초 제작되어 안정적으로 동작 중.
dispersal 12steps + retrieval 6steps = 18 threats 모두 매핑됨.
상단 여백만 축소.

**변경 항목:**
- [ ] 상단 여백 축소 (y −130 shift)

---

### 2. EthereumDA (현재 2장 → **3장**으로 확장)

| | 원본 | 현재 SVG |
|--|------|---------|
| 다이어그램 | 3개 (L0 Context, L1 TB, L2 EL) | 2개 (write, read) |
| 노드 | 18개 (P1-P7 + DS1 + EE1-EE2) | 14 tspans |
| 엣지 | 19개 | 11 steps |
| Trust Boundaries | 4개 (TB-1~TB-4) | 없음 |

**분석:**
- **Write SVG**: L2 Rollup → Blobpool → Engine API → CL Builder → PeerDAS → KZG → Blob Storage (7 노드, 6 steps)
  - 누락: TB 색상, Billy DB(datastore), fee validation 흐름
  - 충분: 핵심 write path는 잘 표현됨
- **Read SVG**: Validators → PeerDAS → DA Checker → Reconstruction → Blob Storage → L2 Consumer (6 노드, 5 steps)
  - 누락: KZG verify_cell_kzg 피드백 루프, cross-client (LH↔Prysm) 차이
  - 충분: 핵심 read path는 잘 표현됨
- **L1 Trust Boundaries**: P1-P7 + DS1 + TB1-TB4 = 원본에서 가장 정보 밀도 높음
  - TB 경계선 4개가 한 눈에 보여야 threat context 이해 가능
  - **이 다이어그램 추가 필요**

**계획: 3장**
1. `ethereum-write` (기존) — 상단 여백 축소만
2. `ethereum-read` (기존) — 상단 여백 축소만
3. **`ethereum-l1` (신규)** — L1 Trust Boundaries 다이어그램
   - 노드: P1(Blobpool), P2(Engine API), P3(CL Builder), P4(KZG), P5(PeerDAS), P6(DA Checker), P7(Reconstruction), DS1(Blob Storage), EE1(User/L2), EE2(Beacon Chain)
   - TB 경계선 4개를 색상 dashed-rect로 표현
   - 엣지 10개, TB crossing 색상 적용
   - Tab label: "L1" / "Trust Boundaries"

**DfdDiagramId 추가**: `"ethereum-l1"`
**파일**: `dfd/ethereum-l1.excalidraw` → `public/dfd/ethereum-l1.svg`

**dfd-image-map.ts 변경**:
- `DFD_IMAGE_SRC`에 `"ethereum-l1"` 추가
- ETH threat → L1 diagram 매핑: P1~P7 노드명으로 `node` highlight
- StaticDfd DFD_DIAGRAMS에 3번째 탭 추가

---

### 3. Celestia (현재 2장 → **4장**으로 확장)

| | 원본 | 현재 SVG |
|--|------|---------|
| 다이어그램 | 5개 (L1 TB, consensus, bridge, light, blobstream) | 2개 (write, read) |
| 노드 | 57개 | 17 tspans |
| 엣지 | 61개 | 12 steps |
| Trust Boundaries | 4개 (TB0, TB1, TB2, Ethereum L1) | 없음 |

**분석:**
- **Write SVG**: Rollup → Mempool → Validators → Blobstream → SP1 Prover → Ethereum L1 + EDS Store + Guardian (8 노드, 7 steps)
  - 누락: Consensus 내부 (Proposer Selection, PrepareProposal, ProcessProposal, Prevote, Precommit, Commit, Propagation) — 원본 11노드 12엣지가 1개 "Validators"로 압축
  - 누락: Blobstream 내부 (Operator Daemon, Range Calculator, Header Fetcher, SP1 Proof Generator, Tx Relayer, Verifier, Guardian) — 원본 11노드 12엣지가 "Blobstream" + "SP1 Prover"로 압축
  - 누락: Bridge Node 내부 전체 (Block Fetcher, Listener, EDS Constructor, Shrex/Bitswap, Header Publisher 등)
- **Read SVG**: Bridge Node → Light Node → DAS → Sample Verifier → EDS Store → Consumer (6 노드, 5 steps)
  - 누락: Light Node 내부 (Header Syncer, Header Validator, DAS Coordinator, DAS Worker ×16, Cascade Getter, Peer Manager, Sample Verifier) — 원본 10노드 10엣지
  - 누락: Bridge 서빙 메커니즘 (Shrex/Bitswap)
  - ⚠ 가장 critical한 누락: **Light node는 Bridge에서만 샘플링** 한다는 점이 불분명

**계획: 4장**
1. `celestia-write` (기존) — 상단 여백 축소만
2. `celestia-read` (기존) — 상단 여백 축소만
3. **`celestia-consensus` (신규)** — L2 Consensus 내부
   - CometBFT pipeline: User → Mempool/CheckTx → TxPool → ProposerSelection → PrepareProposal(Square+EDS+DAH) → ProcessProposal → Prevote → Precommit → Commit/Finalize → BlockPropagation → Bridge Node
   - 노드 12개, 엣지 11개
   - 핵심: "PrepareProposal"에서 EDS+DAH가 만들어지는 것, ProcessProposal에서 재검증
   - Tab label: "L2" / "Consensus"
4. **`celestia-bridge` (신규)** — L2 Bridge Node 내부
   - celestia-core → Block Fetcher → Listener/Orchestrator → EDS Constructor(rsmt2d) → Shrex/Bitswap Server → Header Publisher → Light Node / Consumer
   - 노드 11개, 엣지 12개
   - 핵심: Bridge가 유일한 cell source, Light는 bitswap client-only
   - Tab label: "L2" / "Bridge Node"

> Blobstream L2 다이어그램은 write SVG에서 충분히 커버 (operator → prover → contract → guardian).
> Light Node 내부는 read SVG + bridge 다이어그램의 서빙 파트로 충분.

**DfdDiagramId 추가**: `"celestia-consensus"`, `"celestia-bridge"`
**파일**: `dfd/celestia-consensus.excalidraw`, `dfd/celestia-bridge.excalidraw`

**dfd-image-map.ts 변경**:
- `DFD_IMAGE_SRC`에 2개 추가
- `CELESTIA_DFD_IMAGE_REFS` 확장: consensus/bridge 관련 SID → 새 diagram 매핑
- StaticDfd DFD_DIAGRAMS celestia 항목에 탭 2개 추가

---

### 4. Avail (현재 2장 → **4장**으로 확장)

| | 원본 | 현재 SVG |
|--|------|---------|
| 다이어그램 | 5개 (L1 TB, validator, consensus, light, vectorx) | 2개 (write, read) |
| 노드 | 55개 | 19 tspans |
| 엣지 | 59개 | 15 steps |
| Trust Boundaries | 3개 (TB0, TB3, TB4-TB5) | 없음 |

**분석:**
- **Write SVG**: L2 Batcher → Mempool → BABE → Erasure+KZG → GRANDPA → Chain State → VectorX Relayer → SP1 Prover → Ethereum L1 + Guardian (10 노드, 9 steps)
  - 비교적 잘 커버됨! Validator/Consensus 핵심 흐름이 한 장에 들어감
  - 누락: Validator 내부 세부 (Tx Pool, NPoS Validator Set) — 중요도 낮음
  - 누락: VectorX 내부 세부 (RpcDataFetcher, HeaderRangePlanner, SP1InputBuilder 등) — guardian 이미 포함
- **Read SVG**: Full Node → Light Client → Sample Planner → DHT/RPC Fetch → KZG Verifier → Confidence → L2 Contract (7 노드, 6 steps)
  - 핵심 DAS 흐름 잘 표현
  - 누락: DHT re-share, DHT hit ≈ 0% 현실, Header Validator, Confidence Store 등
- **L1 Trust Boundaries**: TB0(L2→Mempool), TB3(DAS Network), TB4-5(VectorX→Ethereum) 한 눈 파악 필요
  - 원본 L1은 12노드, 14엣지, 3 TB — 정보 밀도 높음
- **Light Client 내부**: 원본 12노드 13엣지 — DHT→RPC fallback이 핵심이나 현재 SVG로 충분

**계획: 4장**
1. `avail-write` (기존) — 상단 여백 축소만
2. `avail-read` (기존) — 상단 여백 축소만
3. **`avail-l1` (신규)** — L1 Trust Boundaries 다이어그램
   - 노드: L2 Rollup, Validator Full Node, Light Client, VectorX Relayer, SP1 Prover, Guardian, EDS+KZG, Chain State, DHT P2P, SP1Vector Contract, L2 Smart Contract
   - TB 경계선 3개 (TB0, TB3, TB4-5) 색상 dashed-rect
   - 엣지 14개, TB crossing 색상
   - Tab label: "L1" / "Trust Boundaries"
4. **`avail-light` (신규)** — L2 Light Client DAS 내부
   - Full Node → Header Listener → Header Validator → Sample Planner → DHT Fetch(Kademlia) → RPC Fallback → KZG Verifier → Confidence Calculator → DHT Re-share
   - 노드 11개, 엣지 13개
   - ⚠ 핵심 표현: "DHT hit ≈ 0%, Full Node RPC 사실상 유일" 주석
   - Tab label: "L2" / "Light Client"

**DfdDiagramId 추가**: `"avail-l1"`, `"avail-light"`
**파일**: `dfd/avail-l1.excalidraw`, `dfd/avail-light.excalidraw`

**dfd-image-map.ts 변경**:
- `DFD_IMAGE_SRC`에 2개 추가
- `AVAIL_DFD_IMAGE_REFS` 확장: L1/light 관련 SID 매핑
- StaticDfd DFD_DIAGRAMS avail 항목에 탭 2개 추가

---

## 총 변경 요약

| DA | 현재 | 계획 | 신규 다이어그램 |
|----|------|------|---------------|
| EigenDA | 2장 | 2장 (여백만) | — |
| Ethereum | 2장 | **3장** | `ethereum-l1` |
| Celestia | 2장 | **4장** | `celestia-consensus`, `celestia-bridge` |
| Avail | 2장 | **4장** | `avail-l1`, `avail-light` |
| **합계** | 8장 | **13장** | **+5장 신규** |

---

## 작업 순서

### Phase 1: 상단 여백 축소 (기존 8장)
1. `gen-excalidraw-dfd.mjs` — `PADDING_TOP` 상수 도입, 모든 함수에서 y-offset 적용
2. 기존 6개 excalidraw 재생성 (EigenDA 2장은 DO NOT TOUCH)
3. `excalidraw-to-svg.mjs` 실행하여 SVG 갱신
4. 브라우저에서 여백 확인

### Phase 2: 신규 다이어그램 Excalidraw 생성 (5장)
순서: ethereum-l1 → celestia-consensus → celestia-bridge → avail-l1 → avail-light

각 다이어그램별:
1. `gen-excalidraw-dfd.mjs`에 생성 함수 추가
2. excalidraw JSON 생성
3. `excalidraw-to-svg.mjs`로 SVG 변환
4. tspan 텍스트 확인 (하이라이트 매칭용)

### Phase 3: 코드 연결
1. `lib/dfd-image-map.ts` — DfdDiagramId 유니온 확장, DFD_IMAGE_SRC 추가, *_DFD_IMAGE_REFS 확장
2. `components/dfd/StaticDfd.tsx` — DFD_DIAGRAMS에 새 탭 추가
3. `dfd/DIAGRAM-INDEX.md` 업데이트

### Phase 4: 검증
1. `npx tsc --noEmit`
2. 각 DA Threat 탭에서:
   - 신규 다이어그램 탭 전환 확인
   - step/node 칩 클릭 → 하이라이트 동작 확인
   - 상단 여백 축소 확인

---

## 리스크 & 주의사항

1. **EigenDA SVG 건드리지 말 것** — 이미 안정적으로 동작 중
2. **Excalidraw 수동 편집 가능성** — gen 스크립트로 생성 후, 노드 위치 미세 조정이 필요할 수 있음. 그 경우 excalidraw.com에서 열어 수동 조정 → 재저장
3. **tspan 텍스트 정확 매칭** — 노드명은 DIAGRAM-INDEX.md와 반드시 일치해야 하이라이트 작동
4. **StaticDfd 탭 수 증가** — 4탭까지는 현재 CSS `.dfdTopTabs` 레이아웃으로 문제 없음. 확인 필요
5. **SVG 파일 크기** — 평균 50KB. 5장 추가해도 총 250KB 추가 = 무시 가능
