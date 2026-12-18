import { describe, expect, it } from "vitest";
import { reportSavePlan } from "@/lib/report-save";

describe("reportSavePlan", () => {
  it("saves anonymously when Clerk is not configured", () => {
    expect(
      reportSavePlan({ clerkEnabled: false, authLoaded: false, signedIn: false, ready: true })
    ).toBe("save");
    expect(
      reportSavePlan({ clerkEnabled: false, authLoaded: true, signedIn: false, ready: false })
    ).toBe("wait-ready");
  });

  it("prompts a guest and saves a signed-in user once the report is ready", () => {
    expect(
      reportSavePlan({ clerkEnabled: true, authLoaded: false, signedIn: false, ready: true })
    ).toBe("wait-auth");
    expect(
      reportSavePlan({ clerkEnabled: true, authLoaded: true, signedIn: false, ready: true })
    ).toBe("prompt");
    expect(
      reportSavePlan({ clerkEnabled: true, authLoaded: true, signedIn: true, ready: false })
    ).toBe("wait-ready");
    expect(
      reportSavePlan({ clerkEnabled: true, authLoaded: true, signedIn: true, ready: true })
    ).toBe("save");
  });
});
