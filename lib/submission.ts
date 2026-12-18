import type { AppRole } from "@/lib/roles";

/**
 * Map a calculator payload onto a `submissions` row.
 * Clerk ids are never taken from the client. `applyVerifiedClerkUser`
 * fills them from the server-side session.
 */

export interface SubmissionIntake {
  filler?: string;
  name?: string;
  phone?: string;
  email?: string;
  description?: string;
}

export interface SubmissionPayload {
  intake?: SubmissionIntake | null;
  state?: Record<string, any> | null;
  results?: unknown;
  aiNarratives?: unknown;
}

export interface VerifiedClerkUser {
  configured: boolean;
  userId: string | null;
  role: AppRole;
  isAdvisor: boolean;
  advisorName: string | null;
}

export interface SubmissionRow {
  filler_type: "individual" | "advisor";
  contact_name: string;
  contact_phone: string;
  contact_email: string;
  description: string;
  advisor_id: string | null;
  advisor_name: string;
  clerk_user_id: string | null;
  advisor_clerk_user_id: string | null;
  dob: string | null;
  scd: string | null;
  marital_status: "married" | "single";
  dependents: string;
  union_affiliation: string;
  federal_status: string;
  military_years: number;
  salary: number;
  retirement_system: string;
  tsp_balance: number;
  tsp_contribution_mode: "dollar" | "percent";
  tsp_contribution_value: number;
  tsp_tax_type: string;
  tsp_full_match: boolean;
  tsp_allocation: string[];
  fegli_enrollment: string;
  fegli_option_b_multiple: number | null;
  fehb: boolean;
  hsa: boolean;
  les_uploaded: boolean;
  target_retirement_age: number | null;
  replacement_percent: number | null;
  inflation: number | null;
  ss_plan: string;
  ss_start_age: string;
  additional_savings: number;
  monthly_savings_outside: number;
  spouse_monthly_income: number;
  prior_pension_monthly: number;
  has_roth_ira: boolean;
  results: unknown;
  ai_narratives: unknown;
}

function str(v: unknown, max = 500): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

export function buildSubmissionRow(payload: SubmissionPayload): SubmissionRow {
  const intake = payload.intake ?? {};
  const state = payload.state ?? {};
  const federal = state.federal ?? {};
  const tsp = state.tsp ?? {};
  const fegli = state.fegli ?? {};
  const goals = state.goals ?? {};
  const outside = state.outside ?? {};

  return {
    filler_type: intake.filler === "advisor" ? "advisor" : "individual",
    contact_name: str(intake.name, 200),
    contact_phone: str(intake.phone, 50),
    contact_email: str(intake.email, 200),
    description: str(intake.description, 500),
    advisor_id: null,
    advisor_name: str(state.advisorName, 200),
    clerk_user_id: null,
    advisor_clerk_user_id: null,

    dob: str(federal.dob, 10) || null,
    scd: str(federal.scd, 10) || null,
    marital_status: federal.maritalStatus === "married" ? "married" : "single",
    dependents: String(federal.dependents ?? "0"),
    union_affiliation: str(federal.union, 40),
    federal_status: str(federal.federalStatus, 40),
    military_years: num(federal.militaryYears),
    salary: num(federal.salary),

    retirement_system: ["FERS", "CSRS", "FERS-RAE"].includes(federal.system)
      ? federal.system
      : "FERS",
    tsp_balance: num(tsp.balance),
    tsp_contribution_mode: tsp.contributionMode === "dollar" ? "dollar" : "percent",
    tsp_contribution_value: num(tsp.contributionValue),
    tsp_tax_type: ["roth", "traditional", "split"].includes(tsp.taxType) ? tsp.taxType : "traditional",
    tsp_full_match: Boolean(tsp.fullMatch),
    tsp_allocation: Array.isArray(tsp.allocation)
      ? tsp.allocation.map((a: unknown) => str(a, 20))
      : [],
    fegli_enrollment: str(fegli.enrollment, 20),
    fegli_option_b_multiple: num(fegli.optionBMultiple) || null,
    fehb: Boolean(state.fehb),
    hsa: Boolean(state.hsa),
    les_uploaded: Boolean(
      state.lesAutofill?.salary || state.lesAutofill?.tsp || state.lesAutofill?.fegli
    ),

    target_retirement_age: num(goals.targetRetirementAge) || null,
    replacement_percent: num(goals.replacementPercent) || null,
    inflation: num(goals.inflation) || null,
    ss_plan: str(goals.ssPlan, 10),
    ss_start_age: String(goals.ssStartAge ?? ""),

    additional_savings: num(outside.additionalSavings),
    monthly_savings_outside: num(outside.monthlySavingsOutside),
    spouse_monthly_income: num(outside.spouseMonthlyIncome),
    prior_pension_monthly: num(outside.priorPensionMonthly),
    has_roth_ira: Boolean(outside.hasRothIRA),

    results: payload.results ?? null,
    ai_narratives: payload.aiNarratives ?? null,
  };
}

export function submissionContactError(row: Pick<SubmissionRow, "contact_name" | "contact_email" | "contact_phone">): string | null {
  if (!row.contact_name || !row.contact_email || !row.contact_phone) {
    return "Missing intake contact fields";
  }
  return null;
}

/**
 * Clerk is on and nobody is signed in: refuse the write.
 * Clerk is off: keep the anonymous lead-capture save.
 */
export function submissionAuthGate(user: VerifiedClerkUser): "proceed" | "auth-required" {
  if (user.configured && !user.userId) return "auth-required";
  return "proceed";
}

/**
 * Stamp the row with the server-verified Clerk user.
 * Advisors cannot spoof their name or id from the browser payload.
 * A signed-in individual is linked via clerk_user_id only.
 */
export function applyVerifiedClerkUser<T extends { filler_type: string; advisor_name: string }>(
  row: T,
  user: VerifiedClerkUser
): T & { clerk_user_id: string | null; advisor_clerk_user_id: string | null } {
  if (!user.configured || !user.userId) {
    return { ...row, clerk_user_id: null, advisor_clerk_user_id: null };
  }
  if (user.isAdvisor) {
    return {
      ...row,
      filler_type: "advisor",
      advisor_name: user.advisorName?.trim() || row.advisor_name,
      clerk_user_id: user.userId,
      advisor_clerk_user_id: user.userId,
    };
  }
  return {
    ...row,
    clerk_user_id: user.userId,
    advisor_clerk_user_id: null,
  };
}

export function withoutClerkColumns<T extends { clerk_user_id?: string | null; advisor_clerk_user_id?: string | null }>(
  row: T
): Omit<T, "clerk_user_id" | "advisor_clerk_user_id"> {
  const { clerk_user_id: _clerk, advisor_clerk_user_id: _advisor, ...legacy } = row;
  return legacy;
}

/** PostgREST error when the migration has not been applied yet. */
export function isMissingClerkColumnError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /clerk_user_id|advisor_clerk_user_id/.test(message) && /column|schema cache/i.test(message);
}
