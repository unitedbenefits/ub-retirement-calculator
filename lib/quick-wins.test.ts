import { describe, expect, it } from "vitest";
import { applyReferralSource, normalizeIntake, referralSummary, REFERRAL_SOURCES } from "@/lib/intake";
import { includesCurrentSpouseBenefits, maritalStatusLabel, normalizeMaritalStatus } from "@/lib/marital";
import { profileFacts } from "@/lib/profile-facts";
import {
  allocationLabels,
  allocationRows,
  formatShare,
  illustrativeBlendReturn,
  resolveProjectionReturn,
  roundedShares,
  sumAllocation,
  tspBalanceForProjection,
  TSP_FUNDS,
  withFundDollars,
} from "@/lib/tsp-funds";
import { FEDERAL_UNIONS, normalizeUnion, unionDisplayLabel, UNION_OPTIONS } from "@/lib/unions";
import type { FederalProfile, TSPProfile } from "@/types/federal";

describe("marital status", () => {
  it("labels Divorced and does not treat it as married", () => {
    expect(maritalStatusLabel("divorced")).toBe("Divorced");
    expect(normalizeMaritalStatus("divorced")).toBe("divorced");
    expect(normalizeMaritalStatus("nope")).toBe("single");
    expect(includesCurrentSpouseBenefits("divorced")).toBe(false);
    expect(includesCurrentSpouseBenefits("married")).toBe(true);
  });
});

describe("how did you hear about us", () => {
  it("offers the five sources and clears the event unless Event is selected", () => {
    expect(REFERRAL_SOURCES).toEqual([
      "Email",
      "In-person referral",
      "Social media",
      "Co-worker",
      "Event",
    ]);
    expect(applyReferralSource("Event", " Benefits fair ")).toEqual({
      referralSource: "Event",
      referralEvent: " Benefits fair ",
    });
    expect(applyReferralSource("Email", "Benefits fair")).toEqual({
      referralSource: "Email",
      referralEvent: "",
    });
    expect(applyReferralSource("not-a-source", "Benefits fair").referralSource).toBe("");
    expect(referralSummary("Event", "Open season fair")).toBe("Event — Open season fair");
    expect(referralSummary("Co-worker", "ignored")).toBe("Co-worker");
  });

  it("keeps Client Notes on the description key and drops a stale event name", () => {
    const intake = normalizeIntake({
      filler: "advisor",
      name: "Ada",
      phone: "555",
      email: "ada@example.gov",
      description: "Wants to retire at 62",
      referralSource: "Social media",
      referralEvent: "old event",
    });
    expect(intake?.description).toBe("Wants to retire at 62");
    expect(intake?.referralEvent).toBe("");
  });
});

describe("union affiliation", () => {
  it("lists None, the 15 largest federal or postal unions, and Other", () => {
    expect(FEDERAL_UNIONS).toHaveLength(15);
    expect(UNION_OPTIONS.map((option) => option.value)).toEqual([
      "None",
      ...FEDERAL_UNIONS.map((option) => option.value),
      "Other",
    ]);
    expect(new Set(FEDERAL_UNIONS.map((option) => option.value)).size).toBe(15);
    for (const option of FEDERAL_UNIONS) {
      expect(option.label.startsWith(`${option.acronym} — `)).toBe(true);
      expect(option.name.length).toBeGreaterThan(option.acronym.length);
    }
    expect(FEDERAL_UNIONS.map((option) => option.value)).toEqual([
      "NALC",
      "AFGE",
      "APWU",
      "NRLCA",
      "NPMHU",
      "NTEU",
      "IFPTE",
      "NAGE",
      "NATCA",
      "AFSA",
      "NFFE",
      "PASS",
      "POPA",
      "NWSEO",
      "NAAE",
    ]);
  });

  it("keeps a legacy AFSCME value and shows the declared name for Other", () => {
    expect(normalizeUnion("AFSCME")).toBe("AFSCME");
    expect(normalizeUnion("nope")).toBe("None");
    expect(unionDisplayLabel("Other", "  Patent examiners local ")).toBe(
      "Other — Patent examiners local"
    );
    expect(unionDisplayLabel("AFGE", "ignored")).toContain("American Federation of Government Employees");
  });
});

describe("TSP funds and dollar allocations", () => {
  it("includes G, F, C, S, I and the active L Funds", () => {
    expect(TSP_FUNDS.map((fund) => fund.id)).toEqual([
      "G",
      "F",
      "C",
      "S",
      "I",
      "L-Income",
      "L-2030",
      "L-2035",
      "L-2040",
      "L-2045",
      "L-2050",
      "L-2055",
      "L-2060",
      "L-2065",
      "L-2070",
      "L-2075",
    ]);
  });

  it("turns dollars into shares that add to 100%", () => {
    const amounts = { C: 50_000, "L-2050": 30_000, G: 20_000 };
    const rows = allocationRows(amounts).filter((row) => row.amount > 0);
    expect(sumAllocation(amounts)).toBe(100_000);
    expect(rows.reduce((sum, row) => sum + row.share, 0)).toBeCloseTo(1, 6);
    const shown = rows.reduce((sum, row) => sum + Number(formatShare(row.share).replace("%", "")), 0);
    expect(shown).toBeCloseTo(100, 6);
    expect(formatShare(rows.find((row) => row.id === "C")!.share)).toBe("50%");
  });

  it("splits an even three ways without losing a tenth of a percent", () => {
    const shares = roundedShares([1, 1, 1]);
    expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(1, 6);
    const shown = shares.reduce((sum, share) => sum + Number(formatShare(share).replace("%", "")), 0);
    expect(shown).toBeCloseTo(100, 6);
  });

  it("stores fund ids from dollars and drops a legacy L checkbox once dollars are entered", () => {
    const next = withFundDollars({}, "L-2035", 12500.456);
    expect(next.allocationAmounts["L-2035"]).toBe(12500.46);
    expect(next.allocation).toEqual(["L-2035"]);
    expect(allocationLabels({}, ["C", "L"])).toEqual(["C", "L"]);
    expect(allocationLabels(next.allocationAmounts, ["C", "L"])).toEqual(["L-2035"]);
    const cleared = withFundDollars(next.allocationAmounts, "L-2035", 0);
    expect(cleared.allocation).toEqual([]);
  });

  it("blends illustrative returns and lets a manual slider win", () => {
    expect(illustrativeBlendReturn({})).toBeNull();
    expect(resolveProjectionReturn(0.06, false, {})).toBe(0.06);
    // 50/50 G (4%) and C (8%) is exactly 6%.
    expect(illustrativeBlendReturn({ G: 10_000, C: 10_000 })).toBeCloseTo(0.06, 6);
    expect(resolveProjectionReturn(0.06, false, { C: 1 })).toBe(0.08);
    expect(resolveProjectionReturn(0.05, true, { C: 1 })).toBe(0.05);
    // L 2075 is 8.2%, snapped to the nearest whole percent.
    expect(resolveProjectionReturn(0.06, false, { "L-2075": 4_000 })).toBe(0.08);
  });

  it("projects the TSP balance when it is set, otherwise the fund dollars", () => {
    expect(tspBalanceForProjection(80_000, { C: 10_000, "L-Income": 5_000 })).toBe(80_000);
    expect(tspBalanceForProjection(0, { C: 10_000, "L-Income": 5_000 })).toBe(15_000);
    expect(tspBalanceForProjection(0, {})).toBe(0);
  });
});

describe("profile summary", () => {
  const federal = {
    dob: "1980-01-01",
    scd: "2005-01-01",
    maritalStatus: "divorced",
    dependents: 1,
    union: "Other",
    unionOther: "Local 12",
    federalStatus: "yes",
    militaryYears: 0,
    salary: 100_000,
    system: "FERS",
  } satisfies FederalProfile;

  const tsp = {
    balance: 40_000,
    contributionMode: "percent",
    contributionValue: 5,
    taxType: "traditional",
    fullMatch: true,
    allocationAmounts: { G: 10_000, "L-2040": 30_000 },
    allocation: ["G", "L-2040"],
  } satisfies TSPProfile;

  it("labels Client Notes, Divorced, the declared union, the event, and fund dollars", () => {
    const facts = profileFacts(federal, tsp, {
      filler: "individual",
      name: "Sam",
      phone: "555",
      email: "sam@example.gov",
      description: "Call after open season",
      referralSource: "Event",
      referralEvent: "Benefits fair",
    });
    const byLabel = Object.fromEntries(facts.map((fact) => [fact.label, fact.value]));
    expect(byLabel["Marital status"]).toBe("Divorced");
    expect(byLabel["Union affiliation"]).toBe("Other — Local 12");
    expect(byLabel["Client Notes"]).toBe("Call after open season");
    expect(byLabel["How did you hear about us"]).toBe("Event — Benefits fair");
    expect(byLabel["TSP G Fund"]).toBe("$10,000 (25%)");
    expect(byLabel["TSP L 2040"]).toBe("$30,000 (75%)");
    expect(byLabel["TSP allocation total"]).toBe("$40,000 (100%)");
  });
});
