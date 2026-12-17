"use client";

import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { FEGLIProfile } from "@/types/federal";
import { fegliAnnualCost } from "@/lib/fegli-rates";
import { usd } from "@/lib/format";

const BANDS: { label: string; age: number; maxAge: number }[] = [
  { label: "Under 35", age: 34, maxAge: 34 },
  { label: "35–39", age: 39, maxAge: 39 },
  { label: "40–44", age: 42, maxAge: 44 },
  { label: "45–49", age: 47, maxAge: 49 },
  { label: "50–54", age: 52, maxAge: 54 },
  { label: "55–59", age: 57, maxAge: 59 },
  { label: "60–64", age: 62, maxAge: 64 },
  { label: "65–69", age: 67, maxAge: 69 },
  { label: "70+", age: 75, maxAge: Infinity },
];

interface Props {
  profile: FEGLIProfile;
  salary: number;
  currentAge: number;
}

/**
 * Annual premium of the selected FEGLI enrollment at each OPM age band.
 * Bars run horizontally so the age labels stay readable on a phone.
 */
export default function FEGLIAgeBandChart({ profile, salary, currentAge }: Props) {
  const currentIndex = BANDS.findIndex((band) => currentAge <= band.maxAge);
  const data = BANDS.map((band) => ({
    label: band.label,
    premium: Math.round(fegliAnnualCost(profile, band.age, salary)),
  }));

  return (
    <div className="h-64 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 0, right: 8, left: 0, bottom: 0 }}
          barCategoryGap={4}
        >
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="label"
            width={68}
            tick={{ fontSize: 11, fill: "#21205f" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(value: number | string) => [usd(Number(value)), "Annual premium"]}
            cursor={{ fill: "rgba(33, 32, 95, 0.04)" }}
          />
          <Bar dataKey="premium" barSize={12} radius={[0, 4, 4, 0]} isAnimationActive={false}>
            {data.map((row, index) => (
              <Cell key={row.label} fill={index === currentIndex ? "#9c221f" : "#21205f"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
