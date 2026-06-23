"use client";

import type { UpgradeHistory } from "@/lib/avail-subscan";

type Props = {
  data: UpgradeHistory | null;
};

function formatDate(unixSeconds: number): string {
  if (!Number.isFinite(unixSeconds) || unixSeconds <= 0) return "—";
  const d = new Date(unixSeconds * 1000);
  return d.toISOString().slice(0, 10);
}

export function AvailUpgradeHistoryCard({ data }: Props) {
  if (!data || (data.versions.length === 0 && data.activations.length === 0)) {
    return (
      <article className="availUpgradeCard">
        <header className="availUpgradeHead">
          <h3>Upgrade history</h3>
        </header>
        <p className="emptyHint">No runtime upgrade snapshot.</p>
      </article>
    );
  }

  // Pair spec versions (newest first) with activation events (newest first).
  // versions length = activations length + 1 in steady state — the first
  // entry is genesis, which has no CodeUpdated event. If counts don't line up
  // we render whichever we have without forcing a join.
  const rows = data.versions.map((spec, i) => ({
    spec,
    activation: data.activations[i] ?? null,
  }));

  return (
    <article className="availUpgradeCard">
      <header className="availUpgradeHead">
        <h3>Upgrade history</h3>
        <p className="availUpgradeMeta">
          Currently on <strong>spec v{data.current_spec ?? "—"}</strong> ·
          {" "}{data.activations.length} on-chain upgrades since mainnet launch
        </p>
        <p className="availUpgradeSubMeta">
          Mainnet launched at spec v{data.versions[data.versions.length - 1] ?? "—"} (2024-07-18) ·
          earlier versions ran on testnets (Goldberg / Mandala)
        </p>
      </header>
      <ol className="availUpgradeList">
        {rows.slice(0, 12).map((r, i) => (
          <li key={`${r.spec}-${i}`} className="availUpgradeRow">
            <span className="availUpgradeSpec">v{r.spec}</span>
            <span className="availUpgradeWhen">
              {r.activation ? formatDate(r.activation.block_timestamp) : "mainnet launch"}
            </span>
            <span className="availUpgradeBlock">
              {r.activation ? `block ${r.activation.block_num.toLocaleString()}` : "—"}
            </span>
          </li>
        ))}
      </ol>
      <p className="availUpgradeFooter">
        Source: Subscan <code>runtime/list</code> + <code>system.CodeUpdated</code> events ·
        cached 24h
      </p>
    </article>
  );
}
