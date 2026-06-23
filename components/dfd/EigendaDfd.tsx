"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DfdDiagramId } from "@/lib/dfd-image-map";

const CIRCLED = ["", "①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩", "⑪", "⑫"];

const DIAGRAMS = [
  {
    id: "dispersal" as const,
    level: "Write",
    title: "Dispersal Path",
    subtitle: "Batcher → Proxy → Disperser → Operators → on-chain confirmation (steps ①–⑫)",
    src: "/dfd/eigenda-dispersal.svg",
  },
  {
    id: "retrieval" as const,
    level: "Read",
    title: "Retrieval Path",
    subtitle: "Client → CertVerifier → Relay → Operators retrieval (steps ①–⑥)",
    src: "/dfd/eigenda-retrieval.svg",
  },
] as const;

export type DfdHighlight = {
  diagram: DfdDiagramId;
  step?: number;
  node?: string;
} | null;

type Props = {
  highlight?: DfdHighlight;
  onHighlightDone?: () => void;
};

/** Cache fetched SVG markup so we don't re-fetch on every tab switch. */
const svgCache = new Map<string, string>();

export function EigendaDfd({ highlight, onHighlightDone }: Props) {
  const containerRef = useRef<HTMLElement>(null);
  const svgWrapRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const active = DIAGRAMS[activeIdx];

  // Fetch SVG as text → inline render
  useEffect(() => {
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
  }, [active.src]);

  // Find the <text> element whose <tspan> starts with the circled step glyph
  const findStepTextEl = useCallback(
    (step: number): SVGTextElement | null => {
      const wrap = svgWrapRef.current;
      if (!wrap) return null;
      const glyph = CIRCLED[step];
      if (!glyph) return null;
      for (const ts of wrap.querySelectorAll<SVGTSpanElement>("tspan")) {
        if (ts.textContent?.startsWith(glyph)) {
          return ts.closest("text") as SVGTextElement | null;
        }
      }
      return null;
    },
    [],
  );

  // Find the <text> element whose <tspan> exactly matches a node name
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

  // Effect A: Tab switch + scroll (immediate)
  useEffect(() => {
    if (!highlight) return;
    setActiveIdx(highlight.diagram === "dispersal" ? 0 : 1);
    containerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [highlight]);

  // Effect B: DOM highlight (runs after svgMarkup is ready)
  useEffect(() => {
    if (!highlight || !svgMarkup) return;
    // Ensure current svgMarkup matches the highlight's target diagram
    const targetSrc = DIAGRAMS[highlight.diagram === "dispersal" ? 0 : 1].src;
    if (svgCache.get(targetSrc) !== svgMarkup) return;

    const textEl = highlight.step
      ? findStepTextEl(highlight.step)
      : highlight.node
        ? findNodeTextEl(highlight.node)
        : null;
    if (!textEl) { onHighlightDone?.(); return; }

    textEl.classList.add("dfdHighlight");
    const timer = setTimeout(() => {
      textEl.classList.remove("dfdHighlight");
      onHighlightDone?.();
    }, 2400);
    return () => { clearTimeout(timer); textEl.classList.remove("dfdHighlight"); };
  }, [highlight, svgMarkup, onHighlightDone, findStepTextEl, findNodeTextEl]);

  return (
    <section ref={containerRef} className="panel" style={{ padding: 0, overflow: "hidden" }}>
      <div className="dfdTopTabs" style={{ marginBottom: 0 }}>
        {DIAGRAMS.map((d, i) => (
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
        padding: "8px 16px",
        fontSize: 12,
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
    </section>
  );
}
