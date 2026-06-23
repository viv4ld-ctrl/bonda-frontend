/**
 * <RoughBarFill> — a single clean horizontal bar filling its container to
 * `pct`%. Pure CSS (rounded, solid colour, native CSS var() resolution); the
 * track is the parent container's background. Drop-in fill for panel rails
 * (blob-demand, validator uptime, DAS sampling, consensus-client …).
 *
 * (Formerly a roughjs hand-drawn fill — now a clean fill matching the rest of
 * the modern chart set. The `seed` prop is kept for call-site compatibility.)
 */

export function RoughBarFill({
  pct,
  color = "var(--da-eigenda)",
  height = 13,
}: {
  pct: number;
  color?: string;
  height?: number;
  /** kept for API compatibility; unused in the clean renderer */
  seed?: number;
}) {
  const w = Math.max(0, Math.min(100, pct));
  return (
    <div style={{ width: "100%", height }}>
      <div
        style={{
          width: `${w}%`,
          height,
          background: color,
          borderRadius: 3,
          transition: "width .4s ease",
        }}
      />
    </div>
  );
}
