"use client";

import type { AvailWideActivity } from "@/lib/avail-subscan";

type Props = {
  data: AvailWideActivity | null;
};

function shortAddr(addr: string): string {
  if (addr.length <= 14) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function formatBytes(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}GB`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}MB`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}KB`;
  return `${n}B`;
}

function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

export function AvailWideActivityCard({ data }: Props) {
  if (!data || data.sample_size === 0) {
    return (
      <article className="availWideCard">
        <header className="availWideHead">
          <h3>Avail-wide submit_data activity</h3>
        </header>
        <p className="emptyHint">No recent submissions sampled.</p>
      </article>
    );
  }

  // Sample covers a time window — estimate 24h rate.
  const sampleSeconds = Math.max(1, data.sample_last_ts - data.sample_first_ts);
  const submissionsPerHour = (data.sample_size / sampleSeconds) * 3600;
  const estimated24h = Math.round(submissionsPerHour * 24);
  const sampleHours = sampleSeconds / 3600;

  return (
    <article className="availWideCard">
      <header className="availWideHead">
        <h3>Avail-wide submit_data activity</h3>
        <p className="availWideMeta">
          All Avail network traffic, including apps BONDA doesn&apos;t track. Recent {data.sample_size}
          {" "}submissions sampled from Subscan ({sampleHours.toFixed(1)}h window).
        </p>
      </header>
      <div className="availWideKpis">
        <div className="availWideKpi">
          <span className="availWideKpiLabel">Submit_data (24h, est.)</span>
          <strong className="availWideKpiValue">{formatCount(estimated24h)}</strong>
          <span className="availWideKpiHint">
            extrapolated from {data.sample_size}/{sampleHours.toFixed(1)}h
          </span>
        </div>
        <div className="availWideKpi">
          <span className="availWideKpiLabel">Unique senders (sample)</span>
          <strong className="availWideKpiValue">{data.unique_senders_sample}</strong>
          <span className="availWideKpiHint">distinct accounts</span>
        </div>
        <div className="availWideKpi">
          <span className="availWideKpiLabel">Avg payload</span>
          <strong className="availWideKpiValue">{formatBytes(data.avg_payload_bytes)}</strong>
          <span className="availWideKpiHint">per submission</span>
        </div>
        <div className="availWideKpi">
          <span className="availWideKpiLabel">Total since launch</span>
          <strong className="availWideKpiValue">{formatCount(data.total_chain_submit_data)}</strong>
          <span className="availWideKpiHint">cumulative submit_data</span>
        </div>
      </div>
      {data.top_senders.length > 0 ? (
        <div className="availWideTopSenders">
          <p className="availWideSectionLabel">Top senders in sample</p>
          <ol className="availWideSenderList">
            {data.top_senders.map((s, i) => (
              <li key={s.address} className="availWideSenderRow">
                <span className="availWideSenderRank">#{i + 1}</span>
                <span className="availWideSenderName">
                  {s.display ?? shortAddr(s.address)}
                </span>
                <span className="availWideSenderBytes">{formatBytes(s.bytes)}</span>
                <span className="availWideSenderCount">{s.submissions}× </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
      <p className="availWideFooter">
        Source: Subscan <code>v2/scan/extrinsics</code> · module=dataavailability ·
        cached 5min
      </p>
    </article>
  );
}
