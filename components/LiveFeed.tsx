"use client";

import { useEffect, useRef, useState } from "react";
import { getFact, type FactPage, type SourceName } from "@/lib/api";
import { absoluteTime } from "@/lib/format";

// ---------------------------------------------------------------------------
// Cell formatter (mirrors the server-side helper that lived in page.tsx).
// Kept inline so LiveFeed is self-contained.
// ---------------------------------------------------------------------------

function formatBigNumeric(raw: string): string {
  try {
    const isInt = !raw.includes(".");
    if (isInt && raw.replace(/^-/, "").length > 18) {
      const ZERO = BigInt(0);
      const bi = BigInt(raw);
      const sign = bi < ZERO ? "-" : "";
      const absRaw = raw.replace(/^-/, "");
      const exp = absRaw.length - 1;
      const absBi = bi < ZERO ? -bi : bi;
      const head = Number(absBi) / Math.pow(10, exp);
      if (!Number.isFinite(head)) return `${sign}~1e${exp}`;
      return `${sign}${head.toFixed(2)}e${exp}`;
    }
    const n = Number(raw);
    if (!Number.isFinite(n)) return raw;
    if (Math.abs(n) >= 1e6) return n.toExponential(3);
    return n.toLocaleString();
  } catch {
    return raw;
  }
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value instanceof Date) return absoluteTime(value.toISOString());
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) return absoluteTime(value);
    if (/^-?\d+(?:\.\d+)?$/.test(value)) return formatBigNumeric(value);
    return value;
  }
  if (typeof value === "number") return Number.isInteger(value) ? value.toLocaleString() : value.toFixed(4);
  if (Array.isArray(value)) return value.map(formatCell).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

// ---------------------------------------------------------------------------
// Row identity — used to dedupe polled rows against the visible set + to
// stamp data-fresh keys for the flash animation.
// ---------------------------------------------------------------------------

function rowKey(row: Record<string, unknown>, timeCol: string, columns: string[]): string {
  // Compose a stable identity from time_col + the first PK-like text column.
  // The actual PK is per-fact-different (blob_key / probe_id / tx_hash / ...);
  // use the second column as a tiebreaker on top of time_col, which is enough
  // to avoid false duplicates within a 3s polling window.
  const t = row[timeCol] ?? "";
  const pk = columns.find((c) => c !== timeCol && typeof row[c] === "string");
  const pv = pk ? row[pk] : columns.map((c) => String(row[c] ?? "")).join("|");
  return `${String(t)}::${String(pv)}`;
}

// ---------------------------------------------------------------------------
// Time-col value extraction. For ISO-timestamp columns the value is a string
// the backend accepts back via `since=`. For BIGINT columns (block_number)
// we can't query via since= (backend takes datetime), so we report
// `liveSupported=false` and the feed runs in static-only mode.
// ---------------------------------------------------------------------------

function extractSinceParam(row: Record<string, unknown>, timeCol: string): string | null {
  const v = row[timeCol];
  if (typeof v !== "string") return null;
  if (!/^\d{4}-\d{2}-\d{2}T/.test(v)) return null;
  return v;
}

// ---------------------------------------------------------------------------

const MAX_ROWS = 100;
const ERROR_THRESHOLD = 3;
const ERROR_BACKOFF_MS = 5000;

export function LiveFeed({
  da,
  fact,
  initialPage,
  pollIntervalMs = 3000,
  isFirstPage = true,
}: {
  da: string;
  fact: string;
  initialPage: FactPage;
  pollIntervalMs?: number;
  isFirstPage?: boolean;
}) {
  const { columns, time_col, rows: initial } = initialPage;
  const [rows, setRows] = useState(initial);
  const [freshKeys, setFreshKeys] = useState<Set<string>>(new Set());
  const [paused, setPaused] = useState(false);
  const [errorCount, setErrorCount] = useState(0);
  const [feedDisabled, setFeedDisabled] = useState(false);
  const pendingRef = useRef<Record<string, unknown>[]>([]);
  const seenKeys = useRef<Set<string>>(
    new Set(initial.map((r) => rowKey(r, time_col, columns)))
  );

  // Detect if live polling is supported for this time_col (must be ISO).
  const liveSupported = initial.length > 0
    ? extractSinceParam(initial[0], time_col) !== null
    : true; // assume yes when empty; first successful poll will validate

  const active = isFirstPage && liveSupported && !feedDisabled;

  useEffect(() => {
    if (!active) return;

    let cancelled = false;

    async function tick() {
      if (cancelled || paused) return;
      try {
        const sinceVal =
          rows.length > 0 ? extractSinceParam(rows[0], time_col) : null;
        if (!sinceVal) return;
        const page = await getFact(da, fact, { since: sinceVal, limit: 200 });
        const incoming = page.rows.filter((r) => {
          const k = rowKey(r, time_col, columns);
          if (seenKeys.current.has(k)) return false;
          seenKeys.current.add(k);
          return true;
        });
        if (incoming.length === 0) {
          setErrorCount(0);
          return;
        }
        // Backend returns rows DESC; prepend in that order (newest first).
        const freshKeySet = new Set(incoming.map((r) => rowKey(r, time_col, columns)));
        pendingRef.current = incoming;
        flushPending(freshKeySet);
        setErrorCount(0);
      } catch (err) {
        const next = errorCount + 1;
        setErrorCount(next);
        if (next >= ERROR_THRESHOLD) setFeedDisabled(true);
      }
    }

    function flushPending(freshKeySet: Set<string>) {
      const incoming = pendingRef.current;
      pendingRef.current = [];
      if (incoming.length === 0) return;
      setRows((prev) => [...incoming, ...prev].slice(0, MAX_ROWS));
      setFreshKeys(freshKeySet);
      window.setTimeout(() => setFreshKeys(new Set()), 700);
    }

    const interval = errorCount >= ERROR_THRESHOLD ? ERROR_BACKOFF_MS : pollIntervalMs;
    const handle = window.setInterval(tick, interval);
    return () => {
      cancelled = true;
      window.clearInterval(handle);
    };
    // intentionally re-run when paused / errorCount transitions
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, paused, errorCount, da, fact, pollIntervalMs]);

  // When unpausing, flush any pending rows the tick may have buffered.
  useEffect(() => {
    if (paused) return;
    if (pendingRef.current.length === 0) return;
    const freshKeySet = new Set(
      pendingRef.current.map((r) => rowKey(r, time_col, columns))
    );
    setRows((prev) => [...pendingRef.current, ...prev].slice(0, MAX_ROWS));
    setFreshKeys(freshKeySet);
    pendingRef.current = [];
    window.setTimeout(() => setFreshKeys(new Set()), 700);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  const statusLine = !active
    ? !isFirstPage
      ? "live feed disabled on history pages"
      : !liveSupported
      ? `live feed unavailable for ${time_col} column (non-timestamp)`
      : "live feed paused (network error)"
    : paused
    ? `paused (hover) · ${pendingRef.current.length} queued`
    : `live · polling every ${Math.round(pollIntervalMs / 1000)}s · ${rows.length} rows`;

  return (
    <div
      onMouseEnter={() => active && setPaused(true)}
      onMouseLeave={() => active && setPaused(false)}
    >
      <p className="daKpiHint" style={{ marginBottom: 8 }}>
        {active ? (
          <span
            className="liveFeedDot"
            data-paused={paused ? "true" : undefined}
            aria-hidden
          />
        ) : null}
        {statusLine}
      </p>
      <div className="tableWrap">
        <table className="decisionTable">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col} scope="col">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>
                  <em>no rows in this window</em>
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const key = rowKey(row, time_col, columns);
                const fresh = freshKeys.has(key);
                return (
                  <tr
                    key={key}
                    className="liveFeedRow"
                    data-source={da as SourceName}
                    data-fresh={fresh ? "true" : undefined}
                  >
                    {columns.map((col) => (
                      <td key={col}>{formatCell(row[col])}</td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {feedDisabled ? (
        <p className="daKpiHint" style={{ marginTop: 8 }}>
          live feed paused after repeated errors —{" "}
          <button
            type="button"
            onClick={() => {
              setErrorCount(0);
              setFeedDisabled(false);
            }}
            style={{
              background: "transparent",
              border: "1px solid var(--line, #e5e7eb)",
              borderRadius: 6,
              padding: "2px 8px",
              cursor: "pointer",
              fontSize: 11,
            }}
          >
            retry now
          </button>
        </p>
      ) : null}
    </div>
  );
}
