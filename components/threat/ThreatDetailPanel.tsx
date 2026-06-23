"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { Threat, ThreatCategory } from "@/lib/threat-model";
import { gitbookThreatUrl } from "@/lib/gitbook";

export type ThreatDetailPanelProps = {
  threat: Threat;
  category: ThreatCategory;
  da?: string;
  onClose?: () => void;
};

type DocState =
  | { status: "loading" }
  | { status: "ok"; html: string }
  | { status: "error" };

/**
 * Detail view rendered below the DFD when a scenario card is selected.
 * Primary content is the live GitBook page (via /api/gitbook proxy); if that
 * fails we fall back to the local threat record.
 */
export function ThreatDetailPanel({ threat, category, da, onClose }: ThreatDetailPanelProps) {
  const t = useTranslations();
  const docsHref = da ? gitbookThreatUrl(da, threat.SID) : undefined;
  const cvss = typeof threat.cvss_score === "number" ? threat.cvss_score.toFixed(1) : null;

  const [doc, setDoc] = useState<DocState>({ status: "loading" });

  useEffect(() => {
    if (!da) {
      setDoc({ status: "error" });
      return;
    }
    let cancelled = false;
    setDoc({ status: "loading" });
    fetch(`/api/gitbook/${da}/${threat.SID.toLowerCase()}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { html?: string }) => {
        if (cancelled) return;
        if (d.html) setDoc({ status: "ok", html: d.html });
        else setDoc({ status: "error" });
      })
      .catch(() => { if (!cancelled) setDoc({ status: "error" }); });
    return () => { cancelled = true; };
  }, [da, threat.SID]);

  return (
    <section className="panel threatDetail">
      <div className="threatDetailTop">
        <span className="threatCatChip" style={{ color: category.color, borderColor: category.color }}>
          {category.label}
        </span>
        {onClose && (
          <button type="button" className="threatDetailClose" onClick={onClose} aria-label="close">
            ✕
          </button>
        )}
      </div>

      {docsHref && (
        <p className="threatDetailNotice">
          {t.rich("threat.detailNotice", {
            b: (chunks) => <strong>{chunks}</strong>,
            link: (chunks) => (
              <a href={docsHref} target="_blank" rel="noopener noreferrer">
                {chunks}
              </a>
            ),
          })}
        </p>
      )}

      {doc.status === "loading" && (
        <>
          <h4 className="threatDetailTitle">{threat.description}</h4>
          <p className="threatDetailLoading">{t("threat.docLoading")}</p>
        </>
      )}

      {doc.status === "ok" && (
        <div
          className="gitbookContent"
          // Server-sanitized to a class-free tag whitelist (see /api/gitbook).
          dangerouslySetInnerHTML={{ __html: doc.html }}
        />
      )}

      {doc.status === "error" && (
        <>
          <h4 className="threatDetailTitle">{threat.description}</h4>
          <div className="threatDetailMeta">
            {cvss && <span><strong>CVSS</strong> {cvss}</span>}
            {threat.likelihood && <span><strong>Likelihood</strong> {threat.likelihood}</span>}
            {threat.verification_status && (
              <span><strong>Status</strong> {threat.verification_status.replace(/_/g, " ")}</span>
            )}
            {threat.affected_axes && threat.affected_axes.length > 0 && (
              <span><strong>Axes</strong> {threat.affected_axes.join(", ")}</span>
            )}
          </div>
          {threat.details && <p className="threatDetailBody">{threat.details}</p>}
          <p className="threatDetailLoading">{t("threat.docFallback")}</p>
        </>
      )}

    </section>
  );
}
