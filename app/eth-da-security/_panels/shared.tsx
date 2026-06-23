"use client";

import { useEffect, useState, useRef } from "react";

export type Tone = "ok" | "warn" | "critical" | undefined;

export function toneCls(t: Tone): string {
  return t === "critical"
    ? "text-accent-red"
    : t === "warn"
    ? "text-accent-yellow"
    : t === "ok"
    ? "text-accent-green"
    : "text-ink";
}

// ─── InfoTooltip ─────────────────────────────────────────────────────────
// ⓘ 아이콘. hover 시 설명 팝오버.
export function InfoTooltip({ text }: { text: string }) {
  const [show, setShow] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  return (
    <span
      ref={ref}
      className="ethInfoTip"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
    >
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="ethInfoIcon">
        <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 7v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="8" cy="5" r="0.75" fill="currentColor" />
      </svg>
      {show && (
        <span className="ethInfoBubble">
          {text}
        </span>
      )}
    </span>
  );
}

// ─── Card ────────────────────────────────────────────────────────────────
// 리뉴얼: title + ⓘ info + 우측 headline value
export function Card({
  title,
  subtitle,
  info,
  headline,
  headlineTone,
  children,
  wide,
}: {
  title: string;
  /** @deprecated — use `info` instead for ⓘ tooltip */
  subtitle?: string;
  /** ⓘ hover 설명 */
  info?: string;
  /** 우측 상단에 크게 표시되는 핵심 숫자 */
  headline?: string;
  headlineTone?: Tone;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className={`ethCard ${wide ? "lg:col-span-2" : ""}`}
    >
      <div className="ethCardHeader">
        <div className="ethCardTitleRow">
          <h3 className="ethCardTitle">{title}</h3>
          {info && <InfoTooltip text={info} />}
        </div>
        {headline && (
          <div className={`ethCardHeadline ${toneCls(headlineTone)}`}>
            {headline}
          </div>
        )}
      </div>
      {subtitle && (
        <p className="text-sm text-muted mt-1 mb-3 leading-relaxed">{subtitle}</p>
      )}
      {children}
    </div>
  );
}

// ─── StatTile ────────────────────────────────────────────────────────────
export function StatTile({
  label,
  value,
  sub,
  tone,
  info,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: Tone;
  info?: string;
}) {
  return (
    <div className="ethStatTile">
      <div className="ethStatLabel">
        {label}
        {info && <InfoTooltip text={info} />}
      </div>
      <div className={`ethStatValue ${toneCls(tone)}`}>
        {value}
      </div>
      {sub && <div className="ethStatSub">{sub}</div>}
    </div>
  );
}

// Generic fetch hook used by every panel. Polls every `intervalMs` ms.
// `initial` (optional) seeds the first render with server-fetched data so the
// panel paints filled instead of flashing "—" until the first client poll
// resolves — matches the server-prop pattern the other 3 DAs already use.
export function useApi<T>(type: string, intervalMs = 30_000, initial: T | null = null) {
  const [data, setData] = useState<T | null>(initial);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(initial == null);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const r = await fetch(`/api/da/ethereum/security?type=${type}`, {
          cache: "no-store",
        });
        const j = await r.json();
        if (cancelled) return;
        if (!r.ok) throw new Error(j?.error || `HTTP ${r.status}`);
        setData(j);
        setErr(null);
      } catch (e) {
        if (!cancelled) setErr(String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    const id = setInterval(run, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [type, intervalMs]);

  return { data, err, loading };
}

export function Loading() {
  return (
    <div className="ethLoadingShimmer">
      <div className="ethShimmerBar" style={{ width: "60%" }} />
      <div className="ethShimmerBar" style={{ width: "40%" }} />
      <div className="ethShimmerBar" style={{ width: "80%" }} />
    </div>
  );
}

export function ErrBox({ msg }: { msg: string }) {
  return (
    <div className="ethErrBox">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="shrink-0">
        <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 5v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="8" cy="11.5" r="0.75" fill="currentColor" />
      </svg>
      <span>{msg}</span>
    </div>
  );
}

// ─── MiniDonut ──────────────────────────────────────────────────────────
// SVG 도넛 링. pct(0-100), size px, color 지정.
export function MiniDonut({
  pct,
  size = 44,
  stroke = 5,
  color,
  label,
}: {
  pct: number;
  size?: number;
  stroke?: number;
  color: string;
  label?: string;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.min(Math.max(pct, 0), 100) / 100);
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line-soft, #eee)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke={color} strokeWidth={stroke}
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset .5s ease" }}
        />
      </svg>
      {label && (
        <span style={{
          position: "absolute", inset: 0,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: size < 40 ? 8 : 10, fontWeight: 700,
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          color: "var(--ink)",
          transform: "rotate(0deg)",
        }}>
          {label}
        </span>
      )}
    </div>
  );
}

export function fmtMs(ms?: number | null): string {
  if (ms == null) return "—";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

export function fmtWei(weiStr?: string | number | null): string {
  if (weiStr == null) return "—";
  const w = typeof weiStr === "string" ? Number(weiStr) : weiStr;
  if (!isFinite(w)) return "—";
  if (w < 1) return `${w} wei`;
  if (w < 1e3) return `${w.toFixed(0)} wei`;
  if (w < 1e9) return `${(w / 1e3).toFixed(2)} kwei`;
  if (w < 1e15) return `${(w / 1e9).toFixed(3)} gwei`;
  return `${(w / 1e18).toExponential(2)} ETH`;
}

// ─── Chart tooltip ───────────────────────────────────────────────────────
export const colors = {
  blue: "#2563eb",
  green: "#16a34a",
  yellow: "#d97706",
  red: "#dc2626",
  purple: "#7c3aed",
  cyan: "#0891b2",
  grid: "#f0f0f0",
  axis: "#94a3b8",
  tooltipBg: "#ffffff",
  tooltipBorder: "#e5e7eb",
};

export const tooltipStyle: React.CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e5e7eb",
  borderRadius: 10,
  fontSize: 11.5,
  fontWeight: 500,
  boxShadow: "0 12px 28px rgba(15,23,42,0.16)",
  color: "#475569",
  padding: "10px 12px",
};
