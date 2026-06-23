// Generate hand-drawn (Excalidraw) DFD diagrams for the EigenDA architecture.
// Output: dfd/*.excalidraw  — open at https://excalidraw.com or a GitBook
// Excalidraw block. Excalidraw renders everything in the sketchy "Virgil"
// hand-drawn style automatically.
//
// Run:  node scripts/gen-excalidraw-dfd.mjs
//
// Design goal: L2Beat / paymaster-docs vibe — chunky, casual, readable at a
// glance. Entity *type* is encoded by SHAPE, not just colour:
//   external entity  → sharp rectangle
//   process          → ellipse  (classic DFD process)
//   on-chain contract→ diamond
//   operator set     → stacked rectangles ("many of them")
//   datastore        → cylinder (minis only)
// Arrows stop at each shape's boundary (edge-intersection), never the centre.
import { writeFileSync, mkdirSync } from "node:fs";

// ── Excalidraw palette (flat fills + roughness = clean-but-sketchy) ──
const C = {
  rollup: "#a5d8ff", // blue   — rollup / external client
  proc: "#b2f2bb",   // green  — EigenDA process
  store: "#ffec99",  // yellow — datastore
  chain: "#d0bfff",  // violet — on-chain
  gov: "#ffc9c9",    // pink   — governance
};

let seq = 1;
const nid = (p) => `${p}-${seq++}`;

const base = (over) => ({
  angle: 0,
  strokeColor: "#1e1e1e",
  backgroundColor: "transparent",
  fillStyle: "solid",
  strokeWidth: 2,
  strokeStyle: "solid",
  roughness: 1, // 0=clean, 1=sketchy, 2=very rough
  opacity: 100,
  groupIds: [],
  frameId: null,
  roundness: null,
  seed: Math.floor(Math.random() * 1e9),
  version: 1,
  versionNonce: Math.floor(Math.random() * 1e9),
  isDeleted: false,
  boundElements: [],
  updated: 1,
  link: null,
  locked: false,
  ...over,
});

// ── core shape: a container (rect/ellipse/diamond) + centred Virgil label ──
function shape(els, id, type, x, y, w, h, text, bg, opts = {}) {
  const textId = nid("t");
  els.push(
    base({
      id,
      type,
      x,
      y,
      width: w,
      height: h,
      backgroundColor: bg,
      strokeWidth: opts.strokeWidth ?? 2,
      // only plain rectangles get rounded corners; sharp rect / ellipse /
      // diamond keep their defining silhouette.
      roundness: opts.rounded ? { type: 3 } : null,
      boundElements: [{ type: "text", id: textId }],
    }),
  );
  els.push(
    base({
      id: textId,
      type: "text",
      x: x + 8,
      y: y + h / 2 - 12,
      width: w - 16,
      height: 24,
      strokeColor: "#1e1e1e",
      fontSize: opts.fontSize ?? 16,
      fontFamily: 1, // Virgil (hand-drawn)
      text,
      textAlign: "center",
      verticalAlign: "middle",
      containerId: id,
      originalText: text,
      lineHeight: 1.25,
    }),
  );
  return { id, x, y, w, h, type };
}

// entity-type constructors
const ext = (els, id, x, y, w, h, t, bg) =>
  shape(els, id, "rectangle", x, y, w, h, t, bg); // sharp rect
const proc = (els, id, x, y, w, h, t) =>
  shape(els, id, "ellipse", x, y, w, h, t, C.proc); // ellipse
const chain = (els, id, x, y, w, h, t) =>
  shape(els, id, "diamond", x, y, w, h, t, C.chain); // diamond
const dstore = (els, id, x, y, w, h, t) =>
  shape(els, id, "ellipse", x, y, w, h, t, C.store); // datastore (flat ellipse)

// operator SET — two offset rects behind a front rect ("many operators")
function opSet(els, id, x, y, w, h, t) {
  for (let i = 2; i >= 1; i--) {
    els.push(
      base({
        id: nid("stack"),
        type: "rectangle",
        x: x + i * 9,
        y: y + i * 9,
        width: w,
        height: h,
        backgroundColor: C.proc,
        roundness: { type: 3 },
      }),
    );
  }
  return shape(els, id, "rectangle", x, y, w, h, t, C.proc, { rounded: true });
}

// ── arrow routing: stop at each shape's boundary, not its centre ──
const cx = (b) => b.x + b.w / 2;
const cy = (b) => b.y + b.h / 2;

// point on box boundary along the line toward (tx,ty), pushed out by `gap`.
function edgePoint(b, tx, ty, gap) {
  const px = cx(b);
  const py = cy(b);
  const dx = tx - px;
  const dy = ty - py;
  if (dx === 0 && dy === 0) return { x: px, y: py };
  const hw = b.w / 2 + gap;
  const hh = b.h / 2 + gap;
  const sx = dx !== 0 ? hw / Math.abs(dx) : Infinity;
  const sy = dy !== 0 ? hh / Math.abs(dy) : Infinity;
  const s = Math.min(sx, sy);
  return { x: px + dx * s, y: py + dy * s };
}

function arrow(els, from, to, label, opts = {}) {
  const gap = 4;
  let s = edgePoint(from, cx(to), cy(to), gap);
  let e = edgePoint(to, cx(from), cy(from), gap);
  // perpendicular offset — separates the two arrows of a bidirectional pair
  // (A→B offsets one way, B→A the other, since direction reverses).
  const off = opts.offset ?? 0;
  if (off) {
    const dx = e.x - s.x;
    const dy = e.y - s.y;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len;
    const py = dx / len;
    s = { x: s.x + px * off, y: s.y + py * off };
    e = { x: e.x + px * off, y: e.y + py * off };
  }
  els.push(
    base({
      id: nid("a"),
      type: "arrow",
      x: s.x,
      y: s.y,
      width: e.x - s.x,
      height: e.y - s.y,
      strokeColor: opts.color ?? "#343a40",
      strokeStyle: opts.dashed ? "dashed" : "solid",
      roundness: { type: 2 },
      points: [
        [0, 0],
        [e.x - s.x, e.y - s.y],
      ],
      startBinding: { elementId: from.id, focus: 0, gap },
      endBinding: { elementId: to.id, focus: 0, gap },
      lastCommittedPoint: null,
      startArrowhead: null,
      endArrowhead: "arrow",
    }),
  );
  if (label) {
    // float the label OFF the arrow line: offset along the perpendicular,
    // flipped to sit on the upper side so text never lies on the stroke.
    const mx = (s.x + e.x) / 2;
    const my = (s.y + e.y) / 2;
    const dx = e.x - s.x;
    const dy = e.y - s.y;
    const len = Math.hypot(dx, dy) || 1;
    let px = -dy / len;
    let py = dx / len;
    if (py > 0) { px = -px; py = -py; } // keep label above the line
    const loff = 17;
    const w = label.length * 7;
    els.push(
      base({
        id: nid("l"),
        type: "text",
        x: mx + px * loff - w / 2,
        y: my + py * loff - 9,
        width: w,
        height: 18,
        strokeColor: opts.color ?? "#495057",
        backgroundColor: "#ffffff",
        fontSize: 12,
        fontFamily: 1,
        text: label,
        textAlign: "center",
        verticalAlign: "middle",
        originalText: label,
        lineHeight: 1.25,
      }),
    );
  }
}

function title(els, x, y, text) {
  els.push(
    base({
      id: nid("title"),
      type: "text",
      x,
      y,
      width: text.length * 12,
      height: 30,
      strokeColor: "#1e1e1e",
      fontSize: 24,
      fontFamily: 1,
      text,
      textAlign: "left",
      verticalAlign: "top",
      originalText: text,
      lineHeight: 1.25,
    }),
  );
}

const scene = (elements) => ({
  type: "excalidraw",
  version: 2,
  source: "bonda-frontend/scripts/gen-excalidraw-dfd.mjs",
  elements,
  appState: { viewBackgroundColor: "#ffffff", gridSize: null },
  files: {},
});

// circled step numbers for arrow labels (threat-map anchors)
const CN = ["", "①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩", "⑪", "⑫", "⑬", "⑭", "⑮"];
const step = (n, t) => `${CN[n]} ${t}`;
const PURPLE = "#7048e8";
const RED = "#e03131";
const ORANGE = "#e67700";
const GREEN = "#2f9e44";

// Y-offset applied to all non-EigenDA diagrams to reduce top whitespace.
// EigenDA diagrams are NOT touched (production-stable).
const DY = -136;

// Trust-boundary dashed rectangle (not a container — no bound text)
function tbRect(els, x, y, w, h, color, label) {
  const rectId = nid("tb");
  els.push(
    base({
      id: rectId,
      type: "rectangle",
      x, y, width: w, height: h,
      strokeColor: color,
      backgroundColor: "transparent",
      strokeWidth: 1.5,
      strokeStyle: "dashed",
      opacity: 60,
      roundness: { type: 3 },
    }),
  );
  // label in top-left corner
  if (label) {
    els.push(
      base({
        id: nid("tbl"),
        type: "text",
        x: x + 6, y: y + 4,
        width: label.length * 7, height: 16,
        strokeColor: color,
        fontSize: 11,
        fontFamily: 1,
        text: label,
        textAlign: "left",
        verticalAlign: "top",
        originalText: label,
        lineHeight: 1.25,
      }),
    );
  }
}

// ───────────────────────────────────────────────────────────────────
// DIAGRAM 1 — Dispersal / Write path (numbered ①..⑭)
// ───────────────────────────────────────────────────────────────────
function dispersal() {
  const e = [];
  title(e, 30, 16, "EigenDA — Dispersal Path");

  // top row (left→right pipeline)
  const rollup = ext(e, "rollup", 30, 250, 150, 64, "Rollup\n(Batcher)", C.rollup);
  const proxy = proc(e, "proxy", 270, 246, 150, 80, "Proxy");
  const disp = proc(e, "disp", 520, 246, 160, 80, "Disperser");
  const ctrl = proc(e, "ctrl", 780, 246, 160, 80, "Controller");
  const ops = opSet(e, "ops", 1040, 242, 165, 74, "Operators\n(DA Nodes)");
  // Encoder sits in the Disperser↔Controller gap (top), Store in the same
  // gap (bottom) — so ⑤ encode / ⑥ chunks are clean vertical arrows that
  // cross no other box.
  const enc = proc(e, "enc", 655, 84, 150, 72, "Encoder");
  // bottom band
  const cert = chain(e, "cert", 235, 448, 185, 96, "CertVerifier");
  const store = dstore(e, "store", 605, 452, 250, 58, "Blob + Metadata\nStore");
  const gov = ext(e, "gov", 30, 500, 160, 62, "Governance\n(Owner / Ejector)", C.gov);
  const eth = ext(e, "eth", 235, 590, 150, 56, "Ethereum L1", C.chain);

  arrow(e, rollup, proxy, step(1, "payload"), { offset: 15 });
  arrow(e, proxy, disp, step(2, "disperse"));
  arrow(e, disp, store, step(3, "store blob"));
  arrow(e, disp, ctrl, step(4, "dispatch"));
  arrow(e, ctrl, enc, step(5, "encode"));
  arrow(e, enc, store, step(6, "chunks"));
  arrow(e, ctrl, ops, step(7, "store-req"), { offset: 15 });
  arrow(e, ops, ctrl, step(8, "BLS sig"), { dashed: true, offset: 15 });
  arrow(e, ctrl, store, step(9, "attest"));
  arrow(e, proxy, cert, step(10, "checkDACert"), { color: PURPLE });
  arrow(e, proxy, rollup, step(11, "DACert"), { dashed: true, offset: 15 });
  arrow(e, gov, cert, step(12, "gov"), { color: RED });
  arrow(e, cert, eth, "", { color: PURPLE });

  return scene(e);
}

// ───────────────────────────────────────────────────────────────────
// DIAGRAM 2 — Retrieval / Read path (numbered ①..⑥)
// ───────────────────────────────────────────────────────────────────
function retrieval() {
  const e = [];
  title(e, 40, 18, "EigenDA — Retrieval Path");

  const val = ext(e, "val", 30, 266, 165, 64, "Rollup\n(Validator)", C.rollup);
  const proxy = proc(e, "proxy", 290, 262, 160, 80, "Proxy");
  const cert = chain(e, "cert", 270, 450, 185, 96, "CertVerifier");
  const cache = dstore(e, "cache", 560, 150, 240, 56, "Secondary\nCache");
  const relay = proc(e, "relay", 560, 440, 150, 78, "Relay");
  const ops = opSet(e, "ops", 850, 440, 160, 74, "Operators\n(fallback)");

  arrow(e, val, proxy, step(1, "cert URL"), { offset: 15 });
  arrow(e, proxy, cert, step(2, "checkDACert"), { color: PURPLE });
  arrow(e, proxy, cache, step(3, "cache"));
  arrow(e, proxy, relay, step(4, "GetBlob·noauth"));
  arrow(e, relay, ops, step(5, "fallback"), { dashed: true });
  arrow(e, proxy, val, step(6, "payload"), { dashed: true, offset: 15 });

  return scene(e);
}

// ───────────────────────────────────────────────────────────────────
// ETHEREUM (EIP-4844 / PeerDAS) — Write (EL) + Read (CL PeerDAS)
// ───────────────────────────────────────────────────────────────────
function ethereumWrite() {
  const e = [];
  const Y = DY; // compact layout
  title(e, 30, 16, "EthereumDA — Write Path (EL blob inclusion)");
  const rollup = ext(e, "rollup", 30, 250+Y, 150, 64, "L2 Rollup\n(Batcher)", C.rollup);
  const blobpool = proc(e, "blobpool", 250, 246+Y, 160, 80, "Blobpool");
  const engine = proc(e, "engine", 490, 246+Y, 160, 80, "Engine API");
  const clbuild = proc(e, "clbuild", 730, 246+Y, 160, 80, "CL Builder");
  const peerdas = proc(e, "peerdas", 970, 246+Y, 160, 80, "PeerDAS");
  const kzg = proc(e, "kzg", 745, 446+Y, 140, 72, "KZG");
  const store = dstore(e, "store", 950, 452+Y, 200, 58, "Blob Storage");
  arrow(e, rollup, blobpool, step(1, "blob tx"));
  arrow(e, blobpool, engine, step(2, "validate"));
  arrow(e, engine, clbuild, step(3, "forward"));
  arrow(e, clbuild, kzg, step(4, "KZG commit"));
  arrow(e, clbuild, peerdas, step(5, "gossip"));
  arrow(e, peerdas, store, step(6, "store"));
  return scene(e);
}

function ethereumRead() {
  const e = [];
  const Y = DY;
  title(e, 30, 16, "EthereumDA — Read Path (CL PeerDAS / reconstruct)");
  const validators = opSet(e, "validators", 30, 248+Y, 165, 74, "Validators");
  const peerdas = proc(e, "peerdas", 290, 246+Y, 160, 80, "PeerDAS");
  const dacheck = proc(e, "dacheck", 530, 246+Y, 160, 80, "DA Checker");
  const reconstruct = proc(e, "reconstruct", 770, 246+Y, 175, 80, "Reconstruction");
  const store = dstore(e, "store", 470, 452+Y, 200, 58, "Blob Storage");
  const consumer = ext(e, "consumer", 790, 452+Y, 165, 64, "L2 Consumer", C.rollup);
  arrow(e, validators, peerdas, step(1, "sample"));
  arrow(e, peerdas, dacheck, step(2, "DA check"));
  arrow(e, dacheck, reconstruct, step(3, "rebuild"));
  arrow(e, store, reconstruct, step(4, "read shards"));
  arrow(e, reconstruct, consumer, step(5, "serve"));
  return scene(e);
}

// ───────────────────────────────────────────────────────────────────
// CELESTIA — Write (submit→consensus→Blobstream) + Read (Light Node DAS)
// ───────────────────────────────────────────────────────────────────
function celestiaWrite() {
  const e = [];
  const Y = DY;
  title(e, 30, 16, "Celestia — Write Path (consensus → Blobstream)");
  const rollup = ext(e, "rollup", 30, 250+Y, 150, 64, "Rollup\n(Sequencer)", C.rollup);
  const mempool = proc(e, "mempool", 250, 246+Y, 150, 80, "Mempool");
  const validators = opSet(e, "validators", 470, 244+Y, 165, 74, "Validators");
  const blobstream = proc(e, "blobstream", 730, 246+Y, 160, 80, "Blobstream");
  const sp1 = proc(e, "sp1", 970, 246+Y, 150, 80, "SP1 Prover");
  const eth = ext(e, "eth", 1190, 250+Y, 150, 64, "Ethereum L1", C.chain);
  const eds = dstore(e, "eds", 430, 452+Y, 220, 58, "EDS Store");
  const guardian = ext(e, "guardian", 1010, 452+Y, 150, 64, "Guardian", C.gov);
  arrow(e, rollup, mempool, step(1, "submit"));
  arrow(e, mempool, validators, step(2, "CheckTx"));
  arrow(e, validators, eds, step(3, "build EDS"));
  arrow(e, validators, blobstream, step(4, "commit"));
  arrow(e, blobstream, sp1, step(5, "prove"));
  arrow(e, sp1, eth, step(6, "post"));
  arrow(e, guardian, eth, step(7, "guardian"), { color: RED });
  return scene(e);
}

function celestiaRead() {
  const e = [];
  const Y = DY;
  title(e, 30, 16, "Celestia — Read Path (Light Node DAS)");
  const bridge = proc(e, "bridge", 30, 246+Y, 160, 80, "Bridge Node");
  const light = proc(e, "light", 270, 246+Y, 150, 80, "Light Node");
  const das = opSet(e, "das", 500, 244+Y, 150, 74, "DAS");
  const verifier = proc(e, "verifier", 730, 246+Y, 170, 80, "Sample Verifier");
  const eds = dstore(e, "eds", 430, 452+Y, 220, 58, "EDS Store");
  const consumer = ext(e, "consumer", 760, 452+Y, 160, 64, "Consumer", C.rollup);
  arrow(e, bridge, light, step(1, "header"));
  arrow(e, light, das, step(2, "sample"));
  arrow(e, das, verifier, step(3, "shrex"));
  arrow(e, eds, das, step(4, "get share"));
  arrow(e, verifier, consumer, step(5, "serve"));
  return scene(e);
}

// ───────────────────────────────────────────────────────────────────
// AVAIL — Write (submit→consensus→VectorX) + Read (Light Client DAS)
// ───────────────────────────────────────────────────────────────────
function availWrite() {
  const e = [];
  const Y = DY;
  title(e, 30, 16, "Avail — Write Path (consensus → VectorX)");
  const batcher = ext(e, "batcher", 30, 250+Y, 150, 64, "L2 Batcher", C.rollup);
  const mempool = proc(e, "mempool", 250, 246+Y, 150, 80, "Mempool");
  const babe = proc(e, "babe", 480, 246+Y, 150, 80, "BABE");
  const erasure = proc(e, "erasure", 710, 246+Y, 165, 80, "Erasure + KZG");
  const grandpa = proc(e, "grandpa", 950, 246+Y, 150, 80, "GRANDPA");
  const chain = dstore(e, "chain", 560, 452+Y, 200, 58, "Chain State");
  const vectorx = proc(e, "vectorx", 840, 440+Y, 165, 80, "VectorX Relayer");
  const sp1 = proc(e, "sp1", 1075, 440+Y, 150, 80, "SP1 Prover");
  const eth = ext(e, "eth", 1275, 448+Y, 150, 64, "Ethereum L1", C.chain);
  const guardian = ext(e, "guardian", 1080, 618+Y, 150, 64, "Guardian", C.gov);
  arrow(e, batcher, mempool, step(1, "submit"));
  arrow(e, mempool, babe, step(2, "appId"));
  arrow(e, babe, erasure, step(3, "build"));
  arrow(e, erasure, grandpa, step(4, "encode"));
  arrow(e, grandpa, chain, step(5, "finalize"));
  arrow(e, chain, vectorx, step(6, "read"));
  arrow(e, vectorx, sp1, step(7, "prove"));
  arrow(e, sp1, eth, step(8, "post"));
  arrow(e, guardian, eth, step(9, "guardian"), { color: RED });
  return scene(e);
}

function availRead() {
  const e = [];
  const Y = DY;
  title(e, 30, 16, "Avail — Read Path (Light Client DAS)");
  const fullnode = ext(e, "fullnode", 30, 250+Y, 150, 64, "Full Node", C.rollup);
  const light = proc(e, "light", 250, 246+Y, 150, 80, "Light Client");
  const planner = proc(e, "planner", 470, 246+Y, 160, 80, "Sample Planner");
  const fetch = proc(e, "fetch", 710, 246+Y, 160, 80, "DHT/RPC Fetch");
  const verifier = proc(e, "verifier", 950, 246+Y, 150, 80, "KZG Verifier");
  const confidence = dstore(e, "confidence", 700, 452+Y, 200, 58, "Confidence");
  const l2c = ext(e, "l2c", 960, 452+Y, 150, 64, "L2 Contract", C.chain);
  arrow(e, fullnode, light, step(1, "header"));
  arrow(e, light, planner, step(2, "plan"));
  arrow(e, planner, fetch, step(3, "fetch"));
  arrow(e, fetch, verifier, step(4, "verify"));
  arrow(e, verifier, confidence, step(5, "store"));
  arrow(e, confidence, l2c, step(6, "bridge"));
  return scene(e);
}

// ───────────────────────────────────────────────────────────────────
// ETHEREUM L1 — Trust Boundaries (P1-P7, 4 TBs)
// ───────────────────────────────────────────────────────────────────
function ethereumL1() {
  const e = [];
  const Y = 50; // push content below title
  title(e, 30, 16, "EthereumDA — L1 Trust Boundaries (Fulu)");
  // Compact layout: top row at y=70, bottom row at y=280
  const ee1 = ext(e, "ee1", 20, 130+Y, 140, 60, "User / L2", C.rollup);
  const p1 = proc(e, "p1", 230, 110+Y, 150, 80, "Blobpool");
  const p2 = proc(e, "p2", 450, 60+Y, 150, 80, "Engine API");
  const p3 = proc(e, "p3", 450, 210+Y, 150, 80, "CL Builder");
  const p4 = proc(e, "p4", 680, 60+Y, 150, 80, "KZG Library");
  const p5 = proc(e, "p5", 680, 210+Y, 155, 80, "PeerDAS");
  const p6 = proc(e, "p6", 910, 60+Y, 150, 80, "DA Checker");
  const p7 = proc(e, "p7", 910, 210+Y, 165, 80, "Reconstruction");
  const ds1 = dstore(e, "ds1", 230, 280+Y, 150, 50, "Blob Storage");
  const ee2 = ext(e, "ee2", 1130, 130+Y, 155, 60, "Beacon Chain", C.chain);
  // Trust boundary boxes
  tbRect(e, 200, 85+Y, 200, 260, "#FF0000", "TB-1: User↔EL");
  tbRect(e, 420, 35+Y, 220, 280, "#0066CC", "TB-2: EL↔CL");
  tbRect(e, 650, 185+Y, 220, 130, "#FF8C00", "TB-3: CL↔Peers");
  tbRect(e, 650, 35+Y, 220, 130, "#9933FF", "TB-4: CL↔Crypto");
  // Edges with TB colors
  arrow(e, ee1, p1, "Blob TX", { color: "#FF0000" });
  arrow(e, p1, ds1, "Store");
  arrow(e, p1, p2, "Valid blobs");
  arrow(e, p2, p3, "engine_getBlobs", { color: "#0066CC" });
  arrow(e, p3, p4, "KZG commit", { color: "#9933FF" });
  arrow(e, p3, p5, "Data columns", { color: "#FF8C00" });
  arrow(e, p5, p6, "Verified cols", { color: "#FF8C00" });
  arrow(e, p6, p7, "Reconstruct");
  arrow(e, p7, p4, "verify_cell_kzg", { color: "#9933FF" });
  arrow(e, p6, ee2, "DA vote");
  return scene(e);
}

// ───────────────────────────────────────────────────────────────────
// CELESTIA Consensus — L2 CometBFT pipeline
// ───────────────────────────────────────────────────────────────────
function celestiaConsensus() {
  const e = [];
  const Y = 20; // small nudge (no TB overlap risk)
  title(e, 30, 16, "Celestia — L2 Consensus (CometBFT)");
  // Two rows: pipeline top, stores bottom
  const user = ext(e, "user", 20, 90+Y, 130, 55, "User / Rollup", C.rollup);
  const mempool = proc(e, "mempool", 190, 80+Y, 145, 75, "Mempool\nCheckTx");
  const txpool = dstore(e, "txpool", 195, 215+Y, 135, 45, "Tx Pool");
  const proposer = proc(e, "proposer", 380, 65+Y, 155, 70, "Proposer\nSelection");
  const prepare = proc(e, "prepare", 380, 195+Y, 170, 80, "PrepareProposal\nSquare+EDS+DAH");
  const process = proc(e, "process", 610, 80+Y, 170, 75, "ProcessProposal\nEDS Verify");
  const prevote = proc(e, "prevote", 610, 220+Y, 130, 65, "Prevote");
  const precommit = proc(e, "precommit", 800, 220+Y, 140, 65, "Precommit");
  const commit = proc(e, "commit", 800, 80+Y, 140, 70, "Commit\nFinalize");
  const propagate = proc(e, "propagate", 1000, 110+Y, 150, 75, "Block\nPropagation");
  const bridge = ext(e, "bridge", 1200, 120+Y, 130, 55, "Bridge Node", C.rollup);
  const valset = dstore(e, "valset", 390, 330+Y, 155, 45, "Validator Set");
  // Pipeline arrows
  arrow(e, user, mempool, "BlobTx");
  arrow(e, mempool, txpool, "validated tx");
  arrow(e, txpool, prepare, "txs");
  arrow(e, valset, proposer, "priority", { dashed: true });
  arrow(e, prepare, process, "Block\n(square+EDS+DAH)");
  arrow(e, process, prevote, "accept → prevote");
  arrow(e, prevote, precommit, "+2/3 prevotes");
  arrow(e, precommit, commit, "+2/3 precommits");
  arrow(e, commit, propagate, "finalized block");
  arrow(e, propagate, bridge, "BlockParts\n(P2P)");
  return scene(e);
}

// ───────────────────────────────────────────────────────────────────
// CELESTIA Bridge — L2 Bridge Node internals
// ───────────────────────────────────────────────────────────────────
function celestiaBridge() {
  const e = [];
  const Y = 20; // small nudge (no TB overlap risk)
  title(e, 30, 16, "Celestia — L2 Bridge Node");
  const core = ext(e, "core", 20, 100+Y, 140, 55, "celestia-core\nConsensus", C.rollup);
  const fetcher = proc(e, "fetcher", 210, 80+Y, 160, 75, "Block Fetcher\ngRPC stream");
  const listener = proc(e, "listener", 430, 75+Y, 155, 75, "Listener\nOrchestrator");
  const edsctor = proc(e, "edsctor", 430, 215+Y, 170, 75, "EDS Constructor\nrsmt2d");
  const shrex = proc(e, "shrex", 700, 70+Y, 150, 65, "Shrex Server");
  const bitswap = proc(e, "bitswap", 700, 210+Y, 150, 65, "Bitswap Server");
  const headpub = proc(e, "headpub", 700, 340+Y, 165, 65, "Header Publisher\nGossipSub");
  const shrexsub = proc(e, "shrexsub", 430, 340+Y, 165, 60, "ShrexSub Publisher");
  const edsstore = dstore(e, "edsstore", 530, 430+Y, 150, 45, "EDS File Store");
  const lruCache = dstore(e, "lrucache", 530, 490+Y, 150, 40, "LRU Cache");
  const lightnode = ext(e, "lightnode", 950, 80+Y, 130, 55, "Light Node", C.rollup);
  const consumer = ext(e, "consumer", 950, 230+Y, 140, 55, "Rollup\nConsumer", C.rollup);
  // Edges
  arrow(e, core, fetcher, "Raw block+header");
  arrow(e, fetcher, listener, "Header+Commit\n+Data+ValSet");
  arrow(e, listener, edsctor, "raw txs");
  arrow(e, edsctor, shrex, "shares+proofs");
  arrow(e, edsctor, bitswap, "EDS");
  arrow(e, edsctor, shrexsub, "DataHash notify");
  arrow(e, listener, edsstore, "PutODSQ4()");
  arrow(e, listener, headpub, "ExtendedHeader");
  arrow(e, shrex, lightnode, "samples");
  arrow(e, bitswap, lightnode, "blocks");
  arrow(e, bitswap, consumer, "Blob+NMT proof");
  return scene(e);
}

// ───────────────────────────────────────────────────────────────────
// AVAIL L1 — Trust Boundaries
// ───────────────────────────────────────────────────────────────────
function availL1() {
  const e = [];
  const Y = 50; // push content below title
  title(e, 30, 16, "Avail — L1 Trust Boundaries");
  // Top: submission + validator + light client
  const l2 = ext(e, "l2", 20, 80+Y, 140, 55, "L2 Rollup\nSequencer", C.rollup);
  const validator = proc(e, "validator", 260, 55+Y, 200, 100, "Validator\nFull Node\n(BABE+GRANDPA)");
  const lightc = proc(e, "lightc", 850, 55+Y, 170, 85, "Light Client\n(DAS)");
  // Middle: stores
  const dsEds = dstore(e, "dsEds", 430, 195+Y, 195, 45, "EDS + KZG\nCommitments");
  const dsChain = dstore(e, "dsChain", 230, 285+Y, 190, 45, "Chain State");
  const dsDht = dstore(e, "dsDht", 850, 195+Y, 170, 45, "DHT P2P\n(Kademlia)");
  // Bottom: VectorX bridge
  const relayer = proc(e, "relayer", 230, 390+Y, 175, 80, "VectorX\nRelayer");
  const prover = proc(e, "prover", 530, 390+Y, 175, 80, "SP1 Prover");
  const contract = dstore(e, "contract", 740, 430+Y, 190, 45, "SP1Vector\nContract");
  const l2c = ext(e, "l2c", 990, 420+Y, 165, 55, "L2 Smart\nContract (ETH)", C.chain);
  const guardian = ext(e, "guardian", 900, 510+Y, 170, 50, "Guardian\n(4/7 Multisig)", C.gov);
  // Trust boundary boxes
  tbRect(e, 210, 25+Y, 260, 320, "#e67700", "TB0: L2→Mempool");
  tbRect(e, 810, 25+Y, 250, 240, "#2f9e44", "TB3: DAS Network");
  tbRect(e, 180, 360+Y, 800, 220, "#7048e8", "TB4-5: VectorX→Ethereum");
  // Edges
  arrow(e, l2, validator, "submitData", { color: ORANGE });
  arrow(e, validator, dsChain, "Finalized block");
  arrow(e, validator, dsEds, "EDS+KZG commit");
  arrow(e, lightc, validator, "kate_queryProof", { color: GREEN });
  arrow(e, validator, lightc, "Cell+KZG proof", { color: GREEN, dashed: true });
  arrow(e, lightc, dsDht, "DHT re-share", { color: GREEN, dashed: true });
  arrow(e, l2, dsChain, "Data retrieval", { color: ORANGE, dashed: true });
  arrow(e, dsChain, relayer, "Headers+data roots", { color: PURPLE });
  arrow(e, relayer, prover, "SP1 prove request", { color: PURPLE });
  arrow(e, prover, relayer, "PLONK proof", { color: PURPLE, dashed: true });
  arrow(e, relayer, contract, "commitHeaderRange()", { color: PURPLE });
  arrow(e, contract, l2c, "verifyAttestation()", { color: PURPLE, dashed: true });
  arrow(e, guardian, contract, "upgrade/freeze", { color: RED, dashed: true });
  return scene(e);
}

// ───────────────────────────────────────────────────────────────────
// AVAIL Light Client — L2 DAS internals
// ───────────────────────────────────────────────────────────────────
function availLight() {
  const e = [];
  const Y = 20; // small nudge (no TB overlap risk)
  title(e, 30, 16, "Avail — L2 Light Client (DAS)");
  const fullnode = ext(e, "fullnode", 20, 90+Y, 130, 55, "Full Node\n(WS/RPC)", C.rollup);
  const dhtNet = ext(e, "dhtNet", 20, 280+Y, 130, 50, "DHT P2P\nNetwork", C.rollup);
  const hdrListen = proc(e, "hdrListen", 200, 70+Y, 165, 75, "Finalized Header\nListener");
  const hdrVal = proc(e, "hdrVal", 420, 70+Y, 165, 75, "Header Validator\n(Finality Sync)");
  const hdrStore = dstore(e, "hdrStore", 640, 85+Y, 135, 42, "Header Store");
  const sampler = proc(e, "sampler", 420, 200+Y, 140, 72, "Sample\nPlanner");
  const dhtFetch = proc(e, "dhtFetch", 200, 210+Y, 150, 70, "DHT Fetch\n(Kademlia)");
  const rpcFallback = proc(e, "rpcFallback", 200, 330+Y, 150, 65, "RPC Fallback\nFetch");
  const verifier = proc(e, "verifier", 640, 200+Y, 155, 72, "KZG Proof\nVerifier");
  const confidence = proc(e, "confidence", 860, 200+Y, 150, 72, "Confidence\nCalculator");
  const reshare = proc(e, "reshare", 640, 330+Y, 155, 60, "DHT Re-share\n(optional)");
  const confStore = dstore(e, "confStore", 860, 330+Y, 150, 45, "Confidence\nStore (RocksDB)");
  // Edges
  arrow(e, fullnode, hdrListen, "Finalized headers\n(WS)");
  arrow(e, hdrListen, hdrVal, "Raw header");
  arrow(e, hdrVal, hdrStore, "Validated header");
  arrow(e, hdrStore, sampler, "Height queue");
  arrow(e, sampler, dhtFetch, "Random cell\ncoords");
  arrow(e, dhtFetch, dhtNet, "Kademlia GET");
  arrow(e, dhtFetch, rpcFallback, "DHT miss→fallback", { dashed: true });
  arrow(e, rpcFallback, fullnode, "kate_queryProof\n(RPC)");
  arrow(e, dhtFetch, verifier, "Cell+proof");
  arrow(e, rpcFallback, verifier, "Cell+proof");
  arrow(e, verifier, confidence, "Verified cell\ncount");
  arrow(e, confidence, confStore, "Confidence %");
  arrow(e, verifier, reshare, "Re-share to DHT", { dashed: true });
  return scene(e);
}

mkdirSync("dfd", { recursive: true });
for (const [name, fn] of [
  ["eigenda-dispersal", dispersal],
  ["eigenda-retrieval", retrieval],
  ["ethereum-write", ethereumWrite],
  ["ethereum-read", ethereumRead],
  ["ethereum-l1", ethereumL1],
  ["celestia-write", celestiaWrite],
  ["celestia-read", celestiaRead],
  ["celestia-consensus", celestiaConsensus],
  ["celestia-bridge", celestiaBridge],
  ["avail-write", availWrite],
  ["avail-read", availRead],
  ["avail-l1", availL1],
  ["avail-light", availLight],
]) {
  const out = `dfd/${name}.excalidraw`;
  writeFileSync(out, JSON.stringify(fn(), null, 2));
  console.log(`wrote ${out}`);
}
