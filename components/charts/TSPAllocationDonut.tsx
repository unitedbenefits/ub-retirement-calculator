"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { usd } from "@/lib/format";
import { allocationRows, formatShare } from "@/lib/tsp-funds";
import type { TspFundId } from "@/types/federal";

const FUND_COLORS: Partial<Record<TspFundId, string>> = {
  G: "#21205f",
  F: "#5c6b8a",
  C: "#c9a227",
  S: "#2e7d4f",
  I: "#9c221f",
  "L-Income": "#6e5484",
  "L-2030": "#3d6b8a",
  "L-2035": "#8a5a3d",
  "L-2040": "#4a6741",
  "L-2045": "#7a6240",
  "L-2050": "#5c4d7a",
  "L-2055": "#8a7340",
  "L-2060": "#3f5f73",
  "L-2065": "#7a4e55",
  "L-2070": "#4f6b58",
  "L-2075": "#6a5878",
};

interface Props {
  amounts?: Partial<Record<TspFundId, number>>;
}

/** Donut of non-zero TSP fund dollars. Hidden by the parent until any amount is entered. */
export default function TSPAllocationDonut({ amounts }: Props) {
  const slices = allocationRows(amounts)
    .filter((row) => row.amount > 0)
    .map((row) => ({
      fund: row.id,
      name: row.label,
      value: row.amount,
      share: formatShare(row.share),
      color: FUND_COLORS[row.id] ?? "#21205f",
    }));
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  if (total <= 0) return null;

  return (
    <div className="min-w-0">
      <div className="h-44 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              innerRadius={52}
              outerRadius={74}
              paddingAngle={slices.length > 1 ? 2 : 0}
              stroke="#ffffff"
              isAnimationActive={false}
            >
              {slices.map((slice) => (
                <Cell key={slice.fund} fill={slice.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: number | string, name: number | string) => [
                usd(Number(value)),
                String(name),
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-1 space-y-1.5">
        {slices.map((slice) => (
            <li key={slice.fund} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                  aria-hidden="true"
                />
                <span className="truncate text-gray-700">{slice.name}</span>
              </span>
              <span className="shrink-0 tabular-nums font-semibold text-navy">
                {usd(slice.value)} · {slice.share}
              </span>
            </li>
        ))}
      </ul>
    </div>
  );
}
