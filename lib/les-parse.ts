/**
 * Normalize a model JSON object into LESParseResult. Unknown or unreadable
 * fields become null — we never invent a salary, date, or enrollment.
 */

import type {
  FEGLIEnrollment,
  LESParseResult,
  RetirementSystem,
  TSPTaxType,
} from "@/types/federal";

const RETIREMENT_SYSTEMS = new Set<RetirementSystem>(["FERS", "CSRS", "FERS-RAE"]);
const FEGLI = new Set<FEGLIEnrollment>(["none", "basic", "basic-a", "basic-b", "basic-c"]);

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function moneyOrNull(value: unknown): number | null {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value.replace(/[$,\s]/g, ""))
        : NaN;
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

function percentOrNull(value: unknown): number | null {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value.replace(/%/g, ""))
        : NaN;
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return Math.round(n * 100) / 100;
}

function keyOf(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase().replace(/[\s_]+/g, "-") : "";
}

export function normalizeScd(value: unknown, todayIso?: string): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  let iso = trimmed;
  const us = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (us) iso = `${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  if (year < 1950) return null;
  const today = todayIso ?? new Date().toISOString().slice(0, 10);
  if (iso > today) return null;
  return iso;
}

function retirementSystemOrNull(value: unknown): RetirementSystem | null {
  const key = keyOf(value).replace(/\+/g, "-");
  if (key === "fers") return "FERS";
  if (key === "csrs") return "CSRS";
  if (key === "fers-rae" || key === "fersrae" || key === "rae") return "FERS-RAE";
  if (RETIREMENT_SYSTEMS.has(value as RetirementSystem)) return value as RetirementSystem;
  return null;
}

function tspTaxOrNull(value: unknown): TSPTaxType | null {
  const key = keyOf(value);
  if (key === "traditional" || key === "pre-tax" || key === "pretax") return "traditional";
  if (key === "roth") return "roth";
  if (key === "split" || key === "both" || key === "mixed") return "split";
  return null;
}

function contributionTypeOrNull(value: unknown): "percent" | "dollar" | null {
  const key = keyOf(value);
  if (key === "percent" || key === "percentage" || key === "%") return "percent";
  if (key === "dollar" || key === "dollars" || key === "amount") return "dollar";
  return null;
}

function fegliOrNull(value: unknown): FEGLIEnrollment | null {
  const key = keyOf(value).replace(/\+/g, "-");
  if (["none", "no", "waived", "not-enrolled", "declined"].includes(key)) return "none";
  if (["basic", "basic-only"].includes(key)) return "basic";
  if (["basic-a", "option-a"].includes(key)) return "basic-a";
  if (["basic-b", "option-b"].includes(key)) return "basic-b";
  if (["basic-c", "option-c"].includes(key)) return "basic-c";
  if (FEGLI.has(value as FEGLIEnrollment)) return value as FEGLIEnrollment;
  return null;
}

function multipleOrNull(value: unknown): 1 | 2 | 3 | 4 | 5 | null {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  if (!raw) return null;
  const n = Number(raw.replace(/×/g, "").replace(/x$/i, ""));
  if (!Number.isInteger(n) || n < 1 || n > 5) return null;
  return n as 1 | 2 | 3 | 4 | 5;
}

function boolOrNull(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value !== "string") return null;
  const key = value.trim().toLowerCase();
  if (["true", "yes", "y", "enrolled"].includes(key)) return true;
  if (["false", "no", "n"].includes(key)) return false;
  return null;
}

function confidenceOf(value: unknown): LESParseResult["confidence"] {
  if (value === "high" || value === "medium" || value === "low") return value;
  return "low";
}

function payPeriodOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, 120) : null;
}

/** Returns null when the model output is not a JSON object. */
export function normalizeLesParseResult(value: unknown, todayIso?: string): LESParseResult | null {
  const record = asRecord(value);
  if (!record) return null;
  return {
    grossPay: moneyOrNull(record.grossPay),
    ytdEarnings: moneyOrNull(record.ytdEarnings),
    tspContribution: moneyOrNull(record.tspContribution),
    tspContributionType: contributionTypeOrNull(record.tspContributionType),
    fegliDeduction: moneyOrNull(record.fegliDeduction),
    payPeriod: payPeriodOrNull(record.payPeriod),
    annualSalary: moneyOrNull(record.annualSalary),
    scd: normalizeScd(record.scd, todayIso),
    retirementSystem: retirementSystemOrNull(record.retirementSystem),
    tspTaxType: tspTaxOrNull(record.tspTaxType),
    tspTraditionalPercent: percentOrNull(record.tspTraditionalPercent),
    fegliEnrollment: fegliOrNull(record.fegliEnrollment),
    fegliOptionBMultiple: multipleOrNull(record.fegliOptionBMultiple),
    fehb: boolOrNull(record.fehb),
    hsa: boolOrNull(record.hsa),
    confidence: confidenceOf(record.confidence),
  };
}
