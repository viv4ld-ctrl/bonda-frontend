/**
 * <SectionVerdict> — the plain-language ANSWER that leads each evidence section.
 *
 * The metric tiles are evidence; a user shouldn't have to read four numbers to
 * learn "is this healthy?". This synthesises the per-metric health states into
 * one sentence ("Reconstruct degraded · 2 healthy") with a tone dot, so the
 * takeaway comes first and the numbers below are support.
 *
 * Derived purely from the states the panel already computes — no invented
 * claims, just the metric labels + their good/warn/bad verdicts.
 */

type Item = { label: string; state: string };

export function summarizeVerdict(items: Item[]): { text: string; tone: string } {
  const judged = items.filter(
    (i) => i.state === "good" || i.state === "warn" || i.state === "bad",
  );
  if (judged.length === 0) return { text: "Signals pending.", tone: "unknown" };

  const bad = judged.filter((i) => i.state === "bad").map((i) => i.label);
  const warn = judged.filter((i) => i.state === "warn").map((i) => i.label);
  const okCount = judged.filter((i) => i.state === "good").length;

  if (bad.length === 0 && warn.length === 0) {
    return { text: "All signals healthy.", tone: "good" };
  }

  const parts: string[] = [];
  if (bad.length) parts.push(`${bad.join(", ")} degraded`);
  if (warn.length) parts.push(`${warn.join(", ")} to watch`);
  if (okCount) parts.push(`${okCount} healthy`);
  return { text: parts.join(" · "), tone: bad.length ? "bad" : "warn" };
}

export function SectionVerdict({ items, state }: { items?: Item[]; state?: string }) {
  let text: string;
  let tone: string;
  if (items && items.length) {
    ({ text, tone } = summarizeVerdict(items));
  } else {
    // Single aggregate verdict (panels that compute one worst()-state, e.g. Avail).
    tone = state ?? "unknown";
    text =
      tone === "good"
        ? "All signals healthy."
        : tone === "warn"
          ? "Some signals need attention."
          : tone === "bad"
            ? "Signals degraded."
            : "Signals pending.";
  }
  return (
    <p className="gfa-verdict" data-tone={tone}>
      {text}
    </p>
  );
}
