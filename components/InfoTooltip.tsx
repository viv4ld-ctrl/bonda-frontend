"use client";

import { useState, useRef, useLayoutEffect, type CSSProperties } from "react";

// ============================================================================
// InfoTooltip — small "i" icon next to section / card titles. Hover (or focus)
// surfaces a short description of what the card measures.
//
// Used in EigenDA / Celestia / Avail L&S panel headers. The bubble shares the
// same visual language as threat tier tooltips and self-positions to avoid
// clipping at the right edge of narrow containers.
//
// We render the "i" as an inline SVG instead of a text glyph so it looks
// pixel-identical everywhere (no Georgia-serif vs system-font drift between
// cards).
// ============================================================================

type Props = {
  text: string;
  /** Optional override width for very long text (default 240px) */
  width?: number;
};

export function InfoTooltip({ text, width = 240 }: Props) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLSpanElement | null>(null);
  const [flip, setFlip] = useState(false);

  // After the popup is opened, measure if it would overflow the viewport
  // right edge; if so, render with right:0 instead of left:0.
  useLayoutEffect(() => {
    if (!open || !wrapperRef.current) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    const wouldOverflow = rect.left + width + 12 > window.innerWidth;
    setFlip(wouldOverflow);
  }, [open, width]);

  return (
    <span
      ref={wrapperRef}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      tabIndex={0}
      role="button"
      aria-label="Info"
      className={`infoTip${flip ? " flip" : ""}`}
      style={{ "--tip-width": `${width}px` } as CSSProperties}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      {/* Inline SVG: thin lowercase "i" — small round dot + thin vertical
          stem of similar width, matching sans-serif font proportions.
          Stroke-based so the line caps render as clean rounded ends. */}
      <svg
        aria-hidden="true"
        width="14"
        height="14"
        viewBox="0 0 14 14"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        className="infoTipIcon"
      >
        {/* Dot — drawn as a 0-length line with round cap = a circle of
            diameter = strokeWidth (1.4px at native, scaled ~1.8px at 18px) */}
        <line x1="7" y1="3" x2="7.01" y2="3" />
        {/* Stem — thin vertical line, longer than the dot is wide */}
        <line x1="7" y1="6" x2="7" y2="11" />
      </svg>
      <span role="tooltip" className="infoTipBubble" data-open={open ? "true" : "false"} aria-hidden={!open}>
        {text}
      </span>
    </span>
  );
}
