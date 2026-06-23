"use client";

import { Fragment } from "react";
import { useTranslations } from "next-intl";
import type {
  AvailChainEventsResponse,
  AvailValidatorParticipation,
} from "@/lib/api";
import { compactNumber, relativeTime } from "@/lib/format";
import { InfoTooltip } from "@/components/InfoTooltip";
import { RoughBarFill } from "@/components/observatory/RoughBarFill";

type Props = {
  participation: AvailValidatorParticipation | null;
  chainEvents: AvailChainEventsResponse | null;
};

// 4-bucket histogram tuned to Avail's short session window (~6min ≈ 18 blocks,
// ~100 validators rotating via BABE). Most validators author 0 blocks per
// session; 1+ is already above-expectation; 4+ is statistical anomaly.
// Subagent-recommended cuts.
type Bucket = {
  key: string;
  label: string;
  color: string;
  pred: (authored: number) => boolean;
};
const BUCKETS: Bucket[] = [
  { key: "p0",      label: "0 blocks · idle this session",  color: "#94a3b8", pred: (n) => n === 0 },
  { key: "p1",      label: "1 block · authored once",        color: "var(--green, #16803c)", pred: (n) => n === 1 },
  { key: "p2_3",    label: "2–3 blocks · active",            color: "#0ea5e9", pred: (n) => n >= 2 && n <= 3 },
  { key: "p4plus",  label: "4+ blocks · high producer",      color: "var(--amber, #b54708)", pred: (n) => n >= 4 },
];

export function AvailValidatorParticipationCard({ participation, chainEvents }: Props) {
  const t = useTranslations();
  // ----- Empty state: BE service hasn't populated tables yet -----
  if (!participation || participation.validators.length === 0) {
    return (
      <article className="gfa-panel" data-source="avail">
        <div className="gfa-panel-label">
          Validator participation · current session
          <InfoTooltip text={t("info.availValidatorPanel")} />
          <span style={{
            marginLeft: "auto", color: "rgba(15,23,42,0.5)",
            textTransform: "none", letterSpacing: 0, fontWeight: 400,
          }}>
            substrate RPC sourced
          </span>
        </div>
        <div className="gfa-feed-empty" style={{ padding: "20px 8px" }}>
          <p style={{ margin: 0, fontWeight: 500, color: "var(--ink, #0f172a)" }}>
            Validator participation data syncing
          </p>
          <p style={{ margin: "6px 0 0", fontSize: 11, color: "var(--muted)" }}>
            First snapshot expected within ~6 min after backend service
            (<code>AVAIL_PARTICIPATION_ENABLED=1</code>) starts pulling
            <code> imOnline.authoredBlocks</code> from Avail mainnet RPC.
          </p>
        </div>
      </article>
    );
  }

  // ----- Distribution histogram -----
  const validators = participation.validators;
  const total = validators.length;
  const distribution = BUCKETS.map((b) => ({
    ...b,
    count: validators.filter((v) => b.pred(v.authored_blocks_total)).length,
  }));
  const maxCount = Math.max(1, ...distribution.map((d) => d.count));
  const heartbeatCount = validators.filter((v) => v.heartbeat_received_latest === true).length;
  const idleCount = distribution[0].count;
  const activeCount = total - idleCount;

  // ----- Chain events overlay — per-validator offline/slashed badge -----
  // Build a per-validator-address tally of recent (last 7d) events for the
  // drilldown badge. Keyed by SS58 address; same format both ends.
  const eventsByValidator = new Map<string, { offline: number; slashed: number; chilled: number }>();
  if (chainEvents) {
    for (const evt of chainEvents.events) {
      if (!evt.validator_address) continue;
      const cur = eventsByValidator.get(evt.validator_address) ?? { offline: 0, slashed: 0, chilled: 0 };
      if (evt.event === "SomeOffline") cur.offline += 1;
      else if (evt.event === "Slashed") cur.slashed += 1;
      else if (evt.event === "Chilled") cur.chilled += 1;
      eventsByValidator.set(evt.validator_address, cur);
    }
  }

  // ----- Drilldown list: idle validators (0 authored), capped at 12 -----
  // For Avail with high-cardinality validator set + short sessions, the
  // "interesting" tail is validators that authored 0 AND didn't send a
  // heartbeat (truly absent). Sort by event severity badge to surface
  // worst-behaved first.
  const idleValidators = validators
    .filter((v) => v.authored_blocks_total === 0)
    .map((v) => ({
      ...v,
      events: eventsByValidator.get(v.validator_address) ?? { offline: 0, slashed: 0, chilled: 0 },
    }))
    .sort((a, b) => {
      // Slashed first, then offline count, then chilled.
      const aScore = a.events.slashed * 1000 + a.events.offline * 10 + a.events.chilled;
      const bScore = b.events.slashed * 1000 + b.events.offline * 10 + b.events.chilled;
      if (bScore !== aScore) return bScore - aScore;
      return Number(a.heartbeat_received_latest === true) - Number(b.heartbeat_received_latest === true);
    });
  const DRILLDOWN_CAP = 12;
  const drilldown = idleValidators.slice(0, DRILLDOWN_CAP);
  const overflow = Math.max(0, idleValidators.length - DRILLDOWN_CAP);

  return (
    <article className="gfa-panel" data-source="avail">
      <div className="gfa-panel-label">
        Validator participation · session {participation.latest_session_index ?? "—"}
        <InfoTooltip text={t("info.availValidatorFooter")} />
        <span style={{
          marginLeft: "auto", color: "rgba(15,23,42,0.5)",
          textTransform: "none", letterSpacing: 0, fontWeight: 400,
        }}>
          {activeCount} active · {heartbeatCount} heartbeats received
        </span>
      </div>

      {/* Distribution histogram */}
      <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 8 }}>
        Authored-blocks distribution across <strong style={{ color: "var(--ink)" }}>{total}</strong> active validators
        {idleCount > 0 ? (
          <> · <strong style={{ color: idleCount > total * 0.5 ? "var(--amber)" : "var(--ink)" }}>{idleCount}</strong> idle this session</>
        ) : null}
      </div>
      <div style={{
        display: "grid",
        gridTemplateColumns: "minmax(180px, 220px) minmax(120px, 1fr) 48px",
        columnGap: 12,
        rowGap: 6,
        alignItems: "center",
        fontSize: 12,
        fontVariantNumeric: "tabular-nums",
        maxWidth: 900,
        margin: "0 auto",
      }}>
        {distribution.map((d) => (
          <Fragment key={d.key}>
            <span>{d.label}</span>
            <div>
              <RoughBarFill pct={(d.count / maxCount) * 100} color={d.color} height={12} />
            </div>
            <span style={{
              textAlign: "right",
              fontWeight: 600,
              color: d.count > 0 ? d.color : "var(--muted)",
            }}>
              {d.count}
            </span>
          </Fragment>
        ))}
      </div>

      {/* Top-N most-active validators — block-authoring concentration. This
          is Avail's "validator decentralization" anchor card, equivalent to
          EigenDA's stake-concentration top-operators panel + Celestia's
          stake-bars top-10. Driven by PR-1 BE participation data — no
          Subscan dependency, works in dev + prod. */}
      {(() => {
        const TOP_N = 10;
        const topActive = [...validators]
          .sort((a, b) => b.authored_blocks_total - a.authored_blocks_total)
          .slice(0, TOP_N)
          .filter((v) => v.authored_blocks_total > 0);
        const totalAuthored = validators.reduce((s, v) => s + v.authored_blocks_total, 0);
        const topNAuthored = topActive.reduce((s, v) => s + v.authored_blocks_total, 0);
        const topNSharePct = totalAuthored > 0 ? (topNAuthored / totalAuthored) * 100 : 0;
        const maxAuthored = Math.max(1, ...topActive.map((v) => v.authored_blocks_total));
        if (topActive.length === 0) return null;
        return (
          <>
            <div style={{
              marginTop: 18, marginBottom: 6, fontSize: 11, color: "var(--muted)",
              maxWidth: 900, margin: "18px auto 6px",
            }}>
              <strong style={{ color: "var(--ink)" }}>Top {TOP_N} most-active validators</strong>
              <span> — block-authoring concentration this session · top {TOP_N} hold</span>
              <strong style={{ color: "var(--ink)" }}> {topNSharePct.toFixed(1)}%</strong>
              <span> of {totalAuthored.toLocaleString()} blocks</span>
            </div>
            <div style={{ maxWidth: 900, margin: "0 auto" }}>
              {topActive.map((v, idx) => {
                const labelShort = v.validator_address.length > 18
                  ? `${v.validator_address.slice(0, 8)}…${v.validator_address.slice(-6)}`
                  : v.validator_address;
                const sharePct = (v.authored_blocks_total / maxAuthored) * 100;
                const sharePctOfTotal = totalAuthored > 0 ? (v.authored_blocks_total / totalAuthored) * 100 : 0;
                // Color: top-3 amber-warning (concentration concern), rest cyan
                const color = idx < 3 ? "var(--amber, #b54708)" : "#0ea5e9";
                return (
                  <div key={v.validator_address} style={{
                    display: "grid",
                    gridTemplateColumns: "20px minmax(140px, 1.2fr) minmax(120px, 1fr) auto auto",
                    columnGap: 10, alignItems: "center",
                    padding: "4px 0", fontSize: 12,
                    borderBottom: "1px solid rgba(15,23,42,0.04)",
                  }}>
                    <span style={{ color: "var(--muted)", fontSize: 11, textAlign: "right" }}>
                      #{idx + 1}
                    </span>
                    <span title={v.validator_address} style={{
                      fontFamily: "ui-monospace, SFMono-Regular, monospace",
                      fontSize: 11,
                      overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                    }}>
                      {labelShort}
                    </span>
                    <div>
                      <RoughBarFill pct={sharePct} color={color} height={11} />
                    </div>
                    <span style={{
                      color, fontWeight: 600, fontVariantNumeric: "tabular-nums",
                      minWidth: 56, textAlign: "right",
                    }}>
                      {v.authored_blocks_total} blk
                    </span>
                    <span style={{ color: "var(--muted)", fontSize: 11, fontVariantNumeric: "tabular-nums", minWidth: 56, textAlign: "right" }}>
                      {sharePctOfTotal.toFixed(1)}%
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        );
      })()}

      {/* Drilldown list — idle validators, sorted by event severity */}
      {drilldown.length > 0 ? (
        <>
          <div style={{
            marginTop: 14, marginBottom: 6, fontSize: 11, color: "var(--muted)",
            maxWidth: 900, margin: "14px auto 6px",
          }}>
            <strong style={{ color: "var(--ink)" }}>Idle validators</strong>
            <span> — authored 0 blocks this session, sorted by recent (7d) slash / offline events first</span>
            {overflow > 0 ? (
              <span style={{ marginLeft: 8, color: "var(--muted)" }}>
                · showing {DRILLDOWN_CAP} of {idleValidators.length} (+{overflow} more)
              </span>
            ) : null}
          </div>
          <div style={{ maxWidth: 900, margin: "0 auto" }}>
            {drilldown.map((v) => {
              const labelShort = v.validator_address.length > 18
                ? `${v.validator_address.slice(0, 8)}…${v.validator_address.slice(-6)}`
                : v.validator_address;
              const events = v.events;
              const eventBadges: { label: string; color: string }[] = [];
              if (events.slashed > 0) eventBadges.push({ label: `slashed ${events.slashed}`, color: "var(--red, #b42318)" });
              if (events.offline > 0) eventBadges.push({ label: `offline ${events.offline}`, color: "var(--amber, #b54708)" });
              if (events.chilled > 0) eventBadges.push({ label: `chilled ${events.chilled}`, color: "#d97706" });
              return (
                <div key={v.validator_address} style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(140px, 1fr) auto auto",
                  columnGap: 12, rowGap: 6, alignItems: "center",
                  padding: "4px 0", fontSize: 12,
                  borderBottom: "1px solid rgba(15,23,42,0.04)",
                }}>
                  <span title={v.validator_address} style={{
                    fontFamily: "ui-monospace, SFMono-Regular, monospace",
                    fontSize: 11,
                    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                  }}>
                    {labelShort}
                  </span>
                  <span style={{ display: "flex", gap: 4 }}>
                    {eventBadges.map((b) => (
                      <span key={b.label} style={{
                        background: b.color, color: "#fff", fontSize: 9,
                        padding: "1px 6px", borderRadius: 8, fontWeight: 700,
                        letterSpacing: ".03em",
                      }}>
                        {b.label.toUpperCase()}
                      </span>
                    ))}
                    {v.heartbeat_received_latest === false ? (
                      <span style={{
                        background: "rgba(15,23,42,0.15)", color: "#fff", fontSize: 9,
                        padding: "1px 6px", borderRadius: 8, fontWeight: 700,
                        letterSpacing: ".03em",
                      }}>
                        NO HEARTBEAT
                      </span>
                    ) : null}
                  </span>
                  <span style={{ color: "var(--muted)", fontSize: 11, textAlign: "right" }}>
                    {v.sessions_seen} session{v.sessions_seen === 1 ? "" : "s"}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div style={{
          marginTop: 14, fontSize: 12, color: "var(--green, #16803c)",
          maxWidth: 900, margin: "14px auto 0",
        }}>
          ✓ All {total} active validators authored at least one block this session.
        </div>
      )}
    </article>
  );
}

// ============================================================================
// AvailChainEventsTimeline — recent staking/slashing event feed
// ============================================================================

export function AvailChainEventsTimeline({ chainEvents }: { chainEvents: AvailChainEventsResponse | null }) {
  const t = useTranslations();
  if (!chainEvents || chainEvents.events.length === 0) {
    return (
      <article className="gfa-panel" data-source="avail">
        <div className="gfa-panel-label">
          Recent chain events · {chainEvents?.window_hours ?? 168}h
          <InfoTooltip text={t("info.availSessionEvents")} />
          <span style={{
            marginLeft: "auto", color: "rgba(15,23,42,0.5)",
            textTransform: "none", letterSpacing: 0, fontWeight: 400,
          }}>
            staking.Slashed · imOnline.SomeOffline · staking.Chilled
          </span>
        </div>
        <div className="gfa-feed-empty">
          {chainEvents === null
            ? "Event tail data is still syncing. The first events will appear once the backend cron starts pulling chain logs."
            : "No slash / offline / chilled events in the last 7 days. ✓"}
        </div>
      </article>
    );
  }

  // Summary line — "3 slash · 12 offline · 0 chilled"
  const summaryParts: string[] = [];
  const counts = chainEvents.summary.reduce<Record<string, number>>((acc, s) => {
    acc[`${s.module}.${s.event}`] = s.n;
    return acc;
  }, {});
  const slashed = counts["staking.Slashed"] ?? 0;
  const offline = counts["imOnline.SomeOffline"] ?? 0;
  const chilled = counts["staking.Chilled"] ?? 0;
  const offence = counts["offences.Offence"] ?? 0;
  if (slashed) summaryParts.push(`${slashed} slash`);
  if (offline) summaryParts.push(`${offline} offline`);
  if (chilled) summaryParts.push(`${chilled} chilled`);
  if (offence) summaryParts.push(`${offence} offence`);
  const summaryLine = summaryParts.length > 0 ? summaryParts.join(" · ") : "no events";

  // Show up to 15 most recent events
  const shown = chainEvents.events.slice(0, 15);

  return (
    <article className="gfa-panel" data-source="avail">
      <div className="gfa-panel-label">
        Recent chain events · {chainEvents.window_hours}h
        <InfoTooltip text={t("info.availSessionEvents")} />
        <span style={{
          marginLeft: "auto", color: "rgba(15,23,42,0.5)",
          textTransform: "none", letterSpacing: 0, fontWeight: 400,
        }}>
          {summaryLine}
        </span>
      </div>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        {shown.map((evt) => {
          const isSlash = evt.event === "Slashed";
          const isOffline = evt.event === "SomeOffline";
          const isChilled = evt.event === "Chilled";
          const color = isSlash ? "var(--red, #b42318)"
            : isOffline ? "var(--amber, #b54708)"
            : isChilled ? "#d97706"
            : "rgba(15,23,42,0.5)";
          const addrShort = evt.validator_address
            ? `${evt.validator_address.slice(0, 8)}…${evt.validator_address.slice(-6)}`
            : "—";
          return (
            <div key={evt.event_id} style={{
              display: "grid",
              gridTemplateColumns: "auto minmax(140px, 1fr) auto auto",
              columnGap: 12, alignItems: "center",
              padding: "5px 0", fontSize: 12,
              borderBottom: "1px solid rgba(15,23,42,0.04)",
            }}>
              <span style={{
                background: color, color: "#fff", fontSize: 9,
                padding: "2px 6px", borderRadius: 8, fontWeight: 700,
                letterSpacing: ".03em", whiteSpace: "nowrap",
              }}>
                {evt.event.toUpperCase()}
              </span>
              <span title={evt.validator_address ?? ""} style={{
                fontFamily: "ui-monospace, SFMono-Regular, monospace",
                fontSize: 11,
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              }}>
                {addrShort}
              </span>
              <span style={{ color: "var(--muted)", fontSize: 11, textAlign: "right" }}>
                {evt.amount_planck ? `${compactNumber(Number(evt.amount_planck) / 1e18, 2)} AVAIL` : "—"}
              </span>
              <span style={{ color: "var(--muted)", fontSize: 11 }}>
                {relativeTime(evt.block_timestamp)}
              </span>
            </div>
          );
        })}
        {chainEvents.events.length > shown.length ? (
          <p style={{ marginTop: 10, fontSize: 11, color: "var(--muted)", textAlign: "right" }}>
            +{chainEvents.events.length - shown.length} older events
          </p>
        ) : null}
      </div>
    </article>
  );
}
