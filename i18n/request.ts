/**
 * next-intl server-side request config.
 *
 * Cookie-based locale resolution — no /en/ or /ko/ URL prefix. The
 * Observatory has no public KO toggle today (PR #6 Phase 3 will add one
 * back), so forcing every URL into a localised prefix would break
 * existing bookmarks for zero user-visible gain.
 *
 * How a request resolves a locale:
 *   1. `NEXT_LOCALE` cookie if present + valid
 *   2. Otherwise `DEFAULT_LOCALE` (currently "en")
 *
 * Messages are loaded synchronously at request time from messages/{loc}.json.
 * Keep that file shape stable — `useTranslations()` in client + server
 * components dot-paths into the same JSON tree.
 */

import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from "./locale";

// Re-export the client-safe constants so existing callers that import them
// from this module keep working — but new client components should import
// directly from `./locale` to avoid pulling next/headers into the bundle.
export { LOCALES, DEFAULT_LOCALE, LOCALE_COOKIE, isLocale } from "./locale";
export type { Locale } from "./locale";

export default getRequestConfig(async () => {
  const cookieStore = cookies();
  const raw = cookieStore.get(LOCALE_COOKIE)?.value;
  const locale: Locale = isLocale(raw) ? raw : DEFAULT_LOCALE;

  // Synchronous import keeps the JSON in the server bundle without extra
  // network hops or runtime fetches. Each messages file is small (< 5KB).
  const messages = (await import(`../messages/${locale}.json`)).default;

  return {
    locale,
    messages,
    // 24h to avoid time-zone surprises in date formatting (we use ISO
    // strings everywhere today, but lock it down in case a future feature
    // pulls in Intl.DateTimeFormat).
    timeZone: "UTC",
  };
});
