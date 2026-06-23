# DFD 손그림 전환 — Work AI 작업 지시서 (4 DA 전체)

> 이 문서 = 작업 지시. 다이어그램별 노드명/단계번호 데이터 = `dfd/DIAGRAM-INDEX.md`.
> 이 세션에서 **8장 SVG(4 DA × Write/Read) 생성 완료**. 남은 건 프론트 배선(아래 TODO).

---

## 0. 목표
각 DA 상세페이지(`/da/{da}`)의 **인터랙티브 DFD를, 손그림 정적 SVG로 교체**하고,
**위협카드(ThreatCard)의 BVSS 링크 옆에 "이 위협이 어느 그림 몇 번 단계/노드인지" 칩**을 달아
클릭 시 해당 SVG로 이동 + 글자 펄스 하이라이트되게 한다. (EigenDA에 이미 동작 — 이걸 3개 DA로 확장)

---

## 1. 이미 완료된 것 (이 세션 산출물)

### SVG 8장 — `public/dfd/`
```
eigenda-dispersal.svg  eigenda-retrieval.svg     ← 기존(건드리지 말 것, DFD_STEP_POS 측정 완료됨)
ethereum-write.svg     ethereum-read.svg         ← 신규
celestia-write.svg     celestia-read.svg         ← 신규
avail-write.svg        avail-read.svg            ← 신규
```
- 손그림(rough.js) · Write/Read 분류 통일 · 도형/색 규칙 동일
  (외부=각진사각[파랑] · 프로세스=타원[초록] · 데이터스토어=노란타원 · 온체인=보라다이아 · 거버넌스=분홍 · validator/operator=쌓인박스)
- 라벨은 화살표 선 밖으로 띄움 · 단계 ①②… 인덱스 · 겹침 0 검증 완료

### 편집 소스 / 생성기
```
dfd/*.excalidraw                     ← 8장 편집 소스
scripts/gen-excalidraw-dfd.mjs       ← 레이아웃 정의(8함수) → .excalidraw
scripts/excalidraw-to-svg.mjs        ← .excalidraw → 손그림 SVG (제네릭)
```
재생성: `node scripts/gen-excalidraw-dfd.mjs` → `node scripts/excalidraw-to-svg.mjs dfd/<id>.excalidraw public/dfd/<id>.svg`

### 데이터/컴포넌트 (현 상태)
```
lib/dfd-image-map.ts        ← EigenDA만 매핑 완료(+ DFD_STEP_POS). 3개 DA 추가 필요.
components/dfd/EigendaDfd.tsx ← EigenDA 전용 정적 DFD 뷰어(하이라이트 로직 포함). 일반화 필요.
```

---

## 2. UI/UX 계약 (SVG ↔ 컴포넌트 — 반드시 지켜짐)
`EigendaDfd.tsx`가 하이라이트할 때:
- **step** → SVG `<tspan>`이 circled glyph(`①②③…`)로 **시작**하는 걸 찾음
- **node** → `<tspan>` 한 줄이 노드명과 **정확히 일치**하는 걸 찾음 (멀티라인은 첫 줄)

→ 그래서 `dfd-image-map.ts`의 `step`/`node` 값은 **`dfd/DIAGRAM-INDEX.md`의 노드명·단계번호와 글자까지 동일**해야 함. (이게 깨지면 하이라이트 무동작)

---

## 3. TODO (작업 순서)

### ① `DfdDiagramId` 유니온 + `DFD_IMAGE_SRC` 확장
`lib/dfd-image-map.ts` — `DIAGRAM-INDEX.md`의 블록 그대로 복붙:
```ts
export type DfdDiagramId =
  | "dispersal" | "retrieval"
  | "ethereum-write" | "ethereum-read"
  | "celestia-write" | "celestia-read"
  | "avail-write" | "avail-read";
```
`DFD_IMAGE_SRC`에 6개 경로 추가 (INDEX 참조).

### ② `dfd-image-map.ts`에 3개 DA 매핑 추가
`CELESTIA / ETHEREUM / AVAIL_DFD_IMAGE_REFS` 작성:
- 각 DA의 위협 JSON(`lib/data/{da}-threats.json`)의 SID 전부를 순회
  (개수: Celestia 19 · Ethereum 11 · Avail 14 — 실제 SID는 JSON에서 읽을 것)
- 위협이 **흐름 단계**면 `{ diagram, step }`, **정적 엔티티**(집중·SPOF·거버넌스 등)면 `{ diagram, node }`
- `diagram`/`step`/`node` 값은 **DIAGRAM-INDEX.md 그대로** 사용
- `dfdImageRef()`에 da 분기 3줄 추가 (celestia/ethereum/avail)
- 판단 기준: 위협 description/target을 읽고 가장 가까운 노드 또는 단계를 고름.
  Write 경로 위협(제출·합의·인코딩·브리지) → `{da}-write`, Read 경로 위협(샘플링·검증·검색) → `{da}-read`.

### ③ `EigendaDfd.tsx` → 제네릭 `StaticDfd.tsx`
현재 하드코딩: `DIAGRAMS` 배열(dispersal/retrieval) + `diagram === "dispersal" ? 0 : 1`.
- `DIAGRAMS`를 da별 테이블로 분리(예: `DFD_DIAGRAMS: Record<da, {id,level,title,subtitle,src}[]>`)
- 탭 인덱스 결정을 하드코딩(`?0:1`) 대신 `findIndex(d => d.id === highlight.diagram)`로 변경
- props에 `da` 추가

### ④ `ThreatCatalog.tsx` + `DAPageTabs.tsx` 4-DA 분기
- ThreatCatalog: `da==="eigenda" ? <EigendaDfd/> : dfd` → `["eigenda","celestia","ethereum","avail"].includes(da) ? <StaticDfd da={da} .../> : dfd`
- DAPageTabs `buildDfdContent()`: 4개 DA 모두 정적 SVG로 가면 `null` 반환(ThreatCatalog 내부 렌더). **단, DFD 탭의 기존 인터랙티브 DfdViewer를 유지할지 결정** — Threat 탭에서만 static 칩 하이라이트 쓰고, 별도 DFD 탭은 남겨도 됨.

### ⑤ `DFD_STEP_POS` 좌표 측정 (펄스 오버레이용)
6개 신규 SVG를 브라우저에서 열어 각 step 텍스트의 **% 위치**를 측정해 `DFD_STEP_POS`에 추가.
(EigenDA dispersal/retrieval은 이미 측정돼 있음 — 건드리지 말 것.)

### ⑥ CSS
`.dfdHighlight` 펄스는 이미 제네릭 — 수정 불필요.

---

## 4. 의존성/리스크 체크
| 리스크 | 대응 |
|---|---|
| 노드명 불일치 → 하이라이트 무동작 | `dfd-image-map`의 node 값을 DIAGRAM-INDEX와 **글자 동일**하게 |
| Celestia `scoreMode="severity"` | ThreatCard는 scoreMode-agnostic → 문제 없음 |
| Celestia/Avail은 `L1_NODE_THREATS` 없음 | 구 `dfd-threat-map.ts`의 `sidToNodes()`는 빈 결과(정상). 신규는 `dfd-image-map` 사용 |
| EigenDA SVG/좌표 | **재생성 금지** (DFD_STEP_POS 측정 보존) |
| `<img>` 폰트 | 인라인 SVG라 OK. 단 외부 웹폰트(@import)는 시스템 폴백될 수 있음 |
| roughjs devDependency | 이미 추가됨(SVG 재생성에만 필요, 런타임 무관) |

## 5. 검증
- `npx tsc --noEmit` (타입)
- `/da/{celestia,ethereum,avail}` Threat 탭 → 위협카드 DFD 칩 클릭 → 올바른 SVG 탭 전환 + 해당 글자 펄스 확인
- 각 DA 위협 SID 전부가 매핑됐는지 (개수 일치)

## 6. 그림 수정이 필요하면 (work AI는 보통 불필요)
`scripts/gen-excalidraw-dfd.mjs`의 해당 함수(`celestiaWrite` 등)에서 노드/라벨 수정 → 재생성·재변환.
노드명을 바꾸면 `dfd-image-map.ts`의 node 값도 같이 바꿀 것.

## 7. 미정 (사용자 확인)
- DFD 탭(인터랙티브 DfdViewer)을 4개 DA 모두 제거하고 Threat 탭 static만 둘지, DFD 탭은 유지할지
- 압축 수준/노드명 최종 컨펌 (한번 고정되면 SVG+매핑 동시 수정해야 함)
