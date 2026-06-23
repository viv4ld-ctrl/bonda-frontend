/**
 * Small key/value card with a colored state dot.
 *
 * Used inside Liveness / Safety / DA-specific evidence panels.
 * Direct TSX translation of design_handoff/prototype/detail.jsx::StateDotCard.
 */

export type SignalState = "good" | "warn" | "bad" | "unknown" | "neutral";

type Props = {
  label: string;
  value: string;
  state?: SignalState;
  /** Optional subtitle below value (e.g. attempt count, methodology hint). */
  hint?: string;
};

export function SignalCard({ label, value, state = "neutral", hint }: Props) {
  return (
    <div className="evCard">
      <div className="evK">{label}</div>
      <div className="evV">
        <span className={`stateDot sd-${state}`} aria-hidden="true" />
        <span>{value}</span>
      </div>
      {hint ? <div className="evHint">{hint}</div> : null}
    </div>
  );
}
