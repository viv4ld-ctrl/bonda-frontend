/**
 * Small formatting helpers specific to the Observatory shell.
 *
 * Keep these out of lib/format.ts: those helpers are shared across the whole
 * dashboard (numbers, percents, timestamps). The two functions here are
 * Observatory-only presentation concerns (TVS abbreviation, freshness chip
 * copy) and are likely to change as we tune the design.
 */

/** "$33.74B" / "$197.86M" / "$33.62K" — matches the prototype `fmtTVS`. */
export function formatTvsUsd(usd: number | null | undefined): string {
  if (usd == null || !Number.isFinite(usd)) return "—";
  if (usd >= 1e9) return `$${(usd / 1e9).toFixed(2)}B`;
  if (usd >= 1e6) return `$${(usd / 1e6).toFixed(1)}M`;
  if (usd >= 1e3) return `$${(usd / 1e3).toFixed(1)}K`;
  return `$${usd.toFixed(0)}`;
}

/**
 * "live · 12s ago" / "stale · 4m ago" / "—". Heartbeat is *not* mixed in here
 * — the dot lives on the chip; this function only formats the elapsed time.
 */
export function formatFreshness(lagSeconds: number | null | undefined): string {
  if (lagSeconds == null || !Number.isFinite(lagSeconds)) return "—";
  if (lagSeconds < 60) return `live · ${Math.max(0, Math.round(lagSeconds))}s ago`;
  if (lagSeconds < 3_600) return `live · ${Math.round(lagSeconds / 60)}m ago`;
  if (lagSeconds < 86_400) return `stale · ${Math.round(lagSeconds / 3600)}h ago`;
  return `stale · ${Math.round(lagSeconds / 86_400)}d ago`;
}

/**
 * Backend reports heartbeat as `"ok" | "degraded" | "down" | null`. The
 * design spec + prototype copy reads `"healthy"`. Map both call sites
 * (DaCard, DaDetailShell) through this helper so they stay in sync —
 * previously each component had its own inline map which drifted (DaCard
 * already showed "healthy", Detail header still leaked the raw "ok").
 *
 * Unknown values fall through verbatim so a future backend state doesn't
 * silently disappear from the UI.
 */
const HEARTBEAT_LABEL_MAP: Record<string, string> = {
  ok: "healthy",
  healthy: "healthy",
  degraded: "degraded",
  down: "down",
};

export function formatHeartbeatLabel(heartbeat: string | null | undefined): string {
  if (!heartbeat) return "unknown";
  return HEARTBEAT_LABEL_MAP[heartbeat] ?? heartbeat;
}

/** True when the chip should render the warn dot (anything not "healthy"). */
export function isHeartbeatWarn(heartbeat: string | null | undefined): boolean {
  return formatHeartbeatLabel(heartbeat) !== "healthy";
}
