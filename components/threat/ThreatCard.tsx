"use client";

import { useTranslations } from "next-intl";
import {
  SCOPE_META,
  type Threat,
  type ThreatCategory,
  type Severity,
  type Reference,
} from "@/lib/threat-model";

export type ThreatCardProps = {
  threat: Threat;
  category: ThreatCategory;
  severity: Severity;
  resolved: boolean;
  refs: Reference[];
  da?: string;
  /** 1-based display ordinal (position in the rendered list, not the SID). */
  index?: number;
  /** Whether this card is the currently selected scenario. */
  selected?: boolean;
  /** Click the whole card → select it (highlights DFD + shows detail). */
  onSelect?: () => void;
};

export function ThreatCard({
  threat,
  category,
  severity,
  resolved,
  index,
  selected,
  onSelect,
}: ThreatCardProps) {
  const t = useTranslations();

  return (
    <div
      className={`threatCard${resolved ? " resolved" : ""}${selected ? " selected" : ""}${onSelect ? " clickable" : ""}`}
      data-severity={severity.key}
      data-sid={threat.SID}
      onClick={onSelect}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onKeyDown={onSelect ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(); } } : undefined}
    >
      <div className="threatCardHead">
        <div className="threatHeadTop">
          {typeof index === "number" && (
            <span className="threatNum">{String(index).padStart(2, "0")}</span>
          )}
          <span className="threatCatChip" style={{ color: category.color, borderColor: category.color }}>
            {category.label}
          </span>
          {threat.scope && SCOPE_META[threat.scope] && (
            <span
              title={`scope: ${threat.scope}`}
              style={{ background: SCOPE_META[threat.scope].color, color: "#fff", fontSize: 10, fontWeight: 700, borderRadius: 4, padding: "1px 6px", flex: "0 0 auto" }}
            >
              {t(SCOPE_META[threat.scope].labelKey)}
            </span>
          )}
        </div>
        <span className="threatTitle">{threat.description}</span>
      </div>
    </div>
  );
}
