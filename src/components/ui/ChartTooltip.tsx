import React from 'react';
import { formatINR } from '../../lib/finance/currency';

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
  payload?: { fill?: string; name?: string };
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
  valueMultiplier?: number;
}

export const ChartTooltip: React.FC<ChartTooltipProps> = ({
  active,
  payload,
  label,
  valueMultiplier = 100,
}) => {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div
      className="rounded-xl bg-[#fffefa] border border-[#d9cee9] px-3.5 py-2.5 text-xs text-[#0c0809] min-w-[140px]"
      style={{
        boxShadow: '0 10px 28px -12px rgba(71, 34, 140, 0.28), 0 2px 6px rgba(12, 8, 9, 0.06)',
      }}
    >
      {label && (
        <p className="font-display font-semibold text-[#0c0809] mb-1.5 pb-1 border-b border-[#ece2ca]">
          {label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const rawVal = Number(entry.value ?? 0);
          const swatch = entry.color ?? entry.payload?.fill ?? '#47228c';
          const entryName = entry.name ?? entry.payload?.name ?? 'Amount';
          return (
            <div key={`${entryName}-${idx}`} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-[#4a4044]">
                <span
                  className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                  style={{ backgroundColor: swatch }}
                  aria-hidden="true"
                />
                <span>{entryName}</span>
              </span>
              <span className="font-semibold tabular text-[#0c0809]">
                {formatINR(Math.round(rawVal * valueMultiplier))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
