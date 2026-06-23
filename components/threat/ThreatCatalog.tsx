"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  type Threat,
  type Severity,
  type ReferenceContext,
  type LiveSignal,
  type Reference,
  CLASSIFICATION_ORDER,
  CLASSIFICATION_BY_KEY,
  threatCategory,
  resolveSeverity,
  isResolved,
  parseReferences,
} from "@/lib/threat-model";
import { dfdImageFor } from "@/lib/dfd-image-map";
import { StaticDfd, type DfdHighlight } from "@/components/dfd/StaticDfd";
import { ThreatCard } from "./ThreatCard";
import { ThreatDetailPanel } from "./ThreatDetailPanel";

type Decorated = {
  threat: Threat;
  catKey: string;
  sev: Severity;
  resolved: boolean;
  refs: Reference[];
  live: LiveSignal | null;
};

function toggle<T>(set: Set<T>, v: T): Set<T> {
  const next = new Set(set);
  if (next.has(v)) next.delete(v);
  else next.add(v);
  return next;
}

export type ThreatCatalogProps = {
  threats: Threat[];
  refCtx: ReferenceContext;
  liveSignals: Record<string, LiveSignal | null>;
  label: string;
  metaLine: string;
  /** DA slug — enables DFD entity chips on each ThreatCard. */
  da?: string;
  /** Optional DFD diagram to render between summary and filters. */
  dfd?: React.ReactNode;
};

export function ThreatCatalog({
  threats,
  refCtx,
  liveSignals,
  da,
  dfd,
}: ThreatCatalogProps) {
  const t = useTranslations();

  const decorated = useMemo<Decorated[]>(
    () =>
      threats.map((t) => ({
        threat: t,
        catKey: threatCategory(t).key,
        sev: resolveSeverity(t),
        resolved: isResolved(t),
        refs: parseReferences(t.references, refCtx),
        live: liveSignals[t.SID] ?? null,
      })),
    [threats, refCtx, liveSignals]
  );

  const summary = useMemo(() => {
    const catCounts = new Map<string, number>();
    let vulnCount = 0;
    let critical = 0;
    let verified = 0;
    let live = 0;
    let resolved = 0;
    for (const d of decorated) {
      catCounts.set(d.catKey, (catCounts.get(d.catKey) ?? 0) + 1);
      if (d.threat.classification === "Vulnerability") vulnCount += 1;
      if (d.sev.key === "critical") critical += 1;
      if ((d.threat.verification_status ?? "").includes("verified")) verified += 1;
      if (d.live) live += 1;
      if (d.resolved) resolved += 1;
    }
    return { catCounts, vulnCount, critical, verified, live, resolved };
  }, [decorated]);

  const hasDfd = !!da && ["eigenda", "ethereum", "celestia", "avail"].includes(da);

  const [cats, setCats] = useState<Set<string>>(new Set());
  const [highlight, setHighlight] = useState<DfdHighlight>(null);
  const [selectedSid, setSelectedSid] = useState<string | null>(null);

  // Draggable splitter: left/right column split as a fraction of total width.
  const SPLIT_MIN = 0.32;
  const SPLIT_MAX = 0.72;
  const layoutRef = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(0.64);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const raw = window.localStorage.getItem("bonda.threatSplit");
    const v = raw ? parseFloat(raw) : NaN;
    if (!Number.isNaN(v) && v >= SPLIT_MIN && v <= SPLIT_MAX) setSplit(v);
  }, []);

  const onSplitterDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    document.body.classList.add("threatResizing");
  }, []);

  const onSplitterMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const rect = layoutRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const frac = (e.clientX - rect.left) / rect.width;
    setSplit(Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, frac)));
  }, [dragging]);

  const onSplitterUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    setDragging(false);
    document.body.classList.remove("threatResizing");
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* noop */ }
    setSplit((s) => {
      try { window.localStorage.setItem("bonda.threatSplit", String(s)); } catch { /* noop */ }
      return s;
    });
  }, []);

  const handleHighlightDone = useCallback(() => setHighlight(null), []);

  // Click a scenario card → highlight its DFD node + show detail below the DFD.
  const handleSelect = useCallback(
    (sid: string) => {
      setSelectedSid(sid);
      if (hasDfd && da) {
        const info = dfdImageFor(da, sid);
        if (info) setHighlight({ diagram: info.ref.diagram, step: info.ref.step, node: info.ref.node });
      }
    },
    [hasDfd, da],
  );

  // Category chips (threatCatRow) are the only remaining filter. Order mirrors
  // GitBook: the JSON datasets are stored in GitBook nav order (category groups
  // vulnerability → operational risk → governance → design note, page order
  // within each), and the filter preserves that source order.
  const filtered = useMemo(
    () => decorated.filter((d) => !cats.size || cats.has(d.catKey)),
    [decorated, cats],
  );

  const selected = useMemo(
    () => decorated.find((d) => d.threat.SID === selectedSid) ?? null,
    [decorated, selectedSid],
  );

  return (
    <div className="threatCatalog">
      <section className="threatSummary threatSummaryBar">
            <div className="threatSummaryStats">
              <Stat label="Findings" value={String(threats.length)} />
              {CLASSIFICATION_ORDER.map((key) => {
                const cat = CLASSIFICATION_BY_KEY[key];
                return (
                  <Stat
                    key={key}
                    label={cat.label}
                    value={String(summary.catCounts.get(key) ?? 0)}
                    accent={cat.color}
                  />
                );
              })}
            </div>
            <div className="threatCatRow">
              {CLASSIFICATION_ORDER.map((key) => {
                const n = summary.catCounts.get(key) ?? 0;
                if (n === 0) return null;
                const cat = CLASSIFICATION_BY_KEY[key];
                const active = cats.has(key);
                return (
                  <button
                    key={key}
                    type="button"
                    className={`threatCatChip clickable${active ? " active" : ""}`}
                    style={{ color: cat.color, borderColor: cat.color }}
                    onClick={() => setCats((s) => toggle(s, key))}
                  >
                    <strong>{cat.label}</strong>
                    <span className="threatCatCount">{n}</span>
                    {TIER_MSG[key] && (
                      <span className="tierTip" role="tooltip">
                        <span className="tierTipLabel" style={{ color: cat.color }}>{cat.label}</span>
                        {t(TIER_MSG[key])}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
      </section>

      <div
        className={`threatLayout${hasDfd || dfd ? "" : " solo"}`}
        ref={layoutRef}
        style={{ "--threat-left": `${split}fr`, "--threat-right": `${1 - split}fr` } as React.CSSProperties}
      >
        <div className="threatMain">
          <div className="threatList">
            <p className="threatListCount">
              {filtered.length === threats.length
                ? t("threat.scenarioCount", { n: threats.length })
                : t("threat.scenarioFiltered", { shown: filtered.length, total: threats.length })}
            </p>
            {filtered.map((d, i) => (
              <ThreatCard
                key={d.threat.SID}
                threat={d.threat}
                category={threatCategory(d.threat)}
                severity={d.sev}
                resolved={d.resolved}
                refs={d.refs}
                da={da}
                index={i + 1}
                selected={d.threat.SID === selectedSid}
                onSelect={() => handleSelect(d.threat.SID)}
              />
            ))}
            {filtered.length === 0 && <div className="panel threatEmpty">No threats match the filters.</div>}
          </div>
        </div>

        {(hasDfd || dfd) && (
          <div
            className={`threatSplitter${dragging ? " dragging" : ""}`}
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize scenario and diagram columns"
            onPointerDown={onSplitterDown}
            onPointerMove={onSplitterMove}
            onPointerUp={onSplitterUp}
          />
        )}

        {(hasDfd || dfd) && (
          <aside className="threatAside">
            {hasDfd ? (
              <StaticDfd da={da!} highlight={highlight} onHighlightDone={handleHighlightDone} />
            ) : dfd}
            {selected ? (
              <ThreatDetailPanel
                threat={selected.threat}
                category={threatCategory(selected.threat)}
                da={da}
                onClose={() => setSelectedSid(null)}
              />
            ) : (
              <p className="threatAsideHint">{t("threat.asideHint")}</p>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}

/** Tier → message key for the ~2-line definitions shown on chip hover
 *  (full criteria on GitBook). Localized via next-intl (threat.tier*). */
const TIER_MSG: Record<string, string> = {
  vuln: "threat.tierVuln",
  oprisk: "threat.tierOprisk",
  govobs: "threat.tierGovobs",
  design: "threat.tierDesign",
};

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="threatStat">
      <span className="threatStatValue" style={accent ? { color: accent } : undefined}>
        {value}
      </span>
      <span className="threatStatLabel">{label}</span>
    </div>
  );
}
