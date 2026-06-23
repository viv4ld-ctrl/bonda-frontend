import type { Metadata } from "next";
import { Inter, Noto_Sans_KR, Nunito } from "next/font/google";
import Link from "next/link";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { AutoRefresh } from "@/components/AutoRefresh";
import { DocsButton } from "@/components/DocsButton";
import { GuideButton } from "@/components/GuideButton";
import "./globals.css";

// Brand display font (BonDA wordmark, hero h1, big numbers).
const nunito = Nunito({
  subsets: ["latin"],
  weight: ["700", "800", "900"],
  variable: "--font-brand",
  display: "swap",
});

// Body sans. The prototype's design tokens assume Inter for *every* body
// surface (axis questions, card stats, table rows). Before this PR layout.tsx
// only loaded Nunito, so `font-family: Inter, ...` in globals.css silently
// fell back to the OS default (SF on macOS, Segoe UI on Windows) — that's
// the entire reason the live site read as visually messier than the
// prototype. Loading Inter once here, mapped to `--font-sans`, fixes it.
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

// Korean UI sans. Inter has no Hangul glyphs, so KO pages currently fall back
// to the OS font and feel detached from the English design. Noto Sans KR keeps
// the same neutral product tone while covering Hangul cleanly.
const notoSansKr = Noto_Sans_KR({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-ko",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BONDA Observatory",
  description: "Security-focused Data Availability observatory"
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Resolve the locale + messages server-side via i18n/request.ts (cookie
  // -based, no URL prefix). Passing both to NextIntlClientProvider hydrates
  // every client component below — useTranslations() works on the client
  // immediately, no per-page boilerplate.
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} className={`${nunito.variable} ${inter.variable} ${notoSansKr.variable}`}>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
            <header className="topbarWrap">
              <div className="shell topbar">
                <Link
                  href="/"
                  className="brand brandLink"
                  aria-label="BonDA home"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="brandMark"
                    src="/logos/brand/bonda.png"
                    alt="BonDA"
                    width={34}
                    height={46}
                  />
                  <div className="brandName">BonDA</div>
                </Link>
                <div className="topbarRight">
                  <GuideButton />
                  <DocsButton />
                </div>
              </div>
            </header>
            <AutoRefresh />
            <main className="shell main">{children}</main>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
