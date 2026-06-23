/**
 * <GuideButton> — topbar "Guide" link that re-opens <WelcomeOverlay>.
 *
 * Delegates to the existing `?intro=1` URL parameter contract that
 * WelcomeOverlay already honours, so this component is just a styled Link.
 * No new event channels or window-level callbacks — same affordance as the
 * prototype's `setGuideOpen(true)` button without coupling the topbar to
 * the overlay's React state.
 *
 * i18n: migrated from the legacy `useLang()` shim to next-intl directly
 * (PR #6 Phase 2). `useTranslations()` with no namespace lets us keep the
 * full dot-paths the messages JSON uses (`nav.guide`).
 */

"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

export function GuideButton() {
  const t = useTranslations();
  return (
    <Link
      href="/?intro=1"
      className="ghostBtn"
      aria-label={t("nav.guide")}
    >
      {t("nav.guide")}
    </Link>
  );
}
