import { describe, expect, it } from "vitest";
import {
  applyVerifiedClerkUser,
  buildSubmissionRow,
  isMissingClerkColumnError,
  submissionAuthGate,
  submissionContactError,
  withoutClerkColumns,
  type VerifiedClerkUser,
} from "@/lib/submission";

const basePayload = {
  intake: {
    filler: "individual" as const,
    name: "Jane Client",
    phone: "555-0100",
    email: "jane@example.gov",
    description: "Planning ahead",
  },
  state: {
    advisorName: "Not sure / Assign me one",
    federal: { salary: 85000, system: "FERS", maritalStatus: "single", dependents: 1 },
    tsp: { balance: 1000, contributionMode: "percent", contributionValue: 5, taxType: "traditional" },
  },
  results: { gapMonthly: 200 },
  aiNarratives: null,
};

function user(partial: Partial<VerifiedClerkUser>): VerifiedClerkUser {
  return {
    configured: true,
    userId: "user_123",
    role: "individual",
    isAdvisor: false,
    advisorName: null,
    ...partial,
  };
}

describe("buildSubmissionRow", () => {
  it("maps intake and wizard fields and ignores any client-supplied clerk ids", () => {
    const row = buildSubmissionRow({
      ...basePayload,
      intake: { ...basePayload.intake, clerk_user_id: "spoofed" } as never,
    });
    expect(row.contact_name).toBe("Jane Client");
    expect(row.filler_type).toBe("individual");
    expect(row.salary).toBe(85000);
    expect(row.retirement_system).toBe("FERS");
    expect(row.clerk_user_id).toBeNull();
    expect(row.advisor_clerk_user_id).toBeNull();
    expect(submissionContactError(row)).toBeNull();
  });

  it("rejects a payload with no contact details", () => {
    const row = buildSubmissionRow({ intake: { filler: "individual", name: " " }, state: {} });
    expect(submissionContactError(row)).toBe("Missing intake contact fields");
  });
});

describe("submission auth", () => {
  it("requires a signed-in user only when Clerk is configured", () => {
    expect(submissionAuthGate(user({ userId: null }))).toBe("auth-required");
    expect(submissionAuthGate(user({ configured: false, userId: null }))).toBe("proceed");
    expect(submissionAuthGate(user({}))).toBe("proceed");
  });

  it("links a regular user and does not mark them as the advisor", () => {
    const row = applyVerifiedClerkUser(buildSubmissionRow(basePayload), user({}));
    expect(row.clerk_user_id).toBe("user_123");
    expect(row.advisor_clerk_user_id).toBeNull();
    expect(row.filler_type).toBe("individual");
    expect(row.advisor_name).toBe("Not sure / Assign me one");
  });

  it("verifies advisor name and ids from the server session", () => {
    const row = applyVerifiedClerkUser(
      buildSubmissionRow({
        ...basePayload,
        intake: { ...basePayload.intake, filler: "individual" },
        state: { ...basePayload.state, advisorName: "Someone Else" },
      }),
      user({
        role: "advisor",
        isAdvisor: true,
        advisorName: "Sam Rivera",
        userId: "user_advisor",
      })
    );
    expect(row.filler_type).toBe("advisor");
    expect(row.advisor_name).toBe("Sam Rivera");
    expect(row.clerk_user_id).toBe("user_advisor");
    expect(row.advisor_clerk_user_id).toBe("user_advisor");
    expect(row.contact_name).toBe("Jane Client");
    expect(row.contact_email).toBe("jane@example.gov");
  });

  it("drops clerk columns when the database has not been migrated", () => {
    const row = applyVerifiedClerkUser(buildSubmissionRow(basePayload), user({}));
    const legacy = withoutClerkColumns(row);
    expect(legacy).not.toHaveProperty("clerk_user_id");
    expect(legacy).not.toHaveProperty("advisor_clerk_user_id");
    expect(legacy.contact_email).toBe("jane@example.gov");
    expect(
      isMissingClerkColumnError(
        new Error("Could not find the 'clerk_user_id' column of 'submissions' in the schema cache")
      )
    ).toBe(true);
    expect(isMissingClerkColumnError(new Error("connection refused"))).toBe(false);
  });
});
