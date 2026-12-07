"use client";

import { cn } from "@/lib/utils";

export interface LabChartDatum {
  name: string;
  value: number;
  fill: string;
}

export interface TeammateChartDatum {
  name: string;
  wilson: number;
  quimica: number;
  pj: number;
}

export interface RivalChartDatum {
  name: string;
  balance: number;
  record: string;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

export function LabSubgroupChart({ data }: { data: LabChartDatum[] }) {
  return (
    <div
      className="mt-4 border-t border-rule"
      role="list"
      aria-label="Índices del subgrupo"
    >
      {data.map((entry) => {
        const pct = clampPct(entry.value);
        return (
          <div
            key={entry.name}
            role="listitem"
            className="grid grid-cols-[minmax(6rem,auto)_1fr_3.75rem] items-center gap-3 border-b border-rule py-2.5"
          >
            <span className="text-xs font-semibold text-ink">
              {entry.name}
            </span>
            <div
              className="h-2.5 w-full overflow-hidden bg-surface-subtle"
              aria-hidden="true"
            >
              <div
                className="h-full transition-[width] duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: entry.fill,
                }}
              />
            </div>
            <span className="font-display text-right text-sm font-extrabold text-ink tabular-nums">
              {entry.value.toFixed(1)}%
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function TeammatesChart({ data }: { data: TeammateChartDatum[] }) {
  return (
    <div
      className="border-t border-rule"
      role="list"
      aria-label="Mejores socios por Wilson CT%"
    >
      {data.map((entry) => {
        const pct = clampPct(entry.wilson);
        return (
          <div
            key={entry.name}
            role="listitem"
            title={`${entry.name}: Wilson CT% ${entry.wilson.toFixed(1)}% · Química ${entry.quimica.toFixed(1)}% (${entry.pj} PJ)`}
            className="border-b border-rule py-2.5"
          >
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-ink">
                {entry.name}
              </span>
              <span className="font-display shrink-0 text-sm font-extrabold text-pitch-800 tabular-nums">
                {entry.wilson.toFixed(1)}%
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden bg-surface-subtle"
              aria-hidden="true"
            >
              <div
                className="h-full bg-[var(--theme-chart-positive)] transition-[width] duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function RivalsChart({ data }: { data: RivalChartDatum[] }) {
  const maxAbs = Math.max(1, ...data.map((d) => Math.abs(d.balance)));

  return (
    <div
      className="border-t border-rule"
      role="list"
      aria-label="Balance mano a mano contra rivales"
    >
      {data.map((entry) => {
        const widthPct = Math.min(100, (Math.abs(entry.balance) / maxAbs) * 100);
        const formatted =
          entry.balance > 0 ? `+${entry.balance}` : `${entry.balance}`;
        return (
          <div
            key={entry.name}
            role="listitem"
            title={`${entry.name}: ${formatted} (${entry.record})`}
            className="border-b border-rule py-2.5"
          >
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-ink">
                {entry.name}
              </span>
              <span
                className={cn(
                  "font-display shrink-0 text-sm font-extrabold tabular-nums",
                  entry.balance > 0
                    ? "text-pitch-800"
                    : entry.balance < 0
                      ? "text-crimson-600"
                      : "text-ink-muted"
                )}
              >
                {formatted}
              </span>
            </div>
            <div
              className="flex h-2 w-full items-center bg-surface-subtle"
              aria-hidden="true"
            >
              <div className="flex h-full w-1/2 justify-end">
                {entry.balance < 0 && (
                  <div
                    className="h-full bg-[var(--theme-chart-negative)] transition-[width] duration-300"
                    style={{ width: `${widthPct}%` }}
                  />
                )}
              </div>
              <div className="h-full w-px shrink-0 bg-rule-strong" />
              <div className="flex h-full w-1/2 justify-start">
                {entry.balance > 0 && (
                  <div
                    className="h-full bg-[var(--theme-chart-positive)] transition-[width] duration-300"
                    style={{ width: `${widthPct}%` }}
                  />
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
