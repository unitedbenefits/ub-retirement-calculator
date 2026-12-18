/**
 * Map a calculator run onto a `public.submissions` row, and retry without
 * optional columns when the database has not been migrated yet.
 */

import { submissionLesFileFields } from "@/lib/les-files";
import { applyReferralSource } from "@/lib/intake";
import { submissionTspFields } from "@/lib/tsp-contributions";
import { allocationLabels, normalizeAllocationAmounts } from "@/lib/tsp-funds";

export interface SubmissionIntake {
  filler?: string;
  name?: string;
  phone?: string;
  email?: string;
  description?: string;
  referralSource?: string;
  referralEvent?: string;
}

/**
 * Columns added after the original table. If PostgREST says one of a group
 * is missing, the whole group is dropped and the insert is retried once —
 * the same fallback used for optional Clerk identity columns.
 */
export const OPTIONAL_SUBMISSION_COLUMN_GROUPS = [
  ["les_file_path", "les_file_name", "les_file_mime", "les_file_size"],
  ["clerk_user_id", "advisor_clerk_user_id"],
] as const;

function str(v: unknown, max = 500): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

export function buildSubmissionRow(input: {
  intake: SubmissionIntake;
  state: Record<string, any>;
  results: unknown;
  aiNarratives: unknown;
  advisorId: string | null;
}): { ok: false; error: string } | { ok: true; row: Record<string, unknown> } {
  const { intake, state, advisorId } = input;
  const federal = state.federal ?? {};
  const tsp = state.tsp ?? {};
  const fegli = state.fegli ?? {};
  const goals = state.goals ?? {};
  const outside = state.outside ?? {};

  const contactName = str(intake.name, 200);
  const contactEmail = str(intake.email, 200);
  const contactPhone = str(intake.phone, 50);
  if (!contactName || !contactEmail || !contactPhone) {
    return { ok: false, error: "Missing intake contact fields" };
  }

  const fillerType = intake.filler === "advisor" ? "advisor" : "individual";
  const referral = applyReferralSource(
    typeof intake.referralSource === "string" ? intake.referralSource : "",
    typeof intake.referralEvent === "string" ? intake.referralEvent : ""
  );
  const maritalStatus = ["single", "married", "divorced"].includes(federal.maritalStatus)
    ? federal.maritalStatus
    : "single";
  const allocationAmounts = normalizeAllocationAmounts(tsp.allocationAmounts);

  const row: Record<string, unknown> = {
    filler_type: fillerType,
    contact_name: contactName,
    contact_phone: contactPhone,
    contact_email: contactEmail,
    description: str(intake.description, 500),
    referral_source: referral.referralSource,
    referral_event: str(referral.referralEvent, 200),
    advisor_id: advisorId,
    advisor_name: str(state.advisorName, 200),

    dob: str(federal.dob, 10) || null,
    scd: str(federal.scd, 10) || null,
    marital_status: maritalStatus,
    dependents: String(federal.dependents ?? "0"),
    union_affiliation: str(federal.union, 40),
    union_other: federal.union === "Other" ? str(federal.unionOther, 120) : "",
    federal_status: str(federal.federalStatus, 40),
    military_years: num(federal.militaryYears),
    salary: num(federal.salary),

    retirement_system: ["FERS", "CSRS", "FERS-RAE"].includes(federal.system) ? federal.system : "FERS",
    tsp_balance: num(tsp.balance),
    ...submissionTspFields({
      salary: num(federal.salary),
      contributionMode: tsp.contributionMode,
      contributionValue: num(tsp.contributionValue),
      taxType: tsp.taxType,
      traditionalShare: tsp.traditionalShare,
      fullMatch: tsp.fullMatch,
    }),
    tsp_allocation: allocationLabels(allocationAmounts, tsp.allocation),
    tsp_allocation_amounts: allocationAmounts,
    fegli_enrollment: str(fegli.enrollment, 20),
    fegli_option_b_multiple: num(fegli.optionBMultiple) || null,
    fehb: Boolean(state.fehb),
    hsa: Boolean(state.hsa),
    ...submissionLesFileFields(state),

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

    results: input.results ?? null,
    ai_narratives: input.aiNarratives ?? null,
  };

  return { ok: true, row };
}

function errorText(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).toLowerCase();
}

function isMissingColumnError(message: string): boolean {
  return (
    message.includes("pgrst204") ||
    message.includes("42703") ||
    message.includes("schema cache") ||
    message.includes("could not find") ||
    message.includes("does not exist")
  );
}

/**
 * Drop an optional column group when the database reports that group is missing.
 * Returns null for any other failure so a real error is not hidden.
 */
export function omitUnmigratedColumns(
  row: Record<string, unknown>,
  error: unknown,
  groups: readonly (readonly string[])[] = OPTIONAL_SUBMISSION_COLUMN_GROUPS
): Record<string, unknown> | null {
  const message = errorText(error);
  if (!isMissingColumnError(message)) return null;
  const next = { ...row };
  let omitted = false;
  for (const group of groups) {
    if (!group.some((column) => message.includes(column))) continue;
    for (const column of group) {
      if (column in next) {
        delete next[column];
        omitted = true;
      }
    }
  }
  return omitted ? next : null;
}

/**
 * Insert, then retry without whichever optional column group the database
 * says is missing. One retry per group, so a database that has neither the
 * LES file columns nor the Clerk id columns can still save the submission.
 */
export async function insertSubmissionWithFallback<T>(
  row: Record<string, unknown>,
  insert: (row: Record<string, unknown>) => Promise<T>
): Promise<T> {
  let current = row;
  let lastError: unknown;
  for (let attempt = 0; attempt < OPTIONAL_SUBMISSION_COLUMN_GROUPS.length + 1; attempt++) {
    try {
      return await insert(current);
    } catch (error) {
      lastError = error;
      const retry = omitUnmigratedColumns(current, error);
      if (!retry) throw error;
      current = retry;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("submission insert failed");
}
