"use client";

import { useState } from "react";
import { DfdViewer } from "./DfdViewer";
import type { DfdSchema, NodeThreatInfo } from "@/lib/eigenda-dfd-data";
import { EIGENDA_DFD } from "@/lib/eigenda-dfd-data";

type LegendMap = Record<string, { boundary: string; meaning: string }>;

type Props = {
  /** DFD schema to render. Defaults to EigenDA. */
  dfd?: DfdSchema;
  /** Edge-color legend passed through to the viewer. */
  legend?: LegendMap;
  /** Per-node threat lists for L1 click bubbles. */
  nodeThreats?: Record<string, NodeThreatInfo[]>;
  /** Base path for "View threat details" links. */
  threatBasePath?: string;
};

export function DfdSection({ dfd = EIGENDA_DFD, legend, nodeThreats, threatBasePath }: Props) {
  const diagrams = dfd.diagrams;
  const [activeId, setActiveId] = useState(diagrams[0].id);
  const active = diagrams.find((d) => d.id === activeId) ?? diagrams[0];

  return (
    <section className="panel" style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ padding: "14px 18px 0" }}>
        <p className="eyebrow">Data Flow Diagram</p>
        <h3 style={{ margin: "4px 0 0", fontSize: 15 }}>
          {active.level} — {active.title}
        </h3>
        {active.subtitle && (
          <p style={{ margin: "2px 0 0", fontSize: 12, color: "var(--muted)" }}>
            {active.subtitle}
          </p>
        )}
      </div>

      {/* Top tabs — level selector */}
      <div className="dfdTopTabs">
        {diagrams.map((d) => {
          const isActive = d.id === activeId;
          return (
            <button
              key={d.id}
              type="button"
              className={`dfdTopTab${isActive ? " active" : ""}`}
              onClick={() => setActiveId(d.id)}
            >
              <span className="dfdTopTabLevel">{d.level}</span>
              <span className="dfdTopTabTitle">{d.title}</span>
            </button>
          );
        })}
      </div>

      {/* DFD Viewer — full width */}
      <div style={{ padding: "0 4px 4px" }}>
        <DfdViewer
          diagram={active}
          isL1={active.level === "L1"}
          legend={legend}
          nodeThreats={nodeThreats}
          threatBasePath={threatBasePath}
        />
      </div>
    </section>
  );
}
