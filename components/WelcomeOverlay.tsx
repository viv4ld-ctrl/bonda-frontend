/**
 * <WelcomeOverlay>, first-visit guide + on-demand re-open via `?intro=1`
 * (used by the topbar `<GuideButton>`).
 *
 * A centered, swipeable carousel that fits its height to the active slide.
 * Slide 1 is the BonDA logo + the "what makes BONDA different" hook + the four
 * DA layers. Slide 2 is a tab picker whose buttons jump to that tab's
 * walkthrough. The Summary tab shows the real <Radar> pentagon and the real
 * 4-band score legend; Activity and Trust each get their own slide (with the
 * liveness-vs-safety distinction spelled out); the Threat tab shows a real
 * operational-risk example (EigenDA relay dependence). GitBook callouts note where the canonical rubric
 * and full write-ups live. Copy is English only and uses no em dashes.
 *
 * VISIT_STORAGE_KEY gates the first-visit auto-open; `?intro=1` forces it.
 */

"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AXES } from "@/lib/observatory/axes";
import { scoreAxis } from "@/lib/observatory/baselines";
import { DA_ORDER, DA_META } from "@/lib/observatory/da-meta";
import { Radar } from "@/components/observatory/Radar";
import { StarRating } from "@/components/observatory/StarRating";

const VISIT_STORAGE_KEY = "bonda_visited";

const DA_GLOSS: Record<string, string> = {
  ethereum: "L1 blob space",
  eigenda: "EigenLayer restaking",
  celestia: "modular DA L1",
  avail: "Polygon-built DA",
};
const DA_INTRO = DA_ORDER.map((id) => ({
  id,
  name: DA_META[id].name,
  gloss: DA_GLOSS[id],
}));

// Illustrative scores (NOT a real DA): four bands on show, one clear dent at
// Scalability. Built via the real scoreAxis() so the radar matches production.
const EXAMPLE_SCORES = [
  scoreAxis("decentralization", [3, 3, 3]),
  scoreAxis("verifiability", [2, 2, 2]),
  scoreAxis("liveness", [3, 3, 2]),
  scoreAxis("cost", [1, 1, 2]),
  scoreAxis("retrievability", [2, 2, 3]),
].map((b) => ({ ...b, metricScore: 0, basis: "", staticMetric: true }));

const BANDS = [
  { stars: 4, label: "Strong", color: "var(--risk-low)", gloss: "sub-properties score high across the board" },
  { stars: 3, label: "Moderate", color: "var(--risk-mod)", gloss: "a mix of strong and weaker sub-properties" },
  { stars: 2, label: "Limited", color: "var(--risk-elev)", gloss: "most sub-properties score low" },
  { stars: 1, label: "Weak", color: "var(--risk-high)", gloss: "sub-properties score very low" },
  { stars: 0, label: "Partial", color: "var(--risk-none)", gloss: "a sub-property is undocumented or N/A, so it is excluded" },
];

// Tab picker on slide 2. `to` is the slide id its button jumps to.
const TAB_NAV = [
  { name: "Summary", to: "summary", desc: "the pentagon verdict" },
  { name: "Activity", to: "activity", desc: "is the layer running right now?" },
  { name: "Trust", to: "trust", desc: "is the posted data safe?" },
  { name: "Threat", to: "threat", desc: "known security findings" },
];

// Real Activity/Trust tab content, shown as the actual question + evidence
// card the tabs render (QuestionExplorer). Questions, meanings and KPI labels
// are the real EigenDA ones; the numbers are illustrative.
type DemoKpi = { v: string; k: string; sub?: string; s?: "good" | "warn" | "bad" };
type TabDemo = { q: string; meaning: string; kpis: DemoKpi[]; more: string[] };

const ACTIVITY_DEMO: TabDemo = {
  q: "Is data actually being posted?",
  meaning: "posted data · demand",
  kpis: [
    { v: "48,210", k: "Blobs, 24h" },
    { v: "2.1 GB", k: "Data posted" },
    { v: "99.8%", k: "Confirmed", s: "good" },
  ],
  more: ["Can you retrieve it now and later?", "How quickly does it become usable?"],
};
const TRUST_DEMO: TabDemo = {
  q: "Is the data provably correct?",
  meaning: "integrity · verification",
  kpis: [
    { v: "100%", sub: "relay path", k: "KZG pass rate", s: "good" },
    { v: "8,210", sub: "24h", k: "Commitments checked" },
    { v: "97.4%", k: "Coverage" },
  ],
  more: ["Is control decentralized?", "Has it ever broken its promise?"],
};

// A real EigenDA finding (lib/data/eigenda-threats.json, EDA-04), condensed.
// Operational Risk example: carries no CVSS (only Vulnerabilities do); rated High.
const THREAT_EXAMPLE = {
  sid: "EDA-04",
  tier: "Operational Risk",
  tierColor: "#b45309",
  cvss: null as string | null,
  meta: "High severity",
  axis: "Retrievability",
  title: "Single relay dependence — one registered relay is a single point of failure for blob reads",
  summary:
    "EigenDA mainnet registers only one Relay in the RelayRegistry (nextRelayKey = 1; new relays are gated behind onlyOwner). If that relay goes down, the primary retrieval path for every client is disrupted, forcing a fallback to the slower GetChunks validator-direct path.",
};

const TIERS = [
  { label: "Vulnerability", color: "#b42318", note: "exploitable defect, the only type with a CVSS score" },
  { label: "Operational Risk", color: "#b45309", note: "single point of failure, rated High / Med / Low" },
  { label: "Governance", color: "#475569", note: "concentrated control, unrated" },
  { label: "Design Note", color: "#0f766e", note: "spec-level limit, unrated" },
];

type Slide = {
  id: string;
  title: string;
  kind?: "intro" | "tabnav" | "axes" | "bands" | "metrics" | "threat";
  hero?: string;
  intro?: string;
  outro?: string;
  gitbook?: string;
};

const SLIDES: Slide[] = [
  {
    id: "welcome",
    title: "Welcome to BonDA",
    kind: "intro",
    hero: "Does this DA layer actually keep your data?",
    intro:
      "Most dashboards track price and uptime. BONDA does not take a layer's word for it. It probes the live mainnet, querying contract state and exercising real endpoints, then shows where measured reality and the stated design disagree.",
  },
  {
    id: "tabs",
    title: "Each DA opens into four tabs",
    kind: "tabnav",
    intro: "Tap a tab to jump straight to its walkthrough",
  },
  {
    id: "summary",
    title: "Summary tab: the pentagon",
    kind: "axes",
    intro: "The pentagon is BONDA's verdict. Every question below becomes one corner, so a dent points straight at the weak spot.",
  },
  {
    id: "score",
    title: "Summary tab: reading the pentagon",
    kind: "bands",
    intro:
      "Each axis has three sub-properties scored 0 to 3 against real evidence. Their average sets the band, shown as stars and a coloured chip.",
    outro: "More stars means a safer axis. The same colour fills that corner of the pentagon.",
    gitbook:
      "The scoring rubric for every axis is canonical in GitBook. Each axis links out via \"How this rating is scored ↗\".",
  },
  {
    id: "activity",
    title: "Activity tab: is it running?",
    kind: "metrics",
    intro:
      "Activity is the liveness view. Is the layer up and moving data right now? It reads live operational signals: blobs being written, landing in blocks, and posted on cadence.",
  },
  {
    id: "trust",
    title: "Trust tab: is the data safe?",
    kind: "metrics",
    intro:
      "Trust is the safety view. Once data is posted, can you get it back and prove it is intact? These are the measured signals behind the score, like retrieval success, KZG integrity, and how spread out control is.",
    outro:
      "In short, Activity asks whether the layer is running; Trust asks whether the data it holds is retrievable and verifiable.",
  },
  {
    id: "threat",
    title: "Threat tab: the finding catalogue",
    kind: "threat",
    intro: "Every structural risk becomes a card pinned to a node in the data flow diagram. Here is a real one.",
    outro: "Findings sort into four types. Only vulnerabilities carry a CVSS score; the rest are rated qualitatively or left unrated.",
    gitbook:
      "Cards show a Summary and Impact in-app. The full description, proof of concept, CVSS vector, and recommendation are pulled from GitBook.",
  },
];

const SWIPE_THRESHOLD = 56; // px of drag before a release flips the slide

export function WelcomeOverlay() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState(0);
  const [vh, setVh] = useState<number>();
  const dragging = useRef(false);
  const startX = useRef(0);
  const slideRefs = useRef<(HTMLElement | null)[]>([]);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const introParam = searchParams.get("intro");

  const last = SLIDES.length - 1;
  const goTo = (id: string) => {
    const i = SLIDES.findIndex((s) => s.id === id);
    if (i >= 0) setIndex(i);
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const force = introParam === "1";
    let visited = false;
    try {
      visited = window.localStorage.getItem(VISIT_STORAGE_KEY) === "1";
    } catch {}
    const next = force || !visited;
    setOpen(next);
    if (next) setIndex(0);
  }, [mounted, introParam]);

  // Fit the modal height to the active slide and keep it in sync on reflow.
  useEffect(() => {
    if (!open) return;
    const el = slideRefs.current[index];
    if (!el) return;
    const update = () => setVh(el.offsetHeight);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, index]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(false);
      else if (e.key === "ArrowRight") setIndex((i) => Math.min(i + 1, last));
      else if (e.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, last]);

  function close(persist: boolean) {
    if (persist) {
      try {
        window.localStorage.setItem(VISIT_STORAGE_KEY, "1");
      } catch {}
    }
    setOpen(false);
    if (introParam === "1") {
      const params = new URLSearchParams(Array.from(searchParams.entries()));
      params.delete("intro");
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    }
  }

  function onPointerDown(e: React.PointerEvent) {
    // Don't start a drag (and don't capture the pointer) when the press lands
    // on an interactive element inside a slide, e.g. a tab-jump button.
    // Capturing here would swallow that element's click.
    if ((e.target as HTMLElement).closest("button, a")) return;
    dragging.current = true;
    startX.current = e.clientX;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!dragging.current) return;
    setDrag(e.clientX - startX.current);
  }
  function onPointerUp() {
    if (!dragging.current) return;
    dragging.current = false;
    if (drag <= -SWIPE_THRESHOLD && index < last) setIndex(index + 1);
    else if (drag >= SWIPE_THRESHOLD && index > 0) setIndex(index - 1);
    setDrag(0);
  }

  if (!mounted || !open) return null;

  return (
    <div className="welcomeOverlay" role="dialog" aria-modal="true" aria-labelledby="welcomeHeadline">
      <div className="welcomeCard welcomeCarousel">
        <div
          className="welcomeViewport"
          style={{ height: vh }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div
            className={`welcomeTrack${dragging.current ? " isDragging" : ""}`}
            style={{ transform: `translateX(calc(${-index * 100}% + ${drag}px))` }}
          >
            {SLIDES.map((slide, i) => (
              <section
                className="welcomeSlide"
                key={slide.id}
                ref={(el) => {
                  slideRefs.current[i] = el;
                }}
                aria-hidden={i !== index}
              >
                {slide.kind === "intro" ? (
                  <p id={i === index ? "welcomeHeadline" : undefined} className="welcomeSlideTitle welcomeBrandRow">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="welcomeLogoInline" src="/logos/brand/bonda.png" alt="" width={24} height={32} />
                    {slide.title}
                  </p>
                ) : (
                  <p id={i === index ? "welcomeHeadline" : undefined} className="welcomeSlideTitle">
                    {slide.title.includes(": ") ? (
                      <>
                        <span className="welcomeSlideKicker">{slide.title.split(": ")[0]}</span>
                        {slide.title.split(": ")[1]}
                      </>
                    ) : (
                      slide.title
                    )}
                  </p>
                )}
                {slide.hero && <p className="welcomeHero">{slide.hero}</p>}
                {slide.intro && <p className="welcomeIntro">{slide.intro}</p>}

                {slide.kind === "intro" && (
                  <>
                    <p className="welcomeDaLead">We track four layers</p>
                    <ul className="welcomeDaList">
                      {DA_INTRO.map((d) => (
                        <li key={d.id}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            className="welcomeDaLogo"
                            src={`/logos/da/${d.id}.png`}
                            alt={d.name}
                            width={20}
                            height={20}
                          />
                          <span className="welcomeDaName">{d.name}</span>
                          <span className="welcomeDaGloss">{d.gloss}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}

                {slide.kind === "tabnav" && (
                  <div className="welcomeTabBtns">
                    {TAB_NAV.map((tb) => (
                      <button
                        type="button"
                        key={tb.name}
                        className="welcomeTabBtn"
                        onClick={() => goTo(tb.to)}
                      >
                        <span className="welcomeTabBtnName">{tb.name}</span>
                        <span className="welcomeTabBtnDesc">{tb.desc}</span>
                      </button>
                    ))}
                  </div>
                )}

                {slide.kind === "axes" && (
                  <div className="welcomeAxesFig">
                    <div className="welcomeRadar">
                      <Radar
                        axes={AXES}
                        scores={EXAMPLE_SCORES}
                        brand="#0891b2"
                        size={196}
                        labels="num"
                        ariaFilledLabel="Example BONDA pentagon"
                      />
                    </div>
                    <ul className="welcomeAxesList">
                      {AXES.map((ax) => (
                        <li key={ax.id}>
                          <span className="welcomeAxisName">
                            <span className="welcomeAxisNum">{ax.num}</span>
                            {ax.label}
                          </span>
                          <span className="welcomeAxisAsk">{ax.ask}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {slide.kind === "bands" && (
                  <ul className="welcomeBands">
                    {BANDS.map((b) => (
                      <li key={b.label} className="welcomeBandRow">
                        <StarRating score={b.stars} size={15} max={4} color={b.color} />
                        <span className="welcomeBandName" style={{ color: b.color }}>
                          {b.label}
                        </span>
                        <span className="welcomeBandGloss">{b.gloss}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {slide.kind === "metrics" &&
                  (() => {
                    const demo = slide.id === "activity" ? ACTIVITY_DEMO : TRUST_DEMO;
                    return (
                      <>
                        <div className="welcomeDemoQ">
                          <span className="welcomeDemoQq">{demo.q}</span>
                          <span className="welcomeDemoQm">{demo.meaning}</span>
                        </div>
                        <div className="qeKpis welcomeDemoKpis">
                          {demo.kpis.map((it) => (
                            <div className="qeKpi" data-s={it.s ?? ""} key={it.k}>
                              <div className="qeKpiV">
                                {it.v}
                                {it.sub ? <small> {it.sub}</small> : null}
                              </div>
                              <div className="qeKpiK">{it.k}</div>
                            </div>
                          ))}
                        </div>
                        <p className="welcomeDemoMore">
                          <span className="welcomeDemoMoreLabel">Also answers</span>
                          {demo.more.join(" · ")}
                        </p>
                        <p className="welcomeQaNote">Example evidence card, illustrative values.</p>
                      </>
                    );
                  })()}

                {slide.kind === "threat" && (
                  <>
                    <div className="welcomeThreatCard">
                      <div className="wtcHead">
                        <span className="wtcTier" style={{ background: THREAT_EXAMPLE.tierColor }}>
                          {THREAT_EXAMPLE.tier}
                        </span>
                        {THREAT_EXAMPLE.cvss && (
                          <span className="wtcCvss">CVSS {THREAT_EXAMPLE.cvss}</span>
                        )}
                      </div>
                      <p className="wtcTitle">{THREAT_EXAMPLE.title}</p>
                      <p className="wtcMeta">
                        {THREAT_EXAMPLE.meta} · {THREAT_EXAMPLE.axis} axis
                      </p>
                      <p className="wtcSummary">{THREAT_EXAMPLE.summary}</p>
                    </div>
                    <ul className="welcomeTierChips">
                      {TIERS.map((t) => (
                        <li key={t.label}>
                          <span className="welcomeTierDot" style={{ background: t.color }} />
                          <span className="welcomeTierName">{t.label}</span>
                          <span className="welcomeTierNote">{t.note}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}

                {slide.outro && <p className="welcomeIntro">{slide.outro}</p>}

                {slide.gitbook && (
                  <p className="welcomeGitbook">
                    <span className="welcomeGitbookTag">GitBook</span>
                    {slide.gitbook}
                  </p>
                )}
              </section>
            ))}
          </div>
        </div>

        <footer className="welcomeFooter welcomeCarouselFooter">
          <button type="button" className="welcomeSecondary" onClick={() => close(true)}>
            Don&apos;t show again
          </button>

          <div className="welcomeDots" role="tablist" aria-label="Guide slides">
            {SLIDES.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                className={`welcomeDot${i === index ? " isActive" : ""}`}
                aria-label={`Go to slide ${i + 1}`}
                aria-selected={i === index}
                role="tab"
                onClick={() => setIndex(i)}
              />
            ))}
          </div>

          <div className="welcomeNav">
            {index > 0 && (
              <button type="button" className="welcomeGhost" onClick={() => setIndex(index - 1)}>
                Previous
              </button>
            )}
            {index < last ? (
              <button type="button" className="welcomePrimary" onClick={() => setIndex(index + 1)}>
                Next
              </button>
            ) : (
              <button type="button" className="welcomePrimary" onClick={() => close(true)}>
                Enter dashboard
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
