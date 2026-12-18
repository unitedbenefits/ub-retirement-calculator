import { describe, expect, it } from "vitest";
import {
  advisorDisplayName,
  isAdvisorRole,
  resolveRole,
  roleFromMetadata,
} from "@/lib/roles";

describe("resolveRole", () => {
  it("treats publicMetadata advisor and admin as those roles", () => {
    expect(resolveRole({ publicMetadata: { role: "advisor" } })).toBe("advisor");
    expect(resolveRole({ publicMetadata: { role: "admin" } })).toBe("admin");
  });

  it("recognizes an advisor sign-up via unsafeMetadata when public role is absent", () => {
    expect(resolveRole({ unsafeMetadata: { role: "advisor" } })).toBe("advisor");
    expect(resolveRole({ publicMetadata: {}, unsafeMetadata: { role: "advisor" } })).toBe("advisor");
  });

  it("does not let unsafeMetadata grant admin", () => {
    expect(resolveRole({ unsafeMetadata: { role: "admin" } })).toBe("individual");
  });

  it("prefers public advisor/admin over a missing unsafe role", () => {
    expect(
      resolveRole({
        publicMetadata: { role: "admin" },
        unsafeMetadata: { role: "advisor" },
      })
    ).toBe("admin");
  });

  it("still counts unsafe advisor when public metadata says something else", () => {
    expect(
      resolveRole({
        publicMetadata: { role: "individual" },
        unsafeMetadata: { role: "advisor" },
      })
    ).toBe("advisor");
  });

  it("defaults to individual", () => {
    expect(resolveRole(null)).toBe("individual");
    expect(resolveRole({})).toBe("individual");
    expect(roleFromMetadata(undefined, "nope")).toBe("individual");
  });
});

describe("isAdvisorRole", () => {
  it("includes advisors and admins", () => {
    expect(isAdvisorRole("advisor")).toBe(true);
    expect(isAdvisorRole("admin")).toBe(true);
    expect(isAdvisorRole("individual")).toBe(false);
  });
});

describe("advisorDisplayName", () => {
  it("uses fullName, then firstName, then the email username", () => {
    expect(advisorDisplayName({ fullName: "Sam Rivera", firstName: "Sam", emailAddress: "sam@ub.com" })).toBe(
      "Sam Rivera"
    );
    expect(advisorDisplayName({ fullName: "  ", firstName: "Sam", emailAddress: "sam@ub.com" })).toBe("Sam");
    expect(advisorDisplayName({ fullName: null, firstName: null, emailAddress: "sam.rivera@ub.com" })).toBe(
      "sam.rivera"
    );
  });

  it("falls back to Advisor when nothing is usable", () => {
    expect(advisorDisplayName(null)).toBe("Advisor");
    expect(advisorDisplayName({ emailAddress: "@ub.com" })).toBe("Advisor");
  });
});
