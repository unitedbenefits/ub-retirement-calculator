"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { TSP_FUNDS, type TSPFund } from "@/lib/tsp-contributions";
import { usd } from "@/lib/format";

const FUND_COLORS: Record<TSPFund, string> = {
  G: "#21205f",
  F: "#5c6b8a",
  C: "#c9a227",
  S: "#2e7d4f",
  I: "#9c221f",
  L: "#6e5484",
};

const FUND_NAMES: Record<TSPFund, string> = {
  G: "G Fund",
  F: "F Fund",
  C: "C Fund",
  S: "S Fund",
  I: "I Fund",
  L: "L Fund",
};

interface Props {
  fundDollars?: Partial<Record<TSPFund, number>>;
}

/** Donut of non-zero TSP fund dollars. Hidden by the parent until any amount is entered. */
export default function TSPAllocationDonut({ fundDollars }: Props) {
  const slices = TSP_FUNDS.map((fund) => ({
    fund,
    name: FUND_NAMES[fund],
    value: Math.max(0, fundDollars?.[fund] ?? 0),
    color: FUND_COLORS[fund],
  })).filter((slice) => slice.value > 0);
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
        {slices.map((slice) => {
          const share = (slice.value / total) * 100;
          return (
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
                {usd(slice.value)} · {share.toFixed(1)}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
