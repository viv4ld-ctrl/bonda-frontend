/**
 * Shared colour helper for the chart primitives (<RoughArea>, <RoughBars>,
 * donut …). Resolves CSS custom properties (var(--x)) to concrete colour
 * strings at runtime, which the imperative SVG renderers need.
 */

export function resolveColor(c: string, fallback = "#16803c"): string {
  if (typeof window === "undefined") return fallback;
  if (c.startsWith("var(")) {
    const name = c.slice(4, c.lastIndexOf(")")).trim();
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  }
  return c;
}
