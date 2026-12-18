/**
 * Map a parsed LES onto wizard fields. Null extractions leave the current
 * answer in place so a partial read never blanks something the user entered.
 */

import type { LesAutofillItem, LesUploadState, WizardState } from "@/components/wizard-state";
import { usd, usdCents } from "@/lib/format";
import { annualFromPerPaycheck, normalizeTraditionalShare, PAY_PERIODS_PER_YEAR, withContribution } from "@/lib/tsp-contributions";
import type { FEGLIEnrollment, LESParseResult, TSPTaxType } from "@/types/federal";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const FEGLI_LABELS: Record<FEGLIEnrollment, string> = {
  none: "None",
  basic: "Basic Only",
  "basic-a": "Basic + Option A",
  "basic-b": "Basic + Option B",
  "basic-c": "Basic + Option C",
};

function moneyLabel(n: number): string {
  return Math.round(n * 100) % 100 === 0 ? usd(n) : usdCents(n);
}

function formatPercent(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatIsoDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const name = MONTHS[month - 1];
  if (!name || !day || !year) return iso;
  return `${name} ${day}, ${year}`;
}

function salaryFromLes(parsed: LESParseResult): { amount: number; label: string } | null {
  if (parsed.annualSalary && parsed.annualSalary > 0) {
    const amount = Math.round(parsed.annualSalary);
    return { amount, label: usd(amount) };
  }
  if (parsed.grossPay && parsed.grossPay > 0) {
    const biweekly = !parsed.payPeriod || /bi-?week/i.test(parsed.payPeriod);
    const periods = biweekly ? PAY_PERIODS_PER_YEAR : 12;
    const amount = Math.round(parsed.grossPay * periods);
    if (!(amount > 0)) return null;
    const cadence = biweekly ? "biweekly" : "monthly";
    return {
      amount,
      label: `${usd(amount)} (from ${moneyLabel(parsed.grossPay)} ${cadence} gross pay)`,
    };
  }
  return null;
}

function taxSummary(tax: TSPTaxType, share: number | null): string {
  if (tax === "traditional") return "Traditional";
  if (tax === "roth") return "Roth";
  if (share === null) return "Split";
  const traditional = Math.round(share);
  return `Split (${traditional}% Traditional / ${100 - traditional}% Roth)`;
}

function fegliSummary(enrollment: FEGLIEnrollment, multiple: number | null, inferredFromPremium: boolean): string {
  let text = FEGLI_LABELS[enrollment];
  if (enrollment === "basic-b" && multiple) text += ` (${multiple}× salary)`;
  if (inferredFromPremium) text += " — a FEGLI premium was listed; please confirm the option";
  return text;
}

function lesUploadFromParse(parsed: LESParseResult): LesUploadState {
  const saved =
    parsed.lesFileSaved === true && typeof parsed.lesFilePath === "string" && parsed.lesFilePath.length > 0;
  return {
    saved,
    message: typeof parsed.lesFileMessage === "string" ? parsed.lesFileMessage : "",
    mock: parsed.mock === true,
    path: saved ? parsed.lesFilePath ?? null : null,
    name: typeof parsed.lesFileName === "string" ? parsed.lesFileName : null,
    mime: typeof parsed.lesFileMime === "string" ? parsed.lesFileMime : null,
    size: typeof parsed.lesFileSize === "number" && Number.isFinite(parsed.lesFileSize) ? parsed.lesFileSize : null,
  };
}

/** Apply one parse response onto wizard state and record what was filled in. */
export function applyLesParse(prev: WizardState, parsed: LESParseResult): WizardState {
  const summary: LesAutofillItem[] = [];
  let federal = prev.federal;
  let tsp = prev.tsp;
  let fegli = prev.fegli;
  let goals = prev.goals;
  let fehb = prev.fehb;
  let hsa = prev.hsa;
  const flags = {
    salary: false,
    scd: false,
    retirementSystem: false,
    tsp: false,
    tspTax: false,
    fegli: false,
    fehb: false,
    hsa: false,
  };

  const salary = salaryFromLes(parsed);
  if (salary) {
    federal = { ...federal, salary: salary.amount };
    flags.salary = true;
    summary.push({ label: "Annual salary", value: salary.label });
  }

  if (parsed.scd) {
    federal = { ...federal, scd: parsed.scd };
    flags.scd = true;
    summary.push({ label: "Service Computation Date", value: formatIsoDate(parsed.scd) });
  }

  if (parsed.retirementSystem) {
    federal = { ...federal, system: parsed.retirementSystem };
    goals = {
      ...goals,
      ssPlan:
        parsed.retirementSystem === "CSRS" ? "csrs" : goals.ssPlan === "csrs" ? "yes" : goals.ssPlan,
    };
    flags.retirementSystem = true;
    summary.push({ label: "Retirement system", value: parsed.retirementSystem });
  }

  if (parsed.tspContribution && parsed.tspContribution > 0) {
    if (parsed.tspContributionType === "percent") {
      tsp = { ...tsp, ...withContribution("percent", parsed.tspContribution, federal.salary) };
      summary.push({
        label: "TSP contribution",
        value: `${formatPercent(parsed.tspContribution)}% of salary`,
      });
    } else {
      const annual = annualFromPerPaycheck(parsed.tspContribution);
      tsp = { ...tsp, ...withContribution("dollar", annual, federal.salary) };
      summary.push({
        label: "TSP contribution",
        value: `${usd(annual)} a year (${moneyLabel(parsed.tspContribution)} per paycheck)`,
      });
    }
    flags.tsp = true;
  }

  let taxType = parsed.tspTaxType;
  const share = parsed.tspTraditionalPercent;
  if (!taxType && share !== null) {
    if (share >= 100) taxType = "traditional";
    else if (share <= 0) taxType = "roth";
    else taxType = "split";
  }
  if (taxType) {
    const traditionalShare =
      taxType === "split" ? normalizeTraditionalShare(share ?? tsp.traditionalShare ?? 50) : tsp.traditionalShare;
    tsp = { ...tsp, taxType, traditionalShare };
    flags.tspTax = true;
    summary.push({
      label: "TSP tax treatment",
      value: taxSummary(taxType, taxType === "split" ? (traditionalShare ?? null) : null),
    });
  }

  let enrollment = parsed.fegliEnrollment;
  const multiple = parsed.fegliOptionBMultiple;
  const inferredEnrollment = !enrollment && multiple !== null;
  if (inferredEnrollment) enrollment = "basic-b";
  const premiumOnly =
    !enrollment && parsed.fegliDeduction !== null && parsed.fegliDeduction > 0 && fegli.enrollment === "none";
  if (premiumOnly) enrollment = "basic";

  if (enrollment) {
    const nextMultiple = enrollment === "basic-b" && multiple ? multiple : fegli.optionBMultiple;
    fegli = { ...fegli, enrollment, optionBMultiple: nextMultiple };
    flags.fegli = true;
    summary.push({
      label: "FEGLI",
      value: fegliSummary(
        enrollment,
        enrollment === "basic-b" && multiple ? multiple : null,
        premiumOnly
      ),
    });
  } else if (parsed.fegliDeduction !== null && parsed.fegliDeduction > 0) {
    flags.fegli = true;
    summary.push({
      label: "FEGLI",
      value: `${moneyLabel(parsed.fegliDeduction)} premium this pay period — please confirm the option`,
    });
  }

  if (parsed.fehb !== null) {
    fehb = parsed.fehb;
    flags.fehb = true;
    summary.push({ label: "FEHB", value: parsed.fehb ? "Enrolled" : "Not enrolled" });
  }

  if (parsed.hsa !== null) {
    hsa = parsed.hsa;
    flags.hsa = true;
    summary.push({ label: "HSA", value: parsed.hsa ? "HSA deduction found" : "No HSA deduction" });
  }

  return {
    ...prev,
    federal,
    tsp,
    fegli,
    goals,
    fehb,
    hsa,
    lesAutofill: {
      ...flags,
      fegliDeductionPerPeriod: parsed.fegliDeduction,
      summary,
    },
    lesUpload: lesUploadFromParse(parsed),
  };
}
