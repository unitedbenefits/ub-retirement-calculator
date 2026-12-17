import { describe, expect, it } from "vitest";
import { agencyMatch, missedMatch } from "@/lib/tsp-projections";
import {
  IRS_CATCH_UP_STANDARD_2026,
  IRS_CATCH_UP_SUPER_2026,
  IRS_ELECTIVE_DEFERRAL_2026,
  PAY_PERIODS_PER_YEAR,
  allocationFromFundDollars,
  annualFromPerPaycheck,
  annualKeepingUnchangedPaycheck,
  employeePercent,
  irsLimitStatus,
  isFullAgencyMatch,
  lowerBelowFullMatch,
  perPaycheckFromAnnual,
  raiseToFullMatch,
  roundCents,
  shareFromRothDollars,
  shareFromTraditionalDollars,
  splitAmounts,
  submissionTspFields,
  switchContributionMode,
  tspMoneyBreakdown,
  withContribution,
} from "@/lib/tsp-contributions";

describe("2026 IRS elective deferral limits", () => {
  it("uses the $24,500 base limit under age 50", () => {
    const status = irsLimitStatus("1977-01-01", 10_000, 2026);
    expect(status.age).toBe(49);
    expect(status.tier).toBe("none");
    expect(status.limit).toBe(IRS_ELECTIVE_DEFERRAL_2026);
    expect(status.catchUp).toBe(0);
    expect(status.remaining).toBe(14_500);
    expect(status.unusedCatchUp).toBe(0);
  });

  it("adds the $8,000 catch-up for ages 50–59", () => {
    const at50 = irsLimitStatus("1976-12-31", 20_000, 2026);
    const at59 = irsLimitStatus("1967-06-15", 20_000, 2026);
    expect(at50.age).toBe(50);
    expect(at59.age).toBe(59);
    for (const status of [at50, at59]) {
      expect(status.tier).toBe("standard");
      expect(status.catchUp).toBe(IRS_CATCH_UP_STANDARD_2026);
      expect(status.limit).toBe(32_500);
      expect(status.remaining).toBe(12_500);
      expect(status.unusedCatchUp).toBe(8_000);
    }
  });

  it("adds the $11,250 super catch-up for ages 60–63", () => {
    const at60 = irsLimitStatus("1966-12-31", 24_500, 2026);
    const at63 = irsLimitStatus("1963-01-01", 30_000, 2026);
    expect(at60.age).toBe(60);
    expect(at63.age).toBe(63);
    expect(at60.tier).toBe("super");
    expect(at63.tier).toBe("super");
    expect(at60.limit).toBe(35_750);
    expect(at60.catchUp).toBe(IRS_CATCH_UP_SUPER_2026);
    expect(at60.unusedCatchUp).toBe(11_250);
    expect(at63.remaining).toBe(5_750);
    expect(at63.unusedCatchUp).toBe(5_750);
  });

  it("returns ages 64+ to the standard $8,000 catch-up", () => {
    const at64 = irsLimitStatus("1962-12-31", 32_500, 2026);
    const at66 = irsLimitStatus("1960-01-01", 10_000, 2026);
    expect(at64.age).toBe(64);
    expect(at66.age).toBe(66);
    expect(at64.tier).toBe("standard");
    expect(at66.limit).toBe(32_500);
    expect(at64.remaining).toBe(0);
    expect(at64.over).toBe(false);
    expect(at64.unusedCatchUp).toBe(0);
  });

  it("warns when the yearly contribution is over the age-based limit", () => {
    const under50 = irsLimitStatus("1990-04-01", 25_000, 2026);
    expect(under50.over).toBe(true);
    expect(under50.overBy).toBe(500);
    expect(under50.remaining).toBe(0);

    const superAge = irsLimitStatus("1964-08-01", 36_000, 2026);
    expect(superAge.age).toBe(62);
    expect(superAge.limit).toBe(35_750);
    expect(superAge.overBy).toBe(250);
  });

  it("uses the base limit when date of birth is missing", () => {
    const status = irsLimitStatus("", 24_500, 2026);
    expect(status.age).toBeNull();
    expect(status.limit).toBe(24_500);
    expect(status.unusedCatchUp).toBe(0);
  });
});

describe("per-paycheck TSP math", () => {
  it("converts yearly dollars to 26 pay periods and back", () => {
    expect(PAY_PERIODS_PER_YEAR).toBe(26);
    expect(perPaycheckFromAnnual(26_000)).toBe(1_000);
    expect(annualFromPerPaycheck(100)).toBe(2_600);
    expect(annualFromPerPaycheck(192.31)).toBe(5_000.06);
  });

  it("does not drift the yearly amount when the displayed paycheck is re-entered", () => {
    const shown = perPaycheckFromAnnual(5_000);
    expect(shown).toBe(192.31);
    expect(annualKeepingUnchangedPaycheck(5_000, shown)).toBe(5_000);
    expect(annualKeepingUnchangedPaycheck(5_000, 200)).toBe(5_200);
  });

  it("shows the per-paycheck equivalent beside a percent contribution", () => {
    const money = tspMoneyBreakdown({
      salary: 104_000,
      contributionMode: "percent",
      contributionValue: 5,
    });
    expect(money.employeeAnnual).toBe(5_200);
    expect(money.employeePerPaycheck).toBe(200);
  });
});

describe("agency match stays in sync in dollar mode", () => {
  it("treats $3,000 on a $100,000 salary as 3%, not a full match", () => {
    const salary = 100_000;
    const contributionValue = 3_000;
    const money = tspMoneyBreakdown({ salary, contributionMode: "dollar", contributionValue });
    const percent = employeePercent("dollar", contributionValue, salary);

    expect(percent).toBeCloseTo(3, 6);
    expect(money.employeePercent).toBeCloseTo(3, 6);
    expect(money.fullMatch).toBe(false);
    expect(money.automaticAnnual).toBe(1_000);
    expect(money.matchAnnual).toBe(3_000);
    expect(money.agencyAnnual).toBeCloseTo(agencyMatch(salary, percent), 6);
    expect(money.agencyAnnual).toBe(4_000);
    expect(money.totalAnnual).toBe(7_000);
    expect(money.missedAnnual).toBeCloseTo(missedMatch(salary, percent), 6);
    expect(money.missedAnnual).toBe(1_000);
    expect(Math.abs(money.missedPerPaycheck * PAY_PERIODS_PER_YEAR - money.missedAnnual)).toBeLessThan(0.5);
    expect(isFullAgencyMatch(salary, percent)).toBe(false);
    expect(withContribution("dollar", contributionValue, salary).fullMatch).toBe(false);
  });

  it("recognizes $5,000 on a $100,000 salary as the full 5% match", () => {
    const money = tspMoneyBreakdown({
      salary: 100_000,
      contributionMode: "dollar",
      contributionValue: 5_000,
    });
    expect(money.fullMatch).toBe(true);
    expect(money.agencyAnnual).toBe(5_000);
    expect(money.missedAnnual).toBe(0);
    expect(money.totalAnnual).toBe(10_000);
  });

  it("keeps the match flag aligned when switching between percent and dollars", () => {
    const toDollars = switchContributionMode(
      { contributionMode: "percent", contributionValue: 5 },
      "dollar",
      80_000
    );
    expect(toDollars).toMatchObject({
      contributionMode: "dollar",
      contributionValue: 4_000,
      fullMatch: true,
    });

    const toPercent = switchContributionMode(
      { contributionMode: "dollar", contributionValue: 2_400 },
      "percent",
      80_000
    );
    expect(toPercent.contributionMode).toBe("percent");
    expect(toPercent.contributionValue).toBe(3);
    expect(toPercent.fullMatch).toBe(false);
  });

  it("moves the contribution when Yes/No is clicked so the report cannot disagree", () => {
    expect(raiseToFullMatch("dollar", 90_000)).toMatchObject({
      contributionValue: 4_500,
      fullMatch: true,
    });
    expect(lowerBelowFullMatch("percent", 90_000)).toMatchObject({
      contributionValue: 4,
      fullMatch: false,
    });
  });

  it("persists the calculated match, ignoring a stale Yes toggle", () => {
    const fields = submissionTspFields({
      salary: 100_000,
      contributionMode: "dollar",
      contributionValue: 2_000,
      taxType: "traditional",
      traditionalShare: 50,
      fullMatch: true,
    });
    expect(fields.tsp_full_match).toBe(false);
    expect(fields.tsp_contribution_mode).toBe("dollar");
    expect(fields.tsp_contribution_value).toBe(2_000);
    expect(fields.tsp_traditional_percent).toBeNull();
  });

  it("matches agencyMatch across the match schedule", () => {
    for (const percent of [0, 1, 3, 4, 5, 10]) {
      const money = tspMoneyBreakdown({
        salary: 123_456,
        contributionMode: "percent",
        contributionValue: percent,
      });
      expect(money.agencyAnnual).toBeCloseTo(agencyMatch(123_456, percent), 2);
      expect(money.automaticAnnual + money.matchAnnual).toBeCloseTo(money.agencyAnnual, 2);
    }
  });
});

describe("Roth / Traditional split", () => {
  it("splits a yearly contribution so the two sides add back to the total", () => {
    const even = splitAmounts(10_000, 50);
    expect(even.traditional).toBe(5_000);
    expect(even.roth).toBe(5_000);
    expect(roundCents(even.traditional + even.roth)).toBe(10_000);

    const weighted = splitAmounts(10_000, 40);
    expect(weighted.traditional).toBe(4_000);
    expect(weighted.roth).toBe(6_000);
  });

  it("converts a dollar split into a share that round-trips", () => {
    const share = shareFromTraditionalDollars(10_000, 3_333.33);
    const split = splitAmounts(10_000, share);
    expect(split.traditional).toBe(3_333.33);
    expect(split.roth).toBe(6_666.67);
    expect(roundCents(split.traditional + split.roth)).toBe(10_000);

    const fromRoth = shareFromRothDollars(10_000, 2_500);
    expect(splitAmounts(10_000, fromRoth).roth).toBe(2_500);
    expect(splitAmounts(10_000, fromRoth).traditional).toBe(7_500);
  });

  it("defaults a missing share to 50/50 and clamps the ends", () => {
    expect(splitAmounts(8_000, Number.NaN).traditionalShare).toBe(50);
    expect(splitAmounts(8_000, -10).traditional).toBe(0);
    expect(splitAmounts(8_000, 140).traditional).toBe(8_000);
    expect(splitAmounts(8_000, 140).roth).toBe(0);
  });

  it("persists the traditional percent only when the tax type is split", () => {
    const split = submissionTspFields({
      salary: 100_000,
      contributionMode: "percent",
      contributionValue: 5,
      taxType: "split",
      traditionalShare: 70,
    });
    expect(split.tsp_tax_type).toBe("split");
    expect(split.tsp_traditional_percent).toBe(70);
    expect(split.tsp_full_match).toBe(true);

    const roth = submissionTspFields({
      salary: 100_000,
      contributionMode: "percent",
      contributionValue: 5,
      taxType: "roth",
      traditionalShare: 70,
    });
    expect(roth.tsp_traditional_percent).toBeNull();
  });
});

describe("fund allocation labels", () => {
  it("keeps prior labels until a fund has dollars", () => {
    expect(allocationFromFundDollars({}, ["C", "S"])).toEqual(["C", "S"]);
    expect(allocationFromFundDollars({ C: 0, G: 12_000, I: 3_000 }, ["C"])).toEqual(["G", "I"]);
  });
});
