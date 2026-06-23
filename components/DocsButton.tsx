"use client";

import { useTranslations } from "next-intl";

export function DocsButton() {
  const t = useTranslations();
  return (
    <a
      href="https://upside4th.gitbook.io/bonda"
      target="_blank"
      rel="noopener noreferrer"
      className="ghostBtn"
      aria-label={t("shell.tabDocs")}
    >
      {t("shell.tabDocs")}
    </a>
  );
}
