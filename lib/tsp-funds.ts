/**
 * TSP fund catalog and dollar-allocation math.
 *
 * Lifecycle funds are the 11 active L Funds (L Income and L 2030–L 2075).
 * Each fund carries an illustrative nominal annual return used only to
 * suggest a blended rate from the dollars the user enters. These are planning
 * assumptions, not TSP forecasts. The results-page return slider is whole
 * percents, so the blend is rounded to the nearest percent before it drives
 * a projection.
 */

import type { TspFundId } from "@/types/federal";

export interface TspFundDefinition {
  id: TspFundId;
  label: string;
  name: string;
  group: "individual" | "lifecycle";
  /** Illustrative nominal annual return, as a decimal. */
  assumedReturn: number;
}

export const TSP_FUNDS: TspFundDefinition[] = [
  { id: "G", label: "G Fund", name: "Government Securities", group: "individual", assumedReturn: 0.04 },
  { id: "F", label: "F Fund", name: "Fixed Income", group: "individual", assumedReturn: 0.045 },
  { id: "C", label: "C Fund", name: "Common Stock", group: "individual", assumedReturn: 0.08 },
  { id: "S", label: "S Fund", name: "Small Cap Stock", group: "individual", assumedReturn: 0.085 },
  { id: "I", label: "I Fund", name: "International Stock", group: "individual", assumedReturn: 0.07 },
  { id: "L-Income", label: "L Income", name: "Lifecycle Income", group: "lifecycle", assumedReturn: 0.05 },
  { id: "L-2030", label: "L 2030", name: "Lifecycle 2030", group: "lifecycle", assumedReturn: 0.055 },
  { id: "L-2035", label: "L 2035", name: "Lifecycle 2035", group: "lifecycle", assumedReturn: 0.06 },
  { id: "L-2040", label: "L 2040", name: "Lifecycle 2040", group: "lifecycle", assumedReturn: 0.065 },
  { id: "L-2045", label: "L 2045", name: "Lifecycle 2045", group: "lifecycle", assumedReturn: 0.07 },
  { id: "L-2050", label: "L 2050", name: "Lifecycle 2050", group: "lifecycle", assumedReturn: 0.073 },
  { id: "L-2055", label: "L 2055", name: "Lifecycle 2055", group: "lifecycle", assumedReturn: 0.076 },
  { id: "L-2060", label: "L 2060", name: "Lifecycle 2060", group: "lifecycle", assumedReturn: 0.078 },
  { id: "L-2065", label: "L 2065", name: "Lifecycle 2065", group: "lifecycle", assumedReturn: 0.08 },
  { id: "L-2070", label: "L 2070", name: "Lifecycle 2070", group: "lifecycle", assumedReturn: 0.081 },
  { id: "L-2075", label: "L 2075", name: "Lifecycle 2075", group: "lifecycle", assumedReturn: 0.082 },
];

export const TSP_FUND_IDS: TspFundId[] = TSP_FUNDS.map((fund) => fund.id);

const FUND_BY_ID = new Map(TSP_FUNDS.map((fund) => [fund.id, fund]));

export function isTspFundId(value: unknown): value is TspFundId {
  return typeof value === "string" && FUND_BY_ID.has(value as TspFundId);
}

export function fundById(id: TspFundId): TspFundDefinition {
  const fund = FUND_BY_ID.get(id);
  if (!fund) throw new Error(`Unknown TSP fund ${id}`);
  return fund;
}

/** Keep only known funds with a positive finite dollar amount, rounded to cents. */
export function normalizeAllocationAmounts(raw: unknown): Partial<Record<TspFundId, number>> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const source = raw as Record<string, unknown>;
  const out: Partial<Record<TspFundId, number>> = {};
  for (const id of TSP_FUND_IDS) {
    const value = source[id];
    const numeric = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
    if (!Number.isFinite(numeric) || numeric <= 0) continue;
    out[id] = Math.round(numeric * 100) / 100;
  }
  return out;
}

export function sumAllocation(amounts: Partial<Record<TspFundId, number>> | undefined): number {
  const normalized = normalizeAllocationAmounts(amounts);
  return TSP_FUND_IDS.reduce((sum, id) => sum + (normalized[id] ?? 0), 0);
}

/**
 * Shares of a dollar total, rounded to 0.1 percentage point, that still add
 * up to exactly 100% (largest-remainder).
 */
export function roundedShares(amounts: number[]): number[] {
  const clean = amounts.map((amount) => (Number.isFinite(amount) && amount > 0 ? amount : 0));
  const total = clean.reduce((sum, amount) => sum + amount, 0);
  if (total <= 0) return clean.map(() => 0);
  const tenths = clean.map((amount) => (amount / total) * 1000);
  const floors = tenths.map((value) => Math.floor(value + 1e-9));
  let leftover = Math.max(0, 1000 - floors.reduce((sum, value) => sum + value, 0));
  leftover = Math.min(leftover, clean.length);
  const order = tenths
    .map((value, index) => ({ index, frac: value - Math.floor(value) }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index);
  const units = [...floors];
  for (let i = 0; i < leftover; i++) units[order[i].index] += 1;
  return units.map((unit) => unit / 1000);
}

export function formatShare(share: number): string {
  if (!Number.isFinite(share) || share <= 0) return "0%";
  const tenths = Math.round(share * 1000) / 10;
  return Number.isInteger(tenths) ? `${tenths}%` : `${tenths.toFixed(1)}%`;
}

export interface AllocationRow extends TspFundDefinition {
  amount: number;
  /** Share of the dollars entered (0–1). Rows with money sum to 1. */
  share: number;
}

export function allocationRows(
  amounts: Partial<Record<TspFundId, number>> | undefined
): AllocationRow[] {
  const normalized = normalizeAllocationAmounts(amounts);
  const funded = TSP_FUNDS.filter((fund) => (normalized[fund.id] ?? 0) > 0);
  const shares = roundedShares(funded.map((fund) => normalized[fund.id] ?? 0));
  const shareById = new Map(funded.map((fund, index) => [fund.id, shares[index] ?? 0]));
  return TSP_FUNDS.map((fund) => ({
    ...fund,
    amount: normalized[fund.id] ?? 0,
    share: shareById.get(fund.id) ?? 0,
  }));
}

export function withFundDollars(
  current: Partial<Record<TspFundId, number>> | undefined,
  fund: TspFundId,
  amount: number
): { allocationAmounts: Partial<Record<TspFundId, number>>; allocation: string[] } {
  const allocationAmounts = normalizeAllocationAmounts(current);
  const clean = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  if (clean > 0) allocationAmounts[fund] = Math.round(clean * 100) / 100;
  else delete allocationAmounts[fund];
  const allocation = TSP_FUND_IDS.filter((id) => (allocationAmounts[id] ?? 0) > 0);
  return { allocationAmounts, allocation };
}

/**
 * Labels saved on `tsp_allocation`. Dollar entries win. If the user has not
 * entered dollars, keep legacy checkbox labels (including the old "L").
 */
export function allocationLabels(
  amounts: Partial<Record<TspFundId, number>> | undefined,
  legacy: unknown
): string[] {
  const fromDollars = TSP_FUND_IDS.filter((id) => (normalizeAllocationAmounts(amounts)[id] ?? 0) > 0);
  if (fromDollars.length > 0) return fromDollars;
  if (!Array.isArray(legacy)) return [];
  return legacy
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim().slice(0, 40));
}

/** Dollar-weighted illustrative return, or null when no fund dollars are entered. */
export function illustrativeBlendReturn(
  amounts: Partial<Record<TspFundId, number>> | undefined
): number | null {
  const rows = allocationRows(amounts).filter((row) => row.amount > 0);
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  if (total <= 0) return null;
  return rows.reduce((sum, row) => sum + row.assumedReturn * (row.amount / total), 0);
}

/**
 * Return used for growth. A manual slider choice wins. Otherwise a fund-dollar
 * mix supplies the illustrative blend, snapped to the nearest whole percent.
 */
export function resolveProjectionReturn(
  tspReturn: number,
  manual: boolean,
  amounts: Partial<Record<TspFundId, number>> | undefined
): number {
  if (manual && Number.isFinite(tspReturn)) return tspReturn;
  const blend = illustrativeBlendReturn(amounts);
  if (blend === null) return Number.isFinite(tspReturn) ? tspReturn : 0.06;
  return Math.round(blend * 100) / 100;
}

/**
 * Balance that growth runs on. An entered TSP balance is the account total
 * (fund dollars are a breakdown, not extra money). If the balance is blank,
 * the sum of the fund dollars is the balance.
 */
export function tspBalanceForProjection(
  balance: number,
  amounts: Partial<Record<TspFundId, number>> | undefined
): number {
  if (Number.isFinite(balance) && balance > 0) return balance;
  return sumAllocation(amounts);
}
