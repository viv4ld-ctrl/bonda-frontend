import createNextIntlPlugin from "next-intl/plugin";

// next-intl plugin — points at our server-side request config
// (cookie-based locale resolution, no URL prefix). See i18n/request.ts.
const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,

  // Long-lived caching for the static brand / L2 logos. Without this, Next
  // serves /public assets with `Cache-Control: public, max-age=0`, so every
  // Overview render and DA-to-DA navigation re-validates ~70 logo requests —
  // the visible "logos render slowly / pop in" symptom. They're content-stable
  // PNGs keyed by slug: cache hard, but stale-while-revalidate so a rare logo
  // swap still propagates within a day.
  async headers() {
    return [
      {
        source: "/logos/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=2592000",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
