/**
 * Shared half-star rating — ONE star representation across the whole app so the
 * top breakdown, the radar, and the drilldown never disagree on granularity.
 *
 * Server-safe (no hooks): renders inline SVG ★ glyphs, rounded to the nearest
 * half. Colour is the conventional amber (rr-star-* in globals.css); the risk
 * BAND is conveyed by the chip / bar / radar dot, not by the star colour.
 */

const STAR_D =
  "M10 1.5l2.47 5.01 5.53.8-4 3.9.94 5.49L10 14.27 5.06 16.7l.94-5.49-4-3.9 5.53-.8z";

/** 0–5 score → `max` stars, rounded to the nearest half. */
export function toStars(score: number, max = 5): ("full" | "half" | "empty")[] {
  const rounded = Math.round(score * 2) / 2;
  const out: ("full" | "half" | "empty")[] = [];
  for (let i = 1; i <= max; i++) {
    if (i <= rounded) out.push("full");
    else if (i - 0.5 <= rounded) out.push("half");
    else out.push("empty");
  }
  return out;
}

export function StarRating({
  score,
  size = 14,
  max = 5,
  color,
}: {
  score: number;
  size?: number;
  max?: number;
  /** Fill for full/half stars — pass the band color for band-colored stars. */
  color?: string;
}) {
  const stars = toStars(score, max);
  const fill = color ? { fill: color } : undefined;
  return (
    <span
      className="rr-stars"
      aria-label={`${(Math.round(score * 2) / 2).toFixed(1)} out of ${max}`}
    >
      {stars.map((type, i) =>
        type === "half" ? (
          <span key={i} className="rr-star-wrap" style={{ width: size, height: size }}>
            <svg className="rr-star rr-star-empty" viewBox="0 0 20 20" aria-hidden>
              <path d={STAR_D} />
            </svg>
            <svg className="rr-star rr-star-half" viewBox="0 0 20 20" aria-hidden style={fill}>
              <path d={STAR_D} />
            </svg>
          </span>
        ) : (
          <svg
            key={i}
            className={`rr-star rr-star-${type}`}
            viewBox="0 0 20 20"
            aria-hidden
            style={{ width: size, height: size, ...(type === "full" ? fill : null) }}
          >
            <path d={STAR_D} />
          </svg>
        ),
      )}
    </span>
  );
}
