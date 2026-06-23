/**
 * drawDonutRing — imperative renderer for a clean donut, shared by the landing
 * <DonutChart> and EigendaCharts <DonutChart>. Each segment is a solid pie
 * wedge separated by thin surface-coloured strokes; a centre circle (page bg)
 * punches the hole → a crisp ring. Call from a useEffect against a ref'd
 * <svg viewBox="0 0 size size">; redraw on [segments, hovered].
 *
 * (Formerly roughjs hachure wedges — now clean fills matching the modern chart
 * set; same call signature.)
 */

import { resolveColor } from "./roughColor";

const NS = "http://www.w3.org/2000/svg";

export type RingSegment = { value: number; color: string };

export function drawDonutRing(
  svg: SVGSVGElement,
  segments: RingSegment[],
  opts: { size: number; thickness: number; hovered?: number | null },
) {
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  const { size, thickness, hovered = null } = opts;
  const cx = size / 2;
  const cy = size / 2;
  const R = size / 2;
  const innerR = size / 2 - thickness;
  const sum = segments.reduce((s, x) => s + x.value, 0) || 1;
  const surface = resolveColor("var(--surface)", "#ffffff");

  let a0 = -Math.PI / 2;
  segments.forEach((seg, i) => {
    const frac = seg.value / sum;
    if (frac <= 0) return;
    const color = resolveColor(seg.color, "#888888");
    const a1 = a0 + frac * 2 * Math.PI;

    // a single full-circle segment can't be expressed as an arc wedge
    if (frac >= 0.9999) {
      const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", String(cx));
      c.setAttribute("cy", String(cy));
      c.setAttribute("r", String(R));
      c.setAttribute("fill", color);
      if (hovered !== null && hovered !== i) c.setAttribute("opacity", "0.4");
      svg.appendChild(c);
      a0 = a1;
      return;
    }

    const x0 = cx + R * Math.cos(a0);
    const y0 = cy + R * Math.sin(a0);
    const x1 = cx + R * Math.cos(a1);
    const y1 = cy + R * Math.sin(a1);
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", `M ${cx} ${cy} L ${x0} ${y0} A ${R} ${R} 0 ${large} 1 ${x1} ${y1} Z`);
    p.setAttribute("fill", color);
    p.setAttribute("stroke", surface);
    p.setAttribute("stroke-width", "1.5");
    p.setAttribute("stroke-linejoin", "round");
    if (hovered !== null && hovered !== i) p.setAttribute("opacity", "0.4");
    svg.appendChild(p);
    a0 = a1;
  });

  // punch the hole with the page background → leaves a ring
  const hole = document.createElementNS(NS, "circle");
  hole.setAttribute("cx", String(cx));
  hole.setAttribute("cy", String(cy));
  hole.setAttribute("r", String(Math.max(0, innerR)));
  hole.setAttribute("fill", resolveColor("var(--bg)", "#f5f7fa"));
  svg.appendChild(hole);
}
