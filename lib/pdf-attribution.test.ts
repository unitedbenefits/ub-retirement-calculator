import { describe, expect, it } from "vitest";
import {
  assignedAdvisorName,
  displayIsoDate,
  preparedForLine,
  splitProfileFacts,
} from "@/lib/pdf-attribution";

describe("preparedForLine", () => {
  const date = "December 17, 2026";

  it("names the client and the advisor when one is attached", () => {
    expect(
      preparedForLine({ userName: "Jordan Hale", advisorName: "Sam", date })
    ).toBe("Prepared for Jordan Hale, by Sam, on December 17, 2026");
  });

  it("drops an unassigned advisor instead of leaving a blank", () => {
    expect(
      preparedForLine({
        userName: "Jordan Hale",
        advisorName: "Not sure / Assign me one",
        date,
      })
    ).toBe("Prepared for Jordan Hale on December 17, 2026");
    expect(preparedForLine({ userName: "Jordan Hale", advisorName: "  ", date })).toBe(
      "Prepared for Jordan Hale on December 17, 2026"
    );
    expect(preparedForLine({ userName: "Jordan Hale", advisorName: null, date })).toBe(
      "Prepared for Jordan Hale on December 17, 2026"
    );
  });

  it("collapses extra whitespace in names", () => {
    expect(
      preparedForLine({ userName: "  Jordan   Hale ", advisorName: " Sam ", date })
    ).toBe("Prepared for Jordan Hale, by Sam, on December 17, 2026");
  });

  it("stays grammatical when the intake name is missing", () => {
    expect(preparedForLine({ userName: "", advisorName: "Sam", date })).toBe(
      "Prepared for you, by Sam, on December 17, 2026"
    );
    expect(preparedForLine({ userName: undefined, advisorName: "", date })).toBe(
      `Prepared for you on ${date}`
    );
  });
});

describe("assignedAdvisorName", () => {
  it("treats the placeholder as unassigned, case-insensitively", () => {
    expect(assignedAdvisorName("Not sure / Assign me one")).toBeNull();
    expect(assignedAdvisorName("not sure / assign me one")).toBeNull();
    expect(assignedAdvisorName("Sam")).toBe("Sam");
  });
});

describe("displayIsoDate", () => {
  it("formats ISO dates and leaves other strings alone", () => {
    expect(displayIsoDate("2031-06-15")).toBe("June 15, 2031");
    expect(displayIsoDate("June 15, 2031")).toBe("June 15, 2031");
    expect(displayIsoDate("")).toBe("");
  });
});

describe("splitProfileFacts", () => {
  it("keeps client notes with the profile and fund dollars with the allocation", () => {
    const { profile, allocation } = splitProfileFacts([
      { label: "Marital status", value: "Divorced" },
      { label: "Client Notes", value: "Call after open season" },
      { label: "TSP L 2040", value: "$30,000 (75%)" },
      { label: "TSP allocation total", value: "$40,000 (100%)" },
    ]);
    expect(profile.map((fact) => fact.label)).toEqual(["Marital status", "Client Notes"]);
    expect(allocation.map((fact) => fact.label)).toEqual(["TSP L 2040", "TSP allocation total"]);
  });
});
