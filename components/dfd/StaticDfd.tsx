"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DFD_IMAGE_SRC, type DfdDiagramId } from "@/lib/dfd-image-map";
import { DFD_LABELS } from "@/lib/dfd-step-labels";

type DiagramTab = {
  id: DfdDiagramId;
  level: string;
  title: string;
  subtitle: string;
  src: string;
};

/** Per-DA diagram tab definitions. */
const DFD_DIAGRAMS: Record<string, DiagramTab[]> = {
  eigenda: [
    { id: "dispersal", level: "Write", title: "Dispersal Path", subtitle: "Batcher → Proxy → Disperser → Operators → on-chain confirmation (steps ①–⑫)", src: DFD_IMAGE_SRC.dispersal },
    { id: "retrieval", level: "Read", title: "Retrieval Path", subtitle: "Client → CertVerifier → Relay → Operators retrieval (steps ①–⑥)", src: DFD_IMAGE_SRC.retrieval },
  ],
  ethereum: [
    { id: "ethereum-write", level: "Write", title: "Blob Inclusion", subtitle: "L2 Rollup → Blobpool → Engine API → CL Builder → PeerDAS gossip → store (steps ①–⑥)", src: DFD_IMAGE_SRC["ethereum-write"] },
    { id: "ethereum-read", level: "Read", title: "PeerDAS / Reconstruct", subtitle: "Validators → PeerDAS sampling → DA Check → Reconstruction → serve (steps ①–⑤)", src: DFD_IMAGE_SRC["ethereum-read"] },
    { id: "ethereum-l1", level: "L1", title: "Trust Boundaries", subtitle: "P1–P7 inter-component trust boundaries: User↔EL (TB-1), EL↔CL (TB-2), CL↔Peers (TB-3), CL↔Crypto (TB-4)", src: DFD_IMAGE_SRC["ethereum-l1"] },
  ],
  celestia: [
    { id: "celestia-write", level: "Write", title: "Consensus + Blobstream", subtitle: "Rollup → Mempool → Validators → EDS → Blobstream → Ethereum L1 (steps ①–⑦)", src: DFD_IMAGE_SRC["celestia-write"] },
    { id: "celestia-read", level: "Read", title: "Light Node DAS", subtitle: "Bridge Node → Light Node → DAS sampling → share retrieval → serve (steps ①–⑤)", src: DFD_IMAGE_SRC["celestia-read"] },
    { id: "celestia-consensus", level: "L2", title: "Consensus", subtitle: "CometBFT pipeline: BlobTx → Mempool → Proposer → PrepareProposal (EDS+DAH) → Prevote → Precommit → Commit → Bridge", src: DFD_IMAGE_SRC["celestia-consensus"] },
    { id: "celestia-bridge", level: "L2", title: "Bridge Node", subtitle: "celestia-core → Block Fetcher → Listener → EDS Constructor → Shrex/Bitswap Server → Light Node / Consumer", src: DFD_IMAGE_SRC["celestia-bridge"] },
  ],
  avail: [
    { id: "avail-write", level: "Write", title: "Consensus + VectorX", subtitle: "L2 → Mempool → BABE → Erasure+KZG → GRANDPA → VectorX → Ethereum L1 (steps ①–⑨)", src: DFD_IMAGE_SRC["avail-write"] },
    { id: "avail-read", level: "Read", title: "Light Client DAS", subtitle: "Full Node → Light Client → Sample → DHT/RPC → KZG verify → confidence (steps ①–⑥)", src: DFD_IMAGE_SRC["avail-read"] },
    { id: "avail-l1", level: "L1", title: "Trust Boundaries", subtitle: "TB0 (L2→Mempool), TB3 (DAS Network), TB4–5 (VectorX→Ethereum) — trust boundary overview", src: DFD_IMAGE_SRC["avail-l1"] },
    { id: "avail-light", level: "L2", title: "Light Client", subtitle: "Header Listener → Validator → Sample Planner → DHT/RPC Fetch → KZG Verifier → Confidence (DHT hit ≈ 0%)", src: DFD_IMAGE_SRC["avail-light"] },
  ],
};

export type DfdHighlight = {
  diagram: DfdDiagramId;
  step?: number;
  node?: string;
} | null;

type Props = {
  da: string;
  highlight?: DfdHighlight;
  onHighlightDone?: () => void;
};

/** Cache fetched SVG markup so we don't re-fetch on every tab switch. */
const svgCache = new Map<string, string>();

export function StaticDfd({ da, highlight, onHighlightDone }: Props) {
  // Default to [] (not an early return) so the hooks below always run in the
  // same order — an unknown `da` is handled by returning null AFTER the hooks.
  // useMemo keeps the array reference stable across renders (otherwise the
  // `?? []` fallback would be a new array each render → effect dep churn).
  const diagrams = useMemo(() => DFD_DIAGRAMS[da] ?? [], [da]);

  const containerRef = useRef<HTMLElement>(null);
  const svgWrapRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const active = diagrams[activeIdx];

  // Fetch SVG as text → inline render
  useEffect(() => {
    if (!active) return;                 // unknown da → no diagrams
    const src = active.src;
    if (svgCache.has(src)) {
      setSvgMarkup(svgCache.get(src)!);
      return;
    }
    let cancelled = false;
    fetch(src)
      .then((r) => r.text())
      .then((text) => {
        if (cancelled) return;
        svgCache.set(src, text);
        setSvgMarkup(text);
      });
    return () => { cancelled = true; };
  }, [active]);

  const findNodeTextEl = useCallback(
    (node: string): SVGTextElement | null => {
      const wrap = svgWrapRef.current;
      if (!wrap) return null;
      for (const ts of wrap.querySelectorAll<SVGTSpanElement>("tspan")) {
        if (ts.textContent === node) {
          return ts.closest("text") as SVGTextElement | null;
        }
      }
      return null;
    },
    [],
  );

  // Resolve the SVG <text> that carries a step's arrow label (e.g. "① payload").
  // The glyph comes from the same DFD_LABELS source the step legend renders, so
  // the diagram highlight and the legend chip always agree on the flow.
  const findStepTextEl = useCallback(
    (diagram: DfdDiagramId, step: number): SVGTextElement | null => {
      const wrap = svgWrapRef.current;
      if (!wrap) return null;
      const glyph = DFD_LABELS[diagram]?.find((s) => s.n === step)?.glyph;
      if (!glyph) return null; // edge diagrams use plain numbers (no glyph in SVG)
      for (const ts of wrap.querySelectorAll<SVGTSpanElement>("tspan")) {
        const txt = ts.textContent ?? "";
        if (txt === glyph || txt.startsWith(glyph)) {
          return ts.closest("text") as SVGTextElement | null;
        }
      }
      return null;
    },
    [],
  );

  // Effect A: Tab switch + scroll (immediate)
  useEffect(() => {
    if (!highlight) return;
    const idx = diagrams.findIndex((d) => d.id === highlight.diagram);
    if (idx >= 0) setActiveIdx(idx);
    containerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [highlight, diagrams]);

  // Effect B: DOM highlight (runs after svgMarkup is ready)
  useEffect(() => {
    if (!highlight || !svgMarkup) return;
    const targetIdx = diagrams.findIndex((d) => d.id === highlight.diagram);
    if (targetIdx < 0) return;
    const targetSrc = diagrams[targetIdx].src;
    if (svgCache.get(targetSrc) !== svgMarkup) return;

    // Highlight BOTH the entity (node) and its data flow (step arrow label), so
    // the DFD pulse matches the step legend below — which highlights the flow
    // chip. A scenario carries a node, a step, or both; light up whatever it has.
    const nodeEl = highlight.node ? findNodeTextEl(highlight.node) : null;
    const stepEl =
      typeof highlight.step === "number"
        ? findStepTextEl(highlight.diagram, highlight.step)
        : null;

    // Nothing resolvable in the SVG and no step chip to light → bail out.
    if (!highlight.step && !nodeEl) { onHighlightDone?.(); return; }

    // `nodeEl`/`stepEl` may be null (e.g. step set but its glyph is a plain
    // number, or node absent) — guard the DOM ops. The timer still runs so the
    // legend-chip highlight state clears after the same window.
    nodeEl?.classList.add("dfdHighlight");
    stepEl?.classList.add("dfdHighlight");
    const timer = setTimeout(() => {
      nodeEl?.classList.remove("dfdHighlight");
      stepEl?.classList.remove("dfdHighlight");
      onHighlightDone?.();
    }, 2400);
    return () => {
      clearTimeout(timer);
      nodeEl?.classList.remove("dfdHighlight");
      stepEl?.classList.remove("dfdHighlight");
    };
  }, [highlight, svgMarkup, onHighlightDone, findNodeTextEl, findStepTextEl, diagrams]);

  // Unknown da (no diagrams) — render nothing. Placed after all hooks so hook
  // order is stable across renders (react-hooks/rules-of-hooks).
  if (diagrams.length === 0 || !active) return null;

  return (
    <section ref={containerRef} className="panel" style={{ padding: 0, overflow: "hidden" }}>
      <div className="dfdTopTabs" style={{ marginBottom: 0 }}>
        {diagrams.map((d, i) => (
          <button
            key={d.id}
            type="button"
            className={`dfdTopTab${i === activeIdx ? " active" : ""}`}
            onClick={() => setActiveIdx(i)}
          >
            <span className="dfdTopTabLevel">{d.level}</span>
            <span className="dfdTopTabTitle">{d.title}</span>
          </button>
        ))}
      </div>

      <p style={{
        margin: 0,
        padding: "7px 16px",
        fontSize: 11,
        color: "rgba(15,23,42,0.55)",
        lineHeight: 1.4,
      }}>
        {active.subtitle}
      </p>

      <div
        ref={svgWrapRef}
        className="dfdSvgWrap"
        dangerouslySetInnerHTML={svgMarkup ? { __html: svgMarkup } : undefined}
      />

      <div className="dfdStepLegend">
        {(DFD_LABELS[active.id] ?? []).map((s) => (
          <span
            key={s.n}
            className={`dfdStepChip${highlight?.step === s.n && highlight?.diagram === active.id ? " on" : ""}`}
            style={s.color ? { borderColor: s.color, color: s.color } : undefined}
          >
            <span className="dfdStepN">{s.glyph ?? s.n}</span>
            <span className="dfdStepL">{s.label}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
