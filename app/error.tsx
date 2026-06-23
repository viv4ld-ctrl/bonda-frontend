"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";

// Per-route error boundary for the App Router.
//
// Two failure modes are common in production:
//   1. ChunkLoadError — the browser is holding a tab from a previous build
//      whose lazy chunk hashes no longer exist on the server after a rebuild.
//      A plain reload picks up the new build manifest, so we just reload
//      silently instead of leaving the user on an "Application error" screen.
//   2. Everything else — show a minimal fallback with a Retry button that
//      calls Next.js' reset() so the user doesn't have to refresh manually.
//
// global-error.tsx would also catch errors thrown inside the root layout;
// route-level error.tsx is sufficient for the typical chunk-load case.

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations();
  useEffect(() => {
    const name = error?.name ?? "";
    const message = error?.message ?? "";
    const isChunkLoad =
      name === "ChunkLoadError" ||
      message.includes("Loading chunk") ||
      message.includes("Failed to fetch dynamically imported module");
    if (isChunkLoad) {
      // Stale build artifact reference. New manifest is one reload away.
      window.location.reload();
    }
  }, [error]);

  return (
    <section className="panel errorPanel">
      <div className="sectionTitle">
        <div>
          <p className="eyebrow">{t("error.eyebrow")}</p>
          <h1>{t("error.headline")}</h1>
        </div>
      </div>
      <p>{t("error.body")}</p>
      <button
        type="button"
        onClick={reset}
        style={{
          marginTop: 12,
          padding: "6px 14px",
          border: "1px solid var(--line, #e5e7eb)",
          borderRadius: 6,
          background: "var(--surface, #fff)",
          cursor: "pointer",
        }}
      >
        {t("error.retry")}
      </button>
    </section>
  );
}
