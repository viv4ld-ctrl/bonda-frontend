"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Background-only auto-refresher.
 *
 * Triggers `router.refresh()` on a fixed cadence so server components
 * re-fetch their data without the user noticing. Renders nothing — the
 * pulsing "live · next in Xs" chip we used to paint in the bottom-right
 * corner was distracting (user feedback) and conflicted with the DaDock
 * that now lives there.
 *
 * Trade-off: users no longer have a visual cue that data is moving. If
 * that becomes a real complaint, a tiny green dot inside the existing
 * freshness chip in the DA detail header is a much subtler surface than
 * the old fixed-corner pill.
 */
export function AutoRefresh({ intervalMs = 15000 }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const refreshTimer = window.setInterval(() => {
      router.refresh();
    }, intervalMs);
    return () => {
      window.clearInterval(refreshTimer);
    };
  }, [intervalMs, router]);

  return null;
}
