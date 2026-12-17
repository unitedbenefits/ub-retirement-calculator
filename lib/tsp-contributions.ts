/**
 * 2026 TSP elective-deferral limits, per-paycheck conversion, agency-match
 * dollars, and Roth/Traditional split. Pure functions shared by Step 2,
 * the submission payload, and unit tests.
 *
 * Agency match uses the same FERS formula as `agencyMatch` in
 * tsp-projections.ts (1% automatic + dollar-for-dollar on the first 3% +
 * 50¢ on the next 2%). The Yes/No "full match" flag is derived from that
 * math so dollar mode cannot disagree with the report.
 */

import type { TSPContributionMode } from "@/types/federal";
import { agencyMatch, missedMatch } from "@/lib/tsp-projections";

export const IRS_TAX_YEAR = 2026;
export const IRS_ELECTIVE_DEFERRAL_2026 = 24_500;
export const IRS_CATCH_UP_STANDARD_2026 = 8_000;
export const IRS_CATCH_UP_SUPER_2026 = 11_250;
/** Federal biweekly pay periods. Yearly ÷ 26 matches a Leave & Earnings Statement. */
export const PAY_PERIODS_PER_YEAR = 26;

export const TSP_FUNDS = ["G", "F", "C", "S", "I", "L"] as const;
export type TSPFund = (typeof TSP_FUNDS)[number];

export type CatchUpTier = "none" | "standard" | "super";

export interface ContributionState {
  contributionMode: TSPContributionMode;
  contributionValue: number;
  fullMatch: boolean;
}

export interface TspMoneyBreakdown {
  salary: number;
  contributionMode: TSPContributionMode;
  contributionValue: number;
  /** Employee elective deferral for the year (agency dollars are not included). */
  employeeAnnual: number;
  employeePerPaycheck: number;
  /** Effective percent of salary. Percent mode returns the entered percent. */
  employeePercent: number;
  /** The 1% automatic agency contribution. */
  automaticAnnual: number;
  /** Agency match on top of the 1% automatic (up to 4% of salary). */
  matchAnnual: number;
  /** Automatic + match. */
  agencyAnnual: number;
  /** Employee + agency. */
  totalAnnual: number;
  /** Agency dollars if the employee contributed at least 5%. */
  agencyAtFullMatch: number;
  /** Employee dollars on the "at 5%" comparison (never less than what they contribute now). */
  employeeAtFullMatch: number;
  missedAnnual: number;
  missedPerPaycheck: number;
  fullMatch: boolean;
}

export interface IrsLimitStatus {
  taxYear: number;
  /** Age attained during the tax year (age on Dec 31). Null when DOB is missing. */
  age: number | null;
  tier: CatchUpTier;
  base: number;
  catchUp: number;
  limit: number;
  annual: number;
  remaining: number;
  overBy: number;
  over: boolean;
  /** Catch-up dollars still unused. 0 when not eligible, at the limit, or over. */
  unusedCatchUp: number;
}

export interface ContributionSplit {
  traditionalShare: number;
  traditional: number;
  roth: number;
}

/** Round to the nearest cent so paycheck × 26 round-trips cleanly. */
export function roundCents(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

/**
 * Age the participant attains during `year` — their age on December 31.
 * That is the age the IRS uses for catch-up eligibility.
 */
export function ageAttainedInYear(dob: string, year: number): number | null {
  if (!dob || !Number.isInteger(year)) return null;
  const d = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const age = year - d.getFullYear();
  if (age < 0 || age > 120) return null;
  return age;
}

export function catchUpTierForAge(age: number | null): CatchUpTier {
  if (age === null) return "none";
  if (age >= 60 && age <= 63) return "super";
  if ((age >= 50 && age <= 59) || age >= 64) return "standard";
  return "none";
}

export function catchUpDollars(tier: CatchUpTier): number {
  if (tier === "super") return IRS_CATCH_UP_SUPER_2026;
  if (tier === "standard") return IRS_CATCH_UP_STANDARD_2026;
  return 0;
}

export function irsLimitStatus(
  dob: string,
  employeeAnnual: number,
  year = IRS_TAX_YEAR
): IrsLimitStatus {
  const age = ageAttainedInYear(dob, year);
  const tier = catchUpTierForAge(age);
  const catchUp = catchUpDollars(tier);
  const base = IRS_ELECTIVE_DEFERRAL_2026;
  const limit = base + catchUp;
  const annual = Math.max(0, Number.isFinite(employeeAnnual) ? employeeAnnual : 0);
  const overBy = Math.max(0, roundCents(annual - limit));
  const remaining = Math.max(0, roundCents(limit - annual));
  const over = overBy > 0;
  const catchUpUsed = Math.max(0, Math.min(catchUp, annual - base));
  const unusedCatchUp = !over && catchUp > 0 ? roundCents(catchUp - catchUpUsed) : 0;
  return {
    taxYear: year,
    age,
    tier,
    base,
    catchUp,
    limit,
    annual,
    remaining,
    overBy,
    over,
    unusedCatchUp,
  };
}

export function perPaycheckFromAnnual(annual: number): number {
  return roundCents(annual / PAY_PERIODS_PER_YEAR);
}

export function annualFromPerPaycheck(perPaycheck: number): number {
  return roundCents(Math.max(0, perPaycheck) * PAY_PERIODS_PER_YEAR);
}

/**
 * Editing the per-paycheck field rewrites the stored yearly amount.
 * If the typed paycheck still equals the paycheck we display for the
 * current yearly amount, keep the yearly amount so blur doesn't drift by a cent.
 */
export function annualKeepingUnchangedPaycheck(currentAnnual: number, paycheckInput: number): number {
  const shown = perPaycheckFromAnnual(currentAnnual);
  if (roundCents(paycheckInput) === shown) return roundCents(currentAnnual);
  return annualFromPerPaycheck(paycheckInput);
}

/** Employee deferral in dollars. Percent mode is `value` percent of salary. */
export function employeeAnnual(
  mode: TSPContributionMode,
  contributionValue: number,
  salary: number
): number {
  const value = Math.max(0, contributionValue);
  if (mode === "percent") return roundCents(Math.max(0, salary) * (value / 100));
  return roundCents(value);
}

/**
 * Effective contribution percent. Percent mode returns the entered percent
 * (even when salary is 0) so it stays aligned with the report.
 */
export function employeePercent(
  mode: TSPContributionMode,
  contributionValue: number,
  salary: number
): number {
  if (mode === "percent") return Math.max(0, contributionValue);
  if (!(salary > 0)) return 0;
  return (Math.max(0, contributionValue) / salary) * 100;
}

/**
 * True when the contribution earns the full 5% agency contribution.
 * A fraction of a percent caused by paycheck rounding still counts when
 * the missed match is under $1.
 */
export function isFullAgencyMatch(salary: number, percent: number): boolean {
  if (percent >= 5) return true;
  if (!(salary > 0)) return false;
  return missedMatch(salary, percent) < 1;
}

export function tspMoneyBreakdown(input: {
  salary: number;
  contributionMode: TSPContributionMode;
  contributionValue: number;
}): TspMoneyBreakdown {
  const salary = Math.max(0, input.salary);
  const contributionMode = input.contributionMode === "dollar" ? "dollar" : "percent";
  const contributionValue = input.contributionValue;
  const employee = employeeAnnual(contributionMode, contributionValue, salary);
  const percent = employeePercent(contributionMode, contributionValue, salary);
  const agencyAnnual = roundCents(agencyMatch(salary, percent));
  const automaticAnnual = roundCents(salary * 0.01);
  const matchAnnual = roundCents(Math.max(0, agencyAnnual - automaticAnnual));
  const agencyAtFullMatch = roundCents(agencyMatch(salary, 5));
  const missedAnnual = roundCents(missedMatch(salary, percent));
  const fullMatch = isFullAgencyMatch(salary, percent);
  return {
    salary,
    contributionMode,
    contributionValue,
    employeeAnnual: employee,
    employeePerPaycheck: perPaycheckFromAnnual(employee),
    employeePercent: percent,
    automaticAnnual,
    matchAnnual,
    agencyAnnual,
    totalAnnual: roundCents(employee + agencyAnnual),
    agencyAtFullMatch,
    employeeAtFullMatch: roundCents(Math.max(employee, salary * 0.05)),
    missedAnnual,
    missedPerPaycheck: perPaycheckFromAnnual(missedAnnual),
    fullMatch,
  };
}

export function withContribution(
  mode: TSPContributionMode,
  contributionValue: number,
  salary: number
): ContributionState {
  const value = mode === "dollar" ? roundCents(Math.max(0, contributionValue)) : Math.max(0, contributionValue);
  const percent = employeePercent(mode, value, salary);
  return {
    contributionMode: mode,
    contributionValue: value,
    fullMatch: isFullAgencyMatch(salary, percent),
  };
}

/** Switch % ↔ dollar without dropping the contribution or desyncing the match flag. */
export function switchContributionMode(
  current: { contributionMode: TSPContributionMode; contributionValue: number },
  nextMode: TSPContributionMode,
  salary: number
): ContributionState {
  if (current.contributionMode === nextMode) {
    return withContribution(nextMode, current.contributionValue, salary);
  }
  if (nextMode === "dollar") {
    return withContribution(
      "dollar",
      employeeAnnual("percent", current.contributionValue, salary),
      salary
    );
  }
  const percent = employeePercent("dollar", current.contributionValue, salary);
  return withContribution("percent", Math.round(percent * 10) / 10, salary);
}

export function raiseToFullMatch(mode: TSPContributionMode, salary: number): ContributionState {
  if (mode === "percent") return withContribution("percent", 5, salary);
  return withContribution("dollar", roundCents(Math.max(0, salary) * 0.05), salary);
}

export function lowerBelowFullMatch(mode: TSPContributionMode, salary: number): ContributionState {
  if (mode === "percent") return withContribution("percent", 4, salary);
  return withContribution("dollar", roundCents(Math.max(0, salary) * 0.04), salary);
}

/** 0–100. Missing or invalid values default to an even split. */
export function normalizeTraditionalShare(value: unknown): number {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  if (!Number.isFinite(n)) return 50;
  return Math.min(100, Math.max(0, Math.round(n * 10000) / 10000));
}

export function splitAmounts(annual: number, traditionalShare: number): ContributionSplit {
  const share = normalizeTraditionalShare(traditionalShare);
  const base = roundCents(Math.max(0, annual));
  const traditional = roundCents((base * share) / 100);
  const roth = roundCents(base - traditional);
  return { traditionalShare: share, traditional, roth };
}

export function shareFromTraditionalDollars(annual: number, traditionalDollars: number): number {
  const base = roundCents(Math.max(0, annual));
  if (!(base > 0)) return 50;
  const traditional = Math.min(base, roundCents(Math.max(0, traditionalDollars)));
  return normalizeTraditionalShare((traditional / base) * 100);
}

export function shareFromRothDollars(annual: number, rothDollars: number): number {
  const base = roundCents(Math.max(0, annual));
  if (!(base > 0)) return 50;
  const roth = Math.min(base, roundCents(Math.max(0, rothDollars)));
  return shareFromTraditionalDollars(base, roundCents(base - roth));
}

export function allocationFromFundDollars(
  fundDollars: Partial<Record<TSPFund, number>> | undefined,
  previous: string[]
): string[] {
  const nonzero = TSP_FUNDS.filter((fund) => (fundDollars?.[fund] ?? 0) > 0);
  return nonzero.length > 0 ? [...nonzero] : previous;
}

/** Fields the submissions API should persist. Match is derived, never the raw toggle. */
export function submissionTspFields(input: {
  salary: number;
  contributionMode: unknown;
  contributionValue: unknown;
  taxType: unknown;
  traditionalShare: unknown;
  fullMatch?: unknown;
}): {
  tsp_contribution_mode: "percent" | "dollar";
  tsp_contribution_value: number;
  tsp_tax_type: "roth" | "traditional" | "split";
  tsp_full_match: boolean;
  tsp_traditional_percent: number | null;
} {
  const mode = input.contributionMode === "dollar" ? "dollar" : "percent";
  const contributionValue =
    typeof input.contributionValue === "number" && Number.isFinite(input.contributionValue)
      ? input.contributionValue
      : 0;
  const taxType =
    input.taxType === "roth" || input.taxType === "traditional" || input.taxType === "split"
      ? input.taxType
      : "traditional";
  const salary = typeof input.salary === "number" && Number.isFinite(input.salary) ? input.salary : 0;
  const percent = employeePercent(mode, contributionValue, salary);
  return {
    tsp_contribution_mode: mode,
    tsp_contribution_value: contributionValue,
    tsp_tax_type: taxType,
    tsp_full_match: isFullAgencyMatch(salary, percent),
    tsp_traditional_percent: taxType === "split" ? normalizeTraditionalShare(input.traditionalShare) : null,
  };
}
