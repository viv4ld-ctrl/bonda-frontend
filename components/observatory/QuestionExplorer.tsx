/**
 * QuestionExplorer — master-detail "question → evidence" surface for a tab.
 *
 * Left rail = plain-language questions (no internal keys, no type tags, no
 * explanatory chrome). Click one → its evidence bundle opens on the right, in
 * Summary-style bordered cards. Evidence is a MIX (KPI tiles / bars / donut /
 * matrix / table / time-series / survival). A 24H·7D·30D·1Y range control sits
 * at the top; time-series cards that the backend can extend refetch on change,
 * the rest stay 24H and say so (honest — no fabricated history). Tooltips are
 * a custom white pill. Live numbers count up; the page's 15s refresh keeps the
 * default 24H view current.
 */
"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { Evidence, Question, Pt } from "@/lib/observatory/eigendaEvidence";
import { formatBytes } from "@/lib/observatory/honestMetrics";
import { ExploreChart, useCardHelp } from "@/components/observatory/ExploreChart";
import { RECOVERY } from "@/lib/observatory/archival";

const FAIL_PAL = ["var(--red)", "var(--amber)", "var(--terracotta, #a23b1e)", "var(--purple)", "var(--cyan)", "var(--subtle)"];

// client-fetched categorical breakdown — e.g. "why retrieval fails", as bars or donut
function FetchBars({ metric, countLabel = "events", da, display = "bars" }: { metric: string; countLabel?: string; da: string; display?: "bars" | "donut" }) {
  const { show, hide } = useTip();
  const [data, setData] = useState<{ reasons: { label: string; n: number }[]; total: number } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/da/${da}/series?metric=${metric}&hours=24`)
      .then((r) => (r.ok ? r.json() : { reasons: [], total: 0 }))
      .then((j) => { if (alive) setData({ reasons: Array.isArray(j.reasons) ? j.reasons : [], total: Number(j.total) || 0 }); })
      .catch(() => { if (alive) setData({ reasons: [], total: 0 }); });
    return () => { alive = false; };
  }, [metric, da]);
  if (!data) return <p className="qeEmptyInline">loading…</p>;
  if (!data.reasons.length) return <p className="qeEmptyInline">no failures recorded in the last 24h.</p>;
  const failed = data.reasons.reduce((s, r) => s + r.n, 0);
  const head = <p className="qeFbHead">{failed.toLocaleString()} failed of {data.total.toLocaleString()} {countLabel} · 24h</p>;

  if (display === "donut") {
    const total = failed || 1;
    const R = 62, r = 40, cx = 90, cy = 90;
    let a0 = -Math.PI / 2;
    const arc = (frac: number) => { const a1 = a0 + frac * Math.PI * 2; const p = (ang: number, rad: number) => `${cx + rad * Math.cos(ang)} ${cy + rad * Math.sin(ang)}`; const large = frac > 0.5 ? 1 : 0; const d = `M ${p(a0, R)} A ${R} ${R} 0 ${large} 1 ${p(a1, R)} L ${p(a1, r)} A ${r} ${r} 0 ${large} 0 ${p(a0, r)} Z`; a0 = a1; return d; };
    return (
      <>{head}
        <div className="qeDonut">
          <svg viewBox="0 0 180 180" width="180" height="180" role="img" aria-label="failure reasons">
            {data.reasons.map((rr, i) => {
              const frac = rr.n / total;
              const col = FAIL_PAL[i % FAIL_PAL.length];
              const hov = `<b>${(frac * 100).toFixed(1)}%</b><span class="qeTk">${rr.label} · ${rr.n.toLocaleString()}</span>`;
              // A single ≈100% slice is a full circle, and an SVG arc whose start
              // point equals its end point renders nothing — so draw the ring as a
              // stroked circle instead of the (degenerate) arc path.
              return frac >= 0.9999 ? (
                <circle key={i} cx={cx} cy={cy} r={(R + r) / 2} fill="none" stroke={col} strokeWidth={R - r} strokeOpacity={0.9}
                  onMouseMove={(e) => show(e, hov)} onMouseLeave={hide} />
              ) : (
                <path key={i} d={arc(frac)} fill={col} fillOpacity={0.9}
                  onMouseMove={(e) => show(e, hov)} onMouseLeave={hide} />
              );
            })}
            <text x={90} y={86} textAnchor="middle" className="qeDonutC">{failed.toLocaleString()}</text>
            <text x={90} y={104} textAnchor="middle" className="qeDonutCsub">failed</text>
          </svg>
          <div className="qeLegend">{data.reasons.map((rr, i) => (<span key={i}><i style={{ background: FAIL_PAL[i % FAIL_PAL.length] }} />{rr.label}<em>{((rr.n / total) * 100).toFixed(1)}%</em></span>))}</div>
        </div>
      </>
    );
  }

  const max = Math.max(1, ...data.reasons.map((rr) => rr.n));
  return (
    <>{head}
      <div className="qeBars">
        {data.reasons.map((rr, i) => (
          <div className="qeBar" key={i}>
            <span className="qeBarLb">{rr.label}</span>
            <span className="qeBarTk"><span className="qeBarFl" style={{ width: `${Math.max(2, (rr.n / max) * 100)}%`, background: "var(--red)" }} /></span>
            <span className="qeBarVl mono">{rr.n.toLocaleString()}<em> {((rr.n / failed) * 100).toFixed(0)}%</em></span>
          </div>))}
      </div>
    </>
  );
}

// ── white tooltip (shared) ───────────────────────────────────────────────────
type TipFn = (e: React.MouseEvent, html: string) => void;
const TipCtx = createContext<{ show: TipFn; hide: () => void }>({ show: () => {}, hide: () => {} });
const useTip = () => useContext(TipCtx);

function fmtUnit(n: number, unit?: string, decimals?: number): string {
  if (!Number.isFinite(n)) return "—";
  if (unit === "B") return formatBytes(n);
  const d = decimals ?? (Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 1 ? 1 : 2);
  return unit === "%" ? `${n.toFixed(d)}%` : unit ? `${n.toFixed(d)} ${unit}` : n.toFixed(d);
}

// ── chart primitives ─────────────────────────────────────────────────────────
const W = 880, PADL = 40, PADR = 10;

function TimeSeries({ ev, pts }: { ev: Extract<Evidence, { kind: "timeseries" }>; pts: Pt[] }) {
  const { show, hide } = useTip();
  const H = 150, PADB = 22, PADT = 12;
  if (!pts.length) return <p className="qeEmptyInline">no data in this range.</p>;
  const ys = pts.map((p) => p.y);
  let mx = Math.max(...ys), mn = Math.min(...ys);
  if (ev.band) { mx = Math.max(mx, ev.band.value); mn = Math.min(mn, ev.band.value); }
  const hasNeg = mn < 0; const pad = (mx - mn) * 0.18 || Math.abs(mx) * 0.1 || 1;
  mx += pad; mn = hasNeg ? mn - pad * 0.4 : Math.max(0, mn - pad * 0.4);
  const sx = (i: number) => PADL + (i / Math.max(1, pts.length - 1)) * (W - PADL - PADR);
  const sy = (v: number) => H - PADB - ((v - mn) / (mx - mn || 1)) * (H - PADB - PADT);
  const c = ev.series[0].color;
  const d = pts.map((p, i) => `${i ? "L" : "M"} ${sx(i).toFixed(1)} ${sy(p.y).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="qeSvg" role="img" aria-label={ev.title}>
      {[0, 0.5, 1].map((f) => { const v = mn + (mx - mn) * f; return (
        <g key={f}><line x1={PADL} y1={sy(v)} x2={W - PADR} y2={sy(v)} className="qeGl" /><text x={PADL - 5} y={sy(v) + 3} className="qeAx" textAnchor="end">{fmtUnit(v, ev.unit, ev.decimals)}</text></g>); })}
      {ev.band ? (<g><line x1={PADL} y1={sy(ev.band.value)} x2={W - PADR} y2={sy(ev.band.value)} className="qeBand" /><text x={W - PADR} y={sy(ev.band.value) - 4} className="qeAx" textAnchor="end" fill="var(--green)">{ev.band.label}</text></g>) : null}
      {ev.fill ? <path d={`${d} L ${sx(pts.length - 1)} ${H - PADB} L ${sx(0)} ${H - PADB} Z`} fill={c} fillOpacity={0.09} /> : null}
      <path d={d} fill="none" stroke={c} strokeWidth={2} />
      <rect x={PADL} y={0} width={W - PADL - PADR} height={H} fill="transparent"
        onMouseMove={(e) => { const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect(); const fx = ((e.clientX - r.left) / r.width) * W; const i = Math.max(0, Math.min(pts.length - 1, Math.round(((fx - PADL) / (W - PADL - PADR)) * (pts.length - 1)))); show(e, `<b>${fmtUnit(pts[i].y, ev.unit, ev.decimals)}</b><span class="qeTk">${pts[i].x}</span>`); }}
        onMouseLeave={hide} />
    </svg>
  );
}

function Survival({ ev }: { ev: Extract<Evidence, { kind: "survival" }> }) {
  const { show, hide } = useTip();
  const H = 160, PADB = 26, PADT = 12, b = ev.buckets;
  if (!b.length) return <p className="qeEmptyInline">no buckets.</p>;
  const lo = Math.min(90, ...b.map((x) => x.rate));
  const sx = (i: number) => PADL + (i / Math.max(1, b.length - 1)) * (W - PADL - PADR);
  const sy = (v: number) => H - PADB - ((v - lo) / (100 - lo || 1)) * (H - PADB - PADT);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="qeSvg" role="img" aria-label={ev.title}>
      {[lo, (lo + 100) / 2, 100].map((v, k) => (<g key={k}><line x1={PADL} y1={sy(v)} x2={W - PADR} y2={sy(v)} className="qeGl" /><text x={PADL - 5} y={sy(v) + 3} className="qeAx" textAnchor="end">{v.toFixed(0)}%</text></g>))}
      <path d={b.map((x, i) => `${i ? "L" : "M"} ${sx(i)} ${sy(x.rate)}`).join(" ")} fill="none" stroke="var(--green)" strokeWidth={2.4} />
      {b.map((x, i) => (<g key={i} onMouseMove={(e) => show(e, `<b>${x.rate.toFixed(2)}%</b><span class="qeTk">${x.label}${x.n != null ? ` · ${x.n.toLocaleString()} probes` : ""}</span>`)} onMouseLeave={hide}>
        <circle cx={sx(i)} cy={sy(x.rate)} r={4.5} fill={x.rate < 99 ? "var(--amber)" : "var(--green)"} /><text x={sx(i)} y={H - 8} className="qeAx" textAnchor="middle">{x.label}</text></g>))}
    </svg>
  );
}

function Donut({ ev }: { ev: Extract<Evidence, { kind: "donut" }> }) {
  const { show, hide } = useTip();
  const total = ev.slices.reduce((s, x) => s + x.value, 0) || 1;
  const R = 62, r = 40, cx = 90, cy = 90;
  let a0 = -Math.PI / 2;
  const arc = (frac: number) => { const a1 = a0 + frac * Math.PI * 2; const p = (ang: number, rad: number) => `${cx + rad * Math.cos(ang)} ${cy + rad * Math.sin(ang)}`; const large = frac > 0.5 ? 1 : 0; const d = `M ${p(a0, R)} A ${R} ${R} 0 ${large} 1 ${p(a1, R)} L ${p(a1, r)} A ${r} ${r} 0 ${large} 0 ${p(a0, r)} Z`; a0 = a1; return d; };
  return (
    <div className="qeDonut">
      <svg viewBox="0 0 180 180" width="180" height="180" role="img" aria-label={ev.title}>
        {ev.slices.map((s, i) => (<path key={i} d={arc(s.value / total)} fill={s.color || "var(--accent)"} fillOpacity={0.9} onMouseMove={(e) => show(e, `<b>${((s.value / total) * 100).toFixed(1)}%</b><span class="qeTk">${s.label} · ${s.value.toLocaleString()}</span>`)} onMouseLeave={hide} />))}
        <text x={90} y={86} textAnchor="middle" className="qeDonutC">{ev.center}</text>
        {ev.centerSub ? <text x={90} y={104} textAnchor="middle" className="qeDonutCsub">{ev.centerSub}</text> : null}
      </svg>
      <div className="qeLegend">{ev.slices.map((s, i) => (<span key={i}><i style={{ background: s.color || "var(--accent)" }} />{s.label}<em>{((s.value / total) * 100).toFixed(1)}%</em></span>))}</div>
    </div>
  );
}

function Bars({ ev }: { ev: Extract<Evidence, { kind: "bars" }> }) {
  const { show, hide } = useTip();
  const max = ev.max ?? Math.max(1, ...ev.bars.map((b) => b.value));
  return (
    <div className="qeBars">
      {ev.bars.map((b, i) => (
        <div className="qeBar" key={i} onMouseMove={(e) => show(e, `<b>${fmtUnit(b.value, ev.unit)}</b><span class="qeTk">${b.label}${b.sub ? ` · ${b.sub}` : ""}</span>`)} onMouseLeave={hide}>
          <span className="qeBarLb">{b.label}</span>
          <span className="qeBarTk"><span className="qeBarFl" style={{ width: `${Math.max(2, (b.value / max) * 100)}%`, background: b.color || "var(--accent)" }} /></span>
          <span className="qeBarVl">{fmtUnit(b.value, ev.unit)}{b.sub ? <em> {b.sub}</em> : null}</span>
        </div>))}
    </div>
  );
}

function Matrix({ ev }: { ev: Extract<Evidence, { kind: "matrix" }> }) {
  const { show, hide } = useTip();
  const color = (v: number | null) =>
    v == null ? "var(--surface-fog)"
      : v >= 99 ? "var(--green)"
      : v >= 95 ? "var(--cyan)"
      : v >= 85 ? "var(--amber)"
      : v >= 70 ? "#c2682a"
      : "var(--red)";
  return (
    <div className="qeMx" style={{ gridTemplateColumns: `minmax(80px,1.4fr) repeat(${ev.cols.length}, 1fr)` }}>
      <div className="qeMxHd" />
      {ev.cols.map((c, i) => (<div className="qeMxHd" key={i}>{c}</div>))}
      {ev.rows.map((rlab, ri) => (
        <span key={ri} style={{ display: "contents" }}>
          <div className="qeMxRh">{rlab}</div>
          {ev.cells[ri].map((cell, ci) => (<div className="qeMxCell" key={ci} style={{ background: color(cell.v), color: cell.v == null ? "var(--subtle)" : "#fff" }}
            onMouseMove={(e) => show(e, `<b>${cell.v != null ? cell.v.toFixed(1) + "%" : "not in quorum"}</b><span class="qeTk">${ev.rows[ri]} · ${ev.cols[ci]}${cell.sub ? ` · ${cell.sub} probes` : ""}</span>`)} onMouseLeave={hide}>{cell.t}</div>))}
        </span>))}
    </div>
  );
}

function Table({ ev }: { ev: Extract<Evidence, { kind: "table" }> }) {
  return (
    <div className="qeTblWrap">
      <table className="qeTbl"><thead><tr>{ev.head.map((h, i) => (<th key={i} className={i ? "num" : ""}>{h}</th>))}</tr></thead>
        <tbody>{ev.rows.map((r, ri) => (<tr key={ri}>{r.map((c, ci) => (<td key={ci} className={ci ? "num mono" : ""}>{c}</td>))}</tr>))}</tbody></table>
    </div>
  );
}

function Kpi({ ev }: { ev: Extract<Evidence, { kind: "kpi" }> }) {
  return (<div className="qeKpis">{ev.items.map((it, i) => (
    <div className="qeKpi" data-s={it.state || ""} key={i}><div className="qeKpiV">{it.value}{it.sub ? <small> {it.sub}</small> : null}</div>{it.below ? <div className="qeKpiB">{it.below.value}{it.below.note ? <em>{it.below.note}</em> : null}</div> : null}<div className="qeKpiK">{it.label}</div></div>))}</div>);
}

// sparse-event timeline — e.g. reorgs: x = time, y = depth, dot size = blobs hit
function Scatter({ ev }: { ev: Extract<Evidence, { kind: "scatter" }> }) {
  const { show, hide } = useTip();
  const W = 880, H = 150, PADL = 36, PADR = 12, PADB = 24, PADT = 16;
  const sy = (v: number) => H - PADB - (v / (ev.yMax || 1)) * (H - PADB - PADT);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="qeSvg" role="img" aria-label={ev.title}>
      {Array.from({ length: ev.yMax }, (_, k) => k + 1).map((v) => (
        <g key={v}><line x1={PADL} y1={sy(v)} x2={W - PADR} y2={sy(v)} className="qeGl" /><text x={PADL - 5} y={sy(v) + 3} className="qeAx" textAnchor="end">{ev.yLabel[0]}{v}</text></g>))}
      <line x1={PADL} y1={sy(0)} x2={W - PADR} y2={sy(0)} className="qeGl" />
      {ev.points.map((p, i) => (
        <circle key={i} cx={PADL + p.x * (W - PADL - PADR)} cy={sy(p.y)} r={4 + p.size * 0.8} fill="var(--red)" fillOpacity={0.6}
          onMouseMove={(e) => show(e, `<b>${ev.yLabel} ${p.y}</b><span class="qeTk">${p.label} · ${p.size} ${ev.sizeLabel ?? "blobs"}</span>`)} onMouseLeave={hide} />))}
    </svg>
  );
}

// ── evidence card ────────────────────────────────────────────────────────────
function EvidenceCard({ ev, da }: { ev: Evidence; da: string }) {
  const help = (ev as { help?: string }).help;
  const title = "title" in ev ? ev.title : undefined;
  // No floating ⓘ anywhere — help reveals on hovering the title row, or the
  // whole card when a card has no title.
  const cardHelp = useCardHelp(help);

  // row: a side-by-side grid of cards
  if (ev.kind === "row")
    return <div className="qeRow">{ev.items.map((it, i) => <EvidenceCard key={i} ev={it} da={da} />)}</div>;

  // explorable charts are self-contained; their title carries the help hover
  if (ev.kind === "explore")
    return (<section className="qeCard qeCardExplore"><ExploreChart metric={ev.metric} title={ev.title} note={ev.note} unit={ev.unit} series={ev.series} countLabel={ev.countLabel} help={ev.help} daBase={da} /></section>);

  const body = (() => {
    switch (ev.kind) {
      case "kpi": return <Kpi ev={ev} />;
      case "bars": return <Bars ev={ev} />;
      case "donut": return <Donut ev={ev} />;
      case "matrix": return <Matrix ev={ev} />;
      case "table": return <Table ev={ev} />;
      case "survival": return <Survival ev={ev} />;
      case "scatter": return <Scatter ev={ev} />;
      case "timeseries": return <TimeSeries ev={ev} pts={ev.series[0].pts} />;
      case "fetchbars": return <FetchBars metric={ev.metric} countLabel={ev.countLabel} da={da} display={ev.display} />;
      case "empty": return <p className="qeEmptyInline">{ev.note}</p>;
    }
  })();

  const note = "note" in ev ? ev.note : undefined;
  const hoverHeader = !!(title && help);
  const hoverCard = !title && !!help;
  return (
    <section className={`qeCard${hoverCard ? " qeCardHelpable" : ""}`} {...(hoverCard ? cardHelp.handlers : {})}>
      {title && (
        <header className={`qeCardHd${hoverHeader ? " qeHelpHd" : ""}`} {...(hoverHeader ? cardHelp.handlers : {})}>
          <h3>{title}</h3>
          {note && ev.kind !== "empty" ? <span className="qeNote">{note}</span> : null}
        </header>
      )}
      {body}
      {ev.kind === "survival" && (() => {
        const rec = RECOVERY[da];
        if (!rec || rec.retainers.length === 0) return null;
        return (
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 8 }}>
            {rec.retainers.map((r) => (
              <a key={r.name} className="adOpDoc" href={r.url} target="_blank" rel="noopener noreferrer">
                Recover: {r.name} ↗
              </a>
            ))}
          </div>
        );
      })()}
      {cardHelp.node}
    </section>
  );
}

// ── explorer ─────────────────────────────────────────────────────────────────
export function QuestionExplorer({ questions, accent, da }: { questions: Question[]; accent?: string; da: string }) {
  const [sel, setSel] = useState(0);
  const [tip, setTip] = useState<{ x: number; y: number; html: string } | null>(null);
  const show: TipFn = (e, html) => setTip({ x: e.clientX, y: e.clientY, html });
  const hide = () => setTip(null);
  const active = questions[sel];

  return (
    <TipCtx.Provider value={{ show, hide }}>
      <div className="qe" style={accent ? ({ "--accent": accent } as React.CSSProperties) : undefined}>
        <div className="qeRail">
          {questions.map((qq, i) => (
            <button key={i} type="button" className={`qeQrow${i === sel ? " on" : ""}`} onClick={() => setSel(i)}>
              <div className="qeQq">{qq.q}</div>
              <div className="qeQm">{qq.meaning}</div>
            </button>))}
        </div>
        <div className="qeDetail">
          <div className="qeDhd"><h2 className="qeDtitle">{active.q}</h2></div>
          <div className="qeCards" key={sel}>
            {active.evidence.map((ev, i) => (<EvidenceCard key={i} ev={ev} da={da} />))}
          </div>
        </div>
      </div>
      {tip && <div className="qeTip" style={{ left: tip.x + 14, top: tip.y - 12 }} dangerouslySetInnerHTML={{ __html: tip.html }} />}
    </TipCtx.Provider>
  );
}
