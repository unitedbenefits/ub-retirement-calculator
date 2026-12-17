"use client";

import { useEffect, useId, useState } from "react";
import { formatThousands, parseMoney, usd } from "@/lib/format";
import {
  allocationRows,
  formatShare,
  illustrativeBlendReturn,
  sumAllocation,
  TSP_FUNDS,
  withFundDollars,
  type AllocationRow,
} from "@/lib/tsp-funds";
import type { TspFundId } from "@/types/federal";

interface Props {
  amounts: Partial<Record<TspFundId, number>>;
  balance: number;
  onAmounts: (next: ReturnType<typeof withFundDollars>) => void;
}

function DollarField({
  row,
  onChange,
}: {
  row: AllocationRow;
  onChange: (amount: number) => void;
}) {
  const autoId = useId();
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState(row.amount ? formatThousands(row.amount) : "");

  useEffect(() => {
    if (!focused) setText(row.amount ? formatThousands(row.amount) : "");
  }, [row.amount, focused]);

  return (
    <div className="grid grid-cols-[1fr_7.5rem] items-center gap-2 sm:grid-cols-[1fr_9rem_3.5rem]">
      <label htmlFor={autoId} className="text-sm font-semibold text-navy">
        <span className="block">{row.label}</span>
        <span className="block font-normal text-gray-500">{row.name}</span>
      </label>
      <div className="relative">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
        >
          $
        </span>
        <input
          id={autoId}
          type="text"
          inputMode="decimal"
          className="input pl-7"
          placeholder="0"
          aria-label={`${row.label} dollars`}
          value={text}
          onFocus={() => {
            setFocused(true);
            setText(row.amount ? String(row.amount) : "");
          }}
          onBlur={() => {
            setFocused(false);
            const next = Math.max(0, parseMoney(text));
            onChange(next);
            setText(next ? formatThousands(next) : "");
          }}
          onChange={(e) => {
            setText(e.target.value);
            const next = parseMoney(e.target.value);
            if (Number.isFinite(next)) onChange(Math.max(0, next));
          }}
        />
      </div>
      <span className="text-right text-sm font-semibold text-navy">{formatShare(row.share)}</span>
    </div>
  );
}

export default function TspAllocationEditor({ amounts, balance, onAmounts }: Props) {
  const rows = allocationRows(amounts);
  const total = sumAllocation(amounts);
  const blend = illustrativeBlendReturn(amounts);
  const blendPercent = blend === null ? null : Math.round(blend * 100);
  const individual = rows.filter((row) => row.group === "individual");
  const lifecycle = rows.filter((row) => row.group === "lifecycle");
  const mismatch = balance > 0 && total > 0 && Math.abs(balance - total) >= 1;

  const change = (id: TspFundId, amount: number) => onAmounts(withFundDollars(amounts, id, amount));

  return (
    <div className="space-y-4">
      <div>
        <span className="label">TSP investment allocation (optional)</span>
        <p className="text-sm text-gray-600">
          Enter the dollar amount in each fund, including the Lifecycle (L) Funds. Percentages
          are each fund&apos;s share of the dollars you enter, so the ones you fill in add up to
          100%.
        </p>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-semibold text-gray-700">Individual funds</p>
        {individual.map((row) => (
          <DollarField key={row.id} row={row} onChange={(amount) => change(row.id, amount)} />
        ))}
      </div>

      <div className="space-y-3">
        <p className="text-sm font-semibold text-gray-700">Lifecycle (L) Funds</p>
        {lifecycle.map((row) => (
          <DollarField key={row.id} row={row} onChange={(amount) => change(row.id, amount)} />
        ))}
      </div>

      <div className="rounded-lg bg-ivory px-4 py-3 text-sm text-gray-700">
        <p className="flex justify-between gap-3 font-semibold text-navy">
          <span>Total allocated</span>
          <span>{usd(total)}{total > 0 ? " · 100%" : ""}</span>
        </p>
        <p className="mt-1">
          {balance > 0
            ? "Growth uses your TSP balance above. These dollars are the breakdown of that balance, not money added on top."
            : "If you leave the TSP balance blank, growth uses this total."}
        </p>
        {mismatch && (
          <p className="mt-1">
            Fund dollars total {usd(total)} and your TSP balance is {usd(balance)}.
          </p>
        )}
        {blendPercent !== null && (
          <p className="mt-1">
            Illustrative blend for this mix, rounded to the nearest percent: {blendPercent}%. The
            results page uses that rate until you set your own investment return.
          </p>
        )}
      </div>
    </div>
  );
}
