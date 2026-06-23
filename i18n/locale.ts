/**
 * Client-safe locale constants + types.
 *
 * EN-only today (the KO toggle was removed). Kept as a thin client-safe
 * module so server + client share one source of truth without dragging the
 * `next/headers` dependency into the client bundle.
 */

export const LOCALES = ["en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "NEXT_LOCALE";

export function isLocale(v: string | undefined): v is Locale {
  // EN-only: the KO toggle was removed, so a stale "ko" cookie resolves to "en".
  return v === "en";
}
