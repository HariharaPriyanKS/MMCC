import type { ReactNode } from "react";

export function Stat({ label, value, helper }: { label: string; value: ReactNode; helper?: string }) {
  return (
    <div className="metric">
      <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--ink-soft)]">{label}</p>
      <div className="metric-value">{value}</div>
      {helper ? <p className="mt-1 text-xs text-[color:var(--ink-soft)]">{helper}</p> : null}
    </div>
  );
}
