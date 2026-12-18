import { describe, expect, it } from "vitest";
import { advisorMetadataPatch } from "@/lib/advisor-claim";

describe("advisorMetadataPatch", () => {
  it("does nothing without the advisor sign-up cookie", () => {
    expect(
      advisorMetadataPatch({
        hasSignupCookie: false,
        publicMetadata: {},
        unsafeMetadata: { role: "advisor" },
      })
    ).toBeNull();
  });

  it("does not tag an existing user who only opened the advisor sign-up page", () => {
    expect(
      advisorMetadataPatch({
        hasSignupCookie: true,
        publicMetadata: {},
        unsafeMetadata: {},
      })
    ).toBeNull();
  });

  it("tags a new advisor sign-up on both metadata objects", () => {
    expect(
      advisorMetadataPatch({
        hasSignupCookie: true,
        publicMetadata: {},
        unsafeMetadata: { role: "advisor" },
      })
    ).toEqual({
      publicMetadata: { role: "advisor" },
      unsafeMetadata: { role: "advisor" },
    });
  });

  it("does not downgrade an admin or rewrite an advisor who is already tagged", () => {
    expect(
      advisorMetadataPatch({
        hasSignupCookie: true,
        publicMetadata: { role: "admin" },
        unsafeMetadata: {},
      })
    ).toBeNull();
    expect(
      advisorMetadataPatch({
        hasSignupCookie: true,
        publicMetadata: { role: "advisor" },
        unsafeMetadata: { role: "advisor" },
      })
    ).toBeNull();
  });
});
