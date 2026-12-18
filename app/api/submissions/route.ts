import { NextResponse } from "next/server";
import { readVerifiedClerkUser } from "@/lib/clerk-server";
import { applyReferralSource } from "@/lib/intake";
import {
  applyVerifiedClerkUser,
  isMissingClerkColumnError,
  submissionAuthGate,
  withoutClerkColumns,
} from "@/lib/submission";
import { supabaseConfigured, supabaseRest } from "@/lib/supabase-server";
import { submissionTspFields } from "@/lib/tsp-contributions";
import { allocationLabels, normalizeAllocationAmounts } from "@/lib/tsp-funds";

export const runtime = "nodejs";

/**
 * POST /api/submissions — persist a completed calculator run.
 *
 * Body: { intake, state, results, aiNarratives } from the client.
 * Maps the wizard state onto the flat `submissions` columns
 * (see supabase/schema.sql). Never blocks the UI: the client fires
 * this in the background when the report is generated.
 */

interface IntakeInfo {
  filler?: string;
  name?: string;
  phone?: string;
  email?: string;
  /** Client Notes. Key remains `description`. */
  description?: string;
  referralSource?: string;
  referralEvent?: string;
}

function str(v: unknown, max = 500): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

export async function POST(req: Request) {
  if (!supabaseConfigured()) {
    return NextResponse.json({ saved: false, reason: "not-configured" }, { status: 200 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const clerkUser = await readVerifiedClerkUser();
  if (submissionAuthGate(clerkUser) === "auth-required") {
    return NextResponse.json({ saved: false, reason: "auth-required" }, { status: 401 });
  }

  const intake = (body.intake ?? {}) as IntakeInfo;
  const state = (body.state ?? {}) as Record<string, any>;
  const federal = state.federal ?? {};
  const tsp = state.tsp ?? {};
  const fegli = state.fegli ?? {};
  const goals = state.goals ?? {};
  const outside = state.outside ?? {};

  const fillerType = clerkUser.isAdvisor || intake.filler === "advisor" ? "advisor" : "individual";
  const contactName = str(intake.name, 200);
  const contactEmail = str(intake.email, 200);
  const contactPhone = str(intake.phone, 50);
  if (!contactName || !contactEmail || !contactPhone) {
    return NextResponse.json({ error: "Missing intake contact fields" }, { status: 400 });
  }

  // Resolve advisor_id from name (best effort)
  let advisorId: string | null = null;
  const advisorName =
    clerkUser.isAdvisor && clerkUser.advisorName?.trim()
      ? clerkUser.advisorName.trim().slice(0, 200)
      : str(state.advisorName, 200);
  try {
    const rows = await supabaseRest<{ id: string }[]>("advisors", {
      query: `select=id&name=eq.${encodeURIComponent(advisorName)}&limit=1`,
    });
    advisorId = rows[0]?.id ?? null;
  } catch {
    // non-fatal
  }

  const referral = applyReferralSource(
    typeof intake.referralSource === "string" ? intake.referralSource : "",
    typeof intake.referralEvent === "string" ? intake.referralEvent : ""
  );
  const maritalStatus = ["single", "married", "divorced"].includes(federal.maritalStatus)
    ? federal.maritalStatus
    : "single";
  const allocationAmounts = normalizeAllocationAmounts(tsp.allocationAmounts);

  const row = {
    filler_type: fillerType,
    contact_name: contactName,
    contact_phone: contactPhone,
    contact_email: contactEmail,
    description: str(intake.description, 500),
    referral_source: referral.referralSource,
    referral_event: str(referral.referralEvent, 200),
    advisor_id: advisorId,
    advisor_name: advisorName,

    dob: str(federal.dob, 10) || null,
    scd: str(federal.scd, 10) || null,
    marital_status: maritalStatus,
    dependents: String(federal.dependents ?? "0"),
    union_affiliation: str(federal.union, 40),
    union_other: federal.union === "Other" ? str(federal.unionOther, 120) : "",
    federal_status: str(federal.federalStatus, 40),
    military_years: num(federal.militaryYears),
    salary: num(federal.salary),

    retirement_system: ["FERS", "CSRS", "FERS-RAE"].includes(federal.system)
      ? federal.system
      : "FERS",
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
    les_uploaded: Boolean(state.lesAutofill?.salary || state.lesAutofill?.tsp || state.lesAutofill?.fegli),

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

    results: body.results ?? null,
    ai_narratives: body.aiNarratives ?? null,
  };

  const stamped = applyVerifiedClerkUser(
    { ...row, filler_type: fillerType, advisor_name: advisorName },
    clerkUser
  );

  try {
    const inserted = await supabaseRest<{ id: string }[]>("submissions", {
      method: "POST",
      body: stamped,
      returnRepresentation: true,
    });
    return NextResponse.json({ saved: true, id: inserted[0]?.id ?? null });
  } catch (e) {
    if (isMissingClerkColumnError(e)) {
      try {
        const inserted = await supabaseRest<{ id: string }[]>("submissions", {
          method: "POST",
          body: withoutClerkColumns(stamped),
          returnRepresentation: true,
        });
        return NextResponse.json({ saved: true, id: inserted[0]?.id ?? null, clerkLinked: false });
      } catch (retryError) {
        console.error("submission save failed:", retryError);
        return NextResponse.json({ saved: false, reason: "db-error" }, { status: 502 });
      }
    }
    console.error("submission save failed:", e);
    return NextResponse.json({ saved: false, reason: "db-error" }, { status: 502 });
  }
}
