"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TspMoneyBreakdown } from "@/lib/tsp-contributions";
import { roundCents } from "@/lib/tsp-contributions";
import { usd } from "@/lib/format";

const SERIES = [
  { key: "You", color: "#21205f" },
  { key: "1% automatic", color: "#c9a227" },
  { key: "Agency match", color: "#2e7d4f" },
  { key: "Missed match", color: "#9c221f" },
] as const;

function axisMoney(value: number): string {
  if (!Number.isFinite(value)) return "$0";
  if (Math.abs(value) >= 1000) return `$${Math.round(value / 1000)}k`;
  return `$${Math.round(value)}`;
}

/** Employee + agency dollars now, stacked beside the same picture at a 5% contribution. */
export default function TSPYearlyBar({ money }: { money: TspMoneyBreakdown }) {
  const fullMatchPortion = roundCents(Math.max(0, money.agencyAtFullMatch - money.automaticAnnual));
  const showMissed = money.missedAnnual >= 1;
  const data = [
    {
      name: "Your plan",
      You: money.employeeAnnual,
      "1% automatic": money.automaticAnnual,
      "Agency match": money.matchAnnual,
      "Missed match": showMissed ? money.missedAnnual : 0,
    },
    {
      name: "At 5%",
      You: money.employeeAtFullMatch,
      "1% automatic": money.automaticAnnual,
      "Agency match": fullMatchPortion,
      "Missed match": 0,
    },
  ];

  return (
    <div className="min-w-0">
      <div className="h-52 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
            <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#21205f" }} axisLine={false} tickLine={false} />
            <YAxis
              tickFormatter={axisMoney}
              tick={{ fontSize: 11, fill: "#6b7280" }}
              width={44}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(value: number | string, name: number | string) => [usd(Number(value)), String(name)]}
              cursor={{ fill: "rgba(33, 32, 95, 0.04)" }}
            />
            {SERIES.map((series, index) => (
              <Bar
                key={series.key}
                dataKey={series.key}
                stackId="tsp"
                fill={series.color}
                isAnimationActive={false}
                radius={index === SERIES.length - 1 ? [4, 4, 0, 0] : undefined}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {SERIES.filter((series) => series.key !== "Missed match" || showMissed).map((series) => (
          <li key={series.key} className="flex items-center gap-1.5 text-xs text-gray-600">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: series.color }} aria-hidden="true" />
            {series.key}
          </li>
        ))}
      </ul>
    </div>
  );
}
