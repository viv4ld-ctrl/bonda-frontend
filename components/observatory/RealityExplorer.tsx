/**
 * Reality explorer — 5-axis verdict, SCROLLYTELLING layout (Direction 02 x 05).
 *
 * Left rail floats a clean pentagon — no card box — that stays pinned +
 * centered through the whole scroll, with a compact breakdown index beneath
 * it. The right column is one continuous narrative (no per-axis card boxes);
 * as each axis enters the viewport the radar highlights it, the breakdown
 * index marks it active, and the stakes/steps reveal.
 *
 * Degrades gracefully: no JS -> content visible; reduced-motion -> static.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Locale } from "@/i18n/locale";
import { localizeAxes, localizeRadarAxes, type AxisId } from "@/lib/observatory/axes";
import { AXIS_BAND_COLOR, AXIS_BAND_CSS } from "@/lib/observatory/baselines";
import { AXIS_QUESTION } from "@/lib/observatory/axis-narrative";
import { AXIS_STEPS } from "@/lib/observatory/axis-steps";
import { opRisksForAxis } from "@/lib/observatory/axis-oprisks";
import { DA_ARCHITECTURE } from "@/lib/observatory/da-architecture";
import { RECOVERY } from "@/lib/observatory/archival";
import { gitbookDaUrl, gitbookBaselineUrl } from "@/lib/gitbook";
import { DA_META, type DaId } from "@/lib/observatory/da-meta";
import { StarRating } from "@/components/observatory/StarRating";
import { RoughRadar } from "@/components/observatory/RoughRadar";
import type { AxisScore } from "@/lib/observatory/reality";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export function RealityExplorer({ da, scores }: { da: DaId; scores: AxisScore[] }) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<string | null>(null);
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const axes = localizeAxes(t);
  const radarAxes = localizeRadarAxes(t);
  const meta = DA_META[da];
  const questions = AXIS_QUESTION[locale][da];
  const byId = (id: string) => scores.find((s) => s.axisId === id);

  const activeId = active ?? axes[0]?.id ?? null;
  const activeAx = axes.find((a) => a.id === activeId);
  const activeSc = activeId ? byId(activeId) : undefined;

  /* scroll-driven active axis + reveals (GSAP ScrollTrigger) */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const firstStep = root.querySelector(".rxStep");
    if (firstStep) setActive(firstStep.getAttribute("data-axis"));

    const ctx = gsap.context(() => {
      const steps = gsap.utils.toArray<HTMLElement>(".rxStep");
      steps.forEach((st) => {
        const id = st.getAttribute("data-axis");
        ScrollTrigger.create({
          trigger: st,
          start: "top 55%",
          end: "bottom 45%",
          onEnter: () => setActive(id),
          onEnterBack: () => setActive(id),
        });
        if (!reduced) {
          const els = st.querySelectorAll(".adHdBand, .adFails, .adSteps > li, .adScoreLink");
          gsap.set(els, { opacity: 0, y: 20 });
          ScrollTrigger.create({
            trigger: st,
            start: "top 72%",
            once: true,
            onEnter: () => gsap.to(els, { opacity: 1, y: 0, duration: 0.55, stagger: 0.05, ease: "power3.out" }),
          });
        }
      });
    }, root);

    const onResize = () => {
      ScrollTrigger.refresh();
    };
    window.addEventListener("resize", onResize);
    const raf = requestAnimationFrame(() => ScrollTrigger.refresh());
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        ScrollTrigger.refresh();
      });
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="stack rxRoot" ref={rootRef} style={{ "--rx-accent": meta.brand } as React.CSSProperties}>
      {/* architecture overview — framed editorial box */}
      <section className="rxArchBox">
        <div className="rxArchHd">
          <h2>{t("reality.archTitle", { name: meta.name })}</h2>
          <a className="rxDocLink" href={gitbookDaUrl(da)} target="_blank" rel="noopener noreferrer">
            GitBook ↗
          </a>
        </div>
        <div className="rxArch">
          {DA_ARCHITECTURE[locale][da].map((p, i) => (
            <p key={i} className="rxArchP">{p}</p>
          ))}
        </div>
      </section>

      {/* scrollytelling: floating sticky pentagon (left) + continuous narrative (right) */}
      <div className="rxScrolly">
        <aside className="rxSticky">
          <div className="rxStage">
            <RoughRadar
              axes={radarAxes}
              scores={scores}
              brand={meta.brand}
              size={340}
              activeAxis={activeId}
              ariaLabel={t("radar.ariaFilled")}
            />
            <div className="rxReadout">
              <div className="rxReadoutMain">
                <span className="rxReadoutName">{activeAx?.label ?? ""}</span>
                {activeSc && (
                  <StarRating
                    score={(activeSc.band ?? 0) + 1}
                    size={14}
                    max={4}
                    color={activeSc.partial ? "var(--risk-none)" : AXIS_BAND_COLOR[activeSc.bandKey]}
                  />
                )}
              </div>
              {activeSc && (
                <span className="rxReadoutBand" style={{ color: activeSc.partial ? "var(--risk-none)" : AXIS_BAND_COLOR[activeSc.bandKey] }}>
                  {activeSc.partial ? t("band.partial") : t(`band.${activeSc.bandKey}`)}
                </span>
              )}
            </div>

            {/* breakdown index — fills the rail's empty space, doubles as nav */}
            <ul className="rxIndex" aria-label={t("reality.breakdownTitle")}>
              {axes.map((ax) => {
                const sc = byId(ax.id);
                if (!sc) return null;
                const on = ax.id === activeId;
                return (
                  <li key={ax.id} className={`rxIndexItem${on ? " on" : ""}`}>
                    <a href={`#axis-${ax.id}`}>
                      <span className="rxIndexNum">{ax.num}</span>
                      <span className="rxIndexLabel">{ax.label}</span>
                      <span className="rxIndexMeta">
                        <StarRating
                          score={(sc.band ?? 0) + 1}
                          size={11}
                          max={4}
                          color={sc.partial ? "var(--risk-none)" : AXIS_BAND_COLOR[sc.bandKey]}
                        />
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>

        <div className="rxSteps">
          {axes.map((ax) => {
            const question = questions[ax.id];
            const sc = byId(ax.id);
            if (!question || !sc) return null;
            const stars = (sc.band ?? 0) + 1;
            return (
              <section key={ax.id} id={`axis-${ax.id}`} data-axis={ax.id} className="rxStep">
                <span className="adNum">{ax.num}</span>
                <div className="adHd">
                  <div className="adHdMain">
                    <h3 className="adTitle">{ax.label}</h3>
                  </div>
                  <div className="adHdBand">
                    <div className="adHdBandRow">
                      {sc.partial ? (
                        <span className="bandChip chip-none" data-tip={t("band.tip.partial")} tabIndex={0}>{t("band.partial")}</span>
                      ) : (
                        <span className={`bandChip chip-${AXIS_BAND_CSS[sc.bandKey]}`} data-tip={t(`band.tip.${sc.bandKey}`)} tabIndex={0}>{t(`band.${sc.bandKey}`)}</span>
                      )}
                      <StarRating score={stars} size={14} max={4} color={sc.partial ? "var(--risk-none)" : AXIS_BAND_COLOR[sc.bandKey]} />
                    </div>
                    <a className="adScoreLink" href={gitbookBaselineUrl(da, ax.id)} target="_blank" rel="noopener noreferrer">
                      {t("reality.scoredLink")} ↗
                    </a>
                  </div>
                </div>

                <p className="adQ">{question}</p>

                <div className="adFails">
                  <span className="adFailsLabel">{t("reality.ifFailsLabel")}</span>
                  <span className="adFailsText">{ax.ifFails}</span>
                </div>

                <ol className="adSteps">
                  {AXIS_STEPS[locale][da][ax.id].map((step, i) => (
                    <li key={i} className="adStep">{step}</li>
                  ))}
                </ol>

                {(() => {
                  const ops = opRisksForAxis(da, ax.id, locale);
                  if (ops.length === 0) return null;
                  const isOpen = open.has(ax.id);
                  return (
                    <div className="adExpandWrap" data-open={isOpen}>
                      <button className="adExpandBtn" onClick={() => toggle(ax.id)} aria-expanded={isOpen}>
                        <span className="adExpandLabel">{t("reality.opRisks", { n: ops.length })}</span>
                        <span className="adToggleSign" aria-hidden="true" translate="no">+</span>
                      </button>
                      <div className="adExpand">
                        <div className="adExpandInner">
                          <ul className="adOps">
                            {ops.map((op) => (
                              <li key={op.sid} className="adOp">
                                <div className="adOpHd">
                                  <span className="adOpTitle">{op.title}</span>
                                </div>
                                <p className="adOpSummary">{op.summary}</p>
                                <a className="adOpDoc" href={op.docUrl} target="_blank" rel="noopener noreferrer">
                                  {t("reality.opRiskDoc")} ↗
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {ax.id === "retrievability" && (() => {
                  const rec = RECOVERY[da];
                  if (!rec) return null;
                  const aKey = "retrievability:archival";
                  const isOpen = open.has(aKey);
                  const chipCls = rec.tier === "besteffort" ? "chip-high" : rec.tier === "single" ? "chip-mod" : "chip-low";
                  const chipText = rec.tier === "besteffort" ? "best effort, not guaranteed" : rec.tier === "single" ? "single archive" : `${rec.count} independent`;
                  return (
                    <div className="adExpandWrap" data-open={isOpen}>
                      <button className="adExpandBtn" onClick={() => toggle(aKey)} aria-expanded={isOpen}>
                        <span className="adExpandLabel">
                          Archiving / recovery
                          <span className={`bandChip ${chipCls}`} style={{ marginLeft: 8 }}>{chipText}{rec.free && rec.tier !== "besteffort" ? " · free" : ""}</span>
                        </span>
                        <span className="adToggleSign" aria-hidden="true" translate="no">+</span>
                      </button>
                      <div className="adExpand">
                        <div className="adExpandInner">
                          <ul className="adOps">
                            <li className="adOp">
                              <div className="adOpHd"><span className="adOpTitle">{rec.headline}</span></div>
                              <p className="adOpSummary">{rec.detail}</p>
                              <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
                                {rec.retainers.map((r) => (
                                  <a key={r.name} className="adOpDoc" href={r.url} target="_blank" rel="noopener noreferrer">
                                    Recover: {r.name} ↗
                                  </a>
                                ))}
                                <span style={{ fontSize: 11, color: "var(--subtle)" }}>verified {rec.verifiedAt}</span>
                              </div>
                            </li>
                          </ul>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
