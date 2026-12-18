import { describe, expect, it } from "vitest";
import { DEFAULT_STATE, hydrateWizardState, type WizardState } from "@/components/wizard-state";
import { applyLesParse } from "@/lib/les-autofill";
import { normalizeLesParseResult } from "@/lib/les-parse";
import type { LESParseResult } from "@/types/federal";

function parsed(over: Partial<LESParseResult> = {}): LESParseResult {
  return {
    grossPay: null,
    ytdEarnings: null,
    tspContribution: null,
    tspContributionType: null,
    fegliDeduction: null,
    payPeriod: null,
    annualSalary: null,
    scd: null,
    retirementSystem: null,
    tspTaxType: null,
    tspTraditionalPercent: null,
    fegliEnrollment: null,
    fegliOptionBMultiple: null,
    fehb: null,
    hsa: null,
    confidence: "high",
    mock: false,
    ...over,
  };
}

describe("normalizeLesParseResult", () => {
  it("keeps the expanded fields and drops values the statement did not support", () => {
    expect(
      normalizeLesParseResult(
        {
          annualSalary: "91000.4",
          scd: "03/15/2001",
          retirementSystem: "fers-rae",
          tspTaxType: "both",
          tspTraditionalPercent: "60",
          fegliEnrollment: "option-b",
          fegliOptionBMultiple: "3x",
          fehb: "yes",
          hsa: false,
          grossPay: 3500,
          confidence: "medium",
        },
        "2026-12-18"
      )
    ).toMatchObject({
      annualSalary: 91000.4,
      scd: "2001-03-15",
      retirementSystem: "FERS-RAE",
      tspTaxType: "split",
      tspTraditionalPercent: 60,
      fegliEnrollment: "basic-b",
      fegliOptionBMultiple: 3,
      fehb: true,
      hsa: false,
      grossPay: 3500,
      confidence: "medium",
    });
  });

  it("does not treat FERS-FRAE, a bad date, or an out-of-range multiple as data", () => {
    const result = normalizeLesParseResult(
      {
        retirementSystem: "FERS-FRAE",
        scd: "2001-02-31",
        fegliOptionBMultiple: 8,
        tspTraditionalPercent: 140,
        annualSalary: 0,
      },
      "2026-12-18"
    );
    expect(result).toMatchObject({
      retirementSystem: null,
      scd: null,
      fegliOptionBMultiple: null,
      tspTraditionalPercent: null,
      annualSalary: null,
      confidence: "low",
    });
  });

  it("rejects a non-object", () => {
    expect(normalizeLesParseResult("nope")).toBeNull();
    expect(normalizeLesParseResult(["salary"])).toBeNull();
  });
});

describe("LES auto-fill mapping", () => {
  it("fills salary, SCD, retirement system, TSP, FEGLI, FEHB, and HSA", () => {
    const next = applyLesParse(
      DEFAULT_STATE,
      parsed({
        annualSalary: 85000,
        grossPay: 2000,
        scd: "2001-03-15",
        retirementSystem: "FERS",
        tspContribution: 5,
        tspContributionType: "percent",
        tspTaxType: "split",
        tspTraditionalPercent: 60,
        fegliEnrollment: "basic-b",
        fegliOptionBMultiple: 3,
        fegliDeduction: 24.5,
        fehb: true,
        hsa: false,
        lesFileSaved: true,
        lesFilePath: "2026/12/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee-les.pdf",
        lesFileName: "les.pdf",
        lesFileMime: "application/pdf",
        lesFileSize: 1200,
        lesFileMessage: "Your LES file was saved in private storage and will be included with your results.",
      })
    );

    expect(next.federal.salary).toBe(85000);
    expect(next.federal.scd).toBe("2001-03-15");
    expect(next.federal.system).toBe("FERS");
    expect(next.tsp).toMatchObject({
      contributionMode: "percent",
      contributionValue: 5,
      taxType: "split",
      traditionalShare: 60,
      fullMatch: true,
    });
    expect(next.fegli).toEqual({ enrollment: "basic-b", optionBMultiple: 3 });
    expect(next.fehb).toBe(true);
    expect(next.hsa).toBe(false);
    expect(next.lesAutofill.summary.map((item) => item.label)).toEqual([
      "Annual salary",
      "Service Computation Date",
      "Retirement system",
      "TSP contribution",
      "TSP tax treatment",
      "FEGLI",
      "FEHB",
      "HSA",
    ]);
    expect(next.lesAutofill.summary.map((item) => item.value)).toEqual([
      "$85,000",
      "March 15, 2001",
      "FERS",
      "5% of salary",
      "Split (60% Traditional / 40% Roth)",
      "Basic + Option B (3× salary)",
      "Enrolled",
      "No HSA deduction",
    ]);
    expect(next.lesUpload).toMatchObject({
      saved: true,
      path: "2026/12/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee-les.pdf",
      name: "les.pdf",
      mime: "application/pdf",
      size: 1200,
    });
  });

  it("annualizes biweekly gross pay when the annual rate is missing, and monthly when the statement says so", () => {
    const biweekly = applyLesParse(DEFAULT_STATE, parsed({ grossPay: 2000, payPeriod: null }));
    expect(biweekly.federal.salary).toBe(52000);
    expect(biweekly.lesAutofill.summary[0].value).toBe("$52,000 (from $2,000 biweekly gross pay)");

    const monthly = applyLesParse(DEFAULT_STATE, parsed({ grossPay: 4000, payPeriod: "monthly" }));
    expect(monthly.federal.salary).toBe(48000);
  });

  it("stores a per-paycheck TSP amount as a yearly dollar contribution", () => {
    const next = applyLesParse(
      { ...DEFAULT_STATE, federal: { ...DEFAULT_STATE.federal, salary: 100000 } },
      parsed({ tspContribution: 200, tspContributionType: "dollar" })
    );
    expect(next.tsp.contributionMode).toBe("dollar");
    expect(next.tsp.contributionValue).toBe(5200);
    expect(next.lesAutofill.summary[0].value).toBe("$5,200 a year ($200 per paycheck)");
  });

  it("infers a split from the Traditional percent and Option B from the multiple", () => {
    const next = applyLesParse(
      DEFAULT_STATE,
      parsed({ tspTraditionalPercent: 40, fegliOptionBMultiple: 2 })
    );
    expect(next.tsp.taxType).toBe("split");
    expect(next.tsp.traditionalShare).toBe(40);
    expect(next.fegli.enrollment).toBe("basic-b");
    expect(next.fegli.optionBMultiple).toBe(2);
  });

  it("sets CSRS Social Security handling and does not clobber an explicit no", () => {
    const csrs = applyLesParse(DEFAULT_STATE, parsed({ retirementSystem: "CSRS" }));
    expect(csrs.goals.ssPlan).toBe("csrs");

    const kept = applyLesParse(
      { ...DEFAULT_STATE, goals: { ...DEFAULT_STATE.goals, ssPlan: "no" } },
      parsed({ retirementSystem: "FERS" })
    );
    expect(kept.goals.ssPlan).toBe("no");

    const restored = applyLesParse(csrs, parsed({ retirementSystem: "FERS" }));
    expect(restored.goals.ssPlan).toBe("yes");
  });

  it("leaves current answers alone when the new fields are null", () => {
    const current: WizardState = {
      ...DEFAULT_STATE,
      federal: { ...DEFAULT_STATE.federal, salary: 90000, scd: "2004-06-01", system: "FERS" },
      tsp: { ...DEFAULT_STATE.tsp, contributionMode: "percent", contributionValue: 7, taxType: "roth" },
      fegli: { enrollment: "basic-a", optionBMultiple: 1 },
      fehb: true,
      hsa: true,
    };
    const next = applyLesParse(current, parsed());
    expect(next.federal.salary).toBe(90000);
    expect(next.federal.scd).toBe("2004-06-01");
    expect(next.federal.system).toBe("FERS");
    expect(next.tsp.taxType).toBe("roth");
    expect(next.tsp.contributionValue).toBe(7);
    expect(next.fegli.enrollment).toBe("basic-a");
    expect(next.fehb).toBe(true);
    expect(next.hsa).toBe(true);
    expect(next.lesAutofill.salary).toBe(false);
    expect(next.lesAutofill.summary).toEqual([]);
  });

  it("marks Basic from a premium only when the person had no FEGLI selected", () => {
    const fromNone = applyLesParse(
      { ...DEFAULT_STATE, fegli: { enrollment: "none", optionBMultiple: 1 } },
      parsed({ fegliDeduction: 12 })
    );
    expect(fromNone.fegli.enrollment).toBe("basic");
    expect(fromNone.lesAutofill.fegliDeductionPerPeriod).toBe(12);

    const kept = applyLesParse(
      { ...DEFAULT_STATE, fegli: { enrollment: "basic-c", optionBMultiple: 1 } },
      parsed({ fegliDeduction: 12 })
    );
    expect(kept.fegli.enrollment).toBe("basic-c");
  });
});

describe("wizard state restored after a redirect", () => {
  it("keeps the LES file and the auto-filled summary with the rest of the session", () => {
    const saved = applyLesParse(
      DEFAULT_STATE,
      parsed({
        annualSalary: 85000,
        scd: "2001-03-15",
        lesFileSaved: true,
        lesFilePath: "2026/12/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee-les.pdf",
        lesFileName: "les.pdf",
        lesFileMime: "application/pdf",
        lesFileSize: 2048,
        lesFileMessage: "saved",
      })
    );
    const restored = hydrateWizardState(JSON.parse(JSON.stringify(saved)));
    expect(restored.federal.salary).toBe(85000);
    expect(restored.federal.scd).toBe("2001-03-15");
    expect(restored.lesAutofill.salary).toBe(true);
    expect(restored.lesAutofill.scd).toBe(true);
    expect(restored.lesAutofill.summary[0]).toEqual({ label: "Annual salary", value: "$85,000" });
    expect(restored.lesUpload).toMatchObject({
      saved: true,
      path: "2026/12/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee-les.pdf",
      size: 2048,
    });
  });

  it("still loads a session saved before LES file metadata existed", () => {
    const restored = hydrateWizardState({
      federal: { ...DEFAULT_STATE.federal, salary: 70000 },
      lesAutofill: { salary: true, tsp: false, fegli: false, fegliDeductionPerPeriod: null },
    });
    expect(restored.federal.salary).toBe(70000);
    expect(restored.lesAutofill.salary).toBe(true);
    expect(restored.lesAutofill.scd).toBe(false);
    expect(restored.lesAutofill.summary).toEqual([]);
    expect(restored.lesUpload).toBeNull();
  });
});
