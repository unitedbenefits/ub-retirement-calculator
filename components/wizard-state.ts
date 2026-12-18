/**
 * Wizard state: the single source of truth for every step and the results
 * dashboard. Flat Phase-A profile shapes + UI-only flags, persisted to
 * sessionStorage so a refresh doesn't lose progress.
 */

import { normalizeMaritalStatus } from "@/lib/marital";
import {
  normalizeAllocationAmounts,
  resolveProjectionReturn,
  tspBalanceForProjection,
} from "@/lib/tsp-funds";
import { normalizeUnion } from "@/lib/unions";
import type {
  FederalProfile,
  FEGLIProfile,
  GapAnalysisInputs,
  GoalsProfile,
  OutsideAccounts,
  TSPProfile,
} from "@/types/federal";
import { normalizeTraditionalShare } from "@/lib/tsp-contributions";

export interface UIAssumptions {
  /** Assumed TSP / outside investment annual return, decimal (default 0.06). */
  tspReturn: number;
  /**
   * True after the user moves the investment-return slider. Until then, fund
   * dollar amounts supply an illustrative blended return.
   */
  tspReturnManual: boolean;
  /** COLA assumption, decimal (default 0.02). */
  colaRate: number;
  /** Annual salary growth, decimal (default 0.02). */
  salaryGrowth: number;
  /** Safe withdrawal rate, decimal (default 0.04). */
  withdrawalRate: number;
}

export interface LesAutofillItem {
  label: string;
  value: string;
}

export interface LESAutofill {
  salary: boolean;
  scd: boolean;
  retirementSystem: boolean;
  tsp: boolean;
  tspTax: boolean;
  fegli: boolean;
  fehb: boolean;
  hsa: boolean;
  /** FEGLI deduction per pay period from the LES, if found. */
  fegliDeductionPerPeriod: number | null;
  /** Human-readable list of what the latest upload filled in. */
  summary: LesAutofillItem[];
}

/**
 * LES file metadata. Stored on wizard state so it survives a refresh and a
 * Clerk sign-up redirect along with the rest of the session.
 */
export interface LesUploadState {
  saved: boolean;
  message: string;
  mock: boolean;
  path: string | null;
  name: string | null;
  mime: string | null;
  size: number | null;
}

export interface WizardState {
  advisorName: string;
  federal: FederalProfile;
  tsp: TSPProfile;
  fegli: FEGLIProfile;
  goals: GoalsProfile;
  outside: OutsideAccounts;
  /** UI-only flags */
  fehb: boolean;
  hsa: boolean;
  seeFegliComparison: boolean;
  hasPriorMilitary: boolean;
  hasPriorPension: boolean;
  lesAutofill: LESAutofill;
  /** Null until the user uploads a statement. */
  lesUpload: LesUploadState | null;
  assumptions: UIAssumptions;
}

export const STORAGE_KEY = "ub-calc-state";
export const STEP_KEY = "ub-calc-step";

export const DEFAULT_STATE: WizardState = {
  advisorName: "Not sure / Assign me one",
  federal: {
    dob: "",
    scd: "",
    maritalStatus: "single",
    dependents: 0,
    union: "None",
    unionOther: "",
    federalStatus: "yes",
    militaryYears: 0,
    salary: 0,
    system: "FERS",
  },
  tsp: {
    balance: 0,
    contributionMode: "percent",
    contributionValue: 5,
    taxType: "traditional",
    traditionalShare: 50,
    fullMatch: true,
    allocationAmounts: {},
    allocation: [],
  },
  fegli: {
    enrollment: "basic",
    optionBMultiple: 1,
  },
  goals: {
    targetRetirementAge: 62,
    replacementPercent: 0.75,
    inflation: 0.025,
    ssPlan: "yes",
    ssStartAge: 62,
  },
  outside: {
    additionalSavings: 0,
    monthlySavingsOutside: 0,
    spouseMonthlyIncome: 0,
    priorPensionMonthly: 0,
    hasRothIRA: false,
  },
  fehb: true,
  hsa: false,
  seeFegliComparison: true,
  hasPriorMilitary: false,
  hasPriorPension: false,
  lesAutofill: {
    salary: false,
    scd: false,
    retirementSystem: false,
    tsp: false,
    tspTax: false,
    fegli: false,
    fehb: false,
    hsa: false,
    fegliDeductionPerPeriod: null,
    summary: [],
  },
  lesUpload: null,
  assumptions: {
    tspReturn: 0.06,
    tspReturnManual: false,
    colaRate: 0.02,
    salaryGrowth: 0.02,
    withdrawalRate: 0.04,
  },
};

function flag(value: unknown): boolean {
  return value === true;
}

function hydrateSummary(value: unknown): LesAutofillItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is LesAutofillItem =>
        !!item &&
        typeof item === "object" &&
        typeof (item as LesAutofillItem).label === "string" &&
        typeof (item as LesAutofillItem).value === "string"
    )
    .slice(0, 12)
    .map((item) => ({ label: item.label.slice(0, 80), value: item.value.slice(0, 200) }));
}

function hydrateLesUpload(value: unknown): LesUploadState | null {
  if (!value || typeof value !== "object") return null;
  const upload = value as Partial<LesUploadState>;
  const size = upload.size;
  return {
    saved: upload.saved === true,
    message: typeof upload.message === "string" ? upload.message.slice(0, 400) : "",
    mock: upload.mock === true,
    path: typeof upload.path === "string" ? upload.path : null,
    name: typeof upload.name === "string" ? upload.name : null,
    mime: typeof upload.mime === "string" ? upload.mime : null,
    size: typeof size === "number" && Number.isFinite(size) ? size : null,
  };
}

/** Deep-merge a stored (possibly older-shape) state over the defaults. */
export function hydrateWizardState(parsed: unknown): WizardState {
  if (!parsed || typeof parsed !== "object") return DEFAULT_STATE;
  const stored = parsed as Partial<WizardState>;
  const union = normalizeUnion(stored.federal?.union ?? DEFAULT_STATE.federal.union);
  const les = stored.lesAutofill;
  return {
    ...DEFAULT_STATE,
    ...stored,
    federal: {
      ...DEFAULT_STATE.federal,
      ...stored.federal,
      maritalStatus: normalizeMaritalStatus(
        stored.federal?.maritalStatus ?? DEFAULT_STATE.federal.maritalStatus
      ),
      union,
      unionOther:
        union === "Other" && typeof stored.federal?.unionOther === "string"
          ? stored.federal.unionOther
          : "",
    },
    tsp: {
      ...DEFAULT_STATE.tsp,
      ...stored.tsp,
      traditionalShare: normalizeTraditionalShare(
        stored.tsp?.traditionalShare ?? DEFAULT_STATE.tsp.traditionalShare
      ),
      allocation: Array.isArray(stored.tsp?.allocation)
        ? stored.tsp.allocation.filter((item): item is string => typeof item === "string")
        : [],
      allocationAmounts: normalizeAllocationAmounts(
        stored.tsp?.allocationAmounts ??
          (stored.tsp as { fundDollars?: unknown } | undefined)?.fundDollars
      ),
    },
    fegli: { ...DEFAULT_STATE.fegli, ...stored.fegli },
    goals: { ...DEFAULT_STATE.goals, ...stored.goals },
    outside: { ...DEFAULT_STATE.outside, ...stored.outside },
    lesAutofill: {
      ...DEFAULT_STATE.lesAutofill,
      ...les,
      salary: flag(les?.salary),
      scd: flag(les?.scd),
      retirementSystem: flag(les?.retirementSystem),
      tsp: flag(les?.tsp),
      tspTax: flag(les?.tspTax),
      fegli: flag(les?.fegli),
      fehb: flag(les?.fehb),
      hsa: flag(les?.hsa),
      fegliDeductionPerPeriod:
        typeof les?.fegliDeductionPerPeriod === "number" && Number.isFinite(les.fegliDeductionPerPeriod)
          ? les.fegliDeductionPerPeriod
          : null,
      summary: hydrateSummary(les?.summary),
    },
    lesUpload: hydrateLesUpload(stored.lesUpload),
    assumptions: { ...DEFAULT_STATE.assumptions, ...stored.assumptions },
  };
}

/** Deep-merge a stored (possibly older-shape) state over the defaults. */
export function loadState(): WizardState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    return hydrateWizardState(JSON.parse(raw));
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveState(state: WizardState): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage full / unavailable — non-fatal
  }
}

export function loadStep(): number {
  if (typeof window === "undefined") return 1;
  const n = Number(window.sessionStorage.getItem(STEP_KEY));
  return Number.isInteger(n) && n >= 1 && n <= 7 ? n : 1;
}

export function saveStep(step: number): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STEP_KEY, String(step));
  } catch {
    // non-fatal
  }
}

export function clearStoredState(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(STORAGE_KEY);
  window.sessionStorage.removeItem(STEP_KEY);
}

/** Map wizard state onto the Phase-A gap-analysis engine inputs. */
export function toGapInputs(state: WizardState): GapAnalysisInputs {
  return {
    federal: state.federal,
    tsp: {
      ...state.tsp,
      balance: tspBalanceForProjection(state.tsp.balance, state.tsp.allocationAmounts),
    },
    goals: state.goals,
    outside: state.outside,
    assumptions: {
      retirementAge: state.goals.targetRetirementAge,
      replacementPercent: state.goals.replacementPercent,
      colaRate: state.assumptions.colaRate,
      tspReturn: resolveProjectionReturn(
        state.assumptions.tspReturn,
        state.assumptions.tspReturnManual,
        state.tsp.allocationAmounts
      ),
      salaryGrowth: state.assumptions.salaryGrowth,
      ssStartAge: state.goals.ssStartAge,
      withdrawalRate: state.assumptions.withdrawalRate,
    },
  };
}

/** Effective TSP contribution % of salary (dollar mode converted). */
export function effectiveTspPercent(state: WizardState): number {
  if (state.tsp.contributionMode === "percent") return state.tsp.contributionValue;
  return state.federal.salary > 0
    ? (state.tsp.contributionValue / state.federal.salary) * 100
    : 0;
}
