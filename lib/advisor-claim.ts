import { resolveRole, type RoleSource } from "@/lib/roles";

/** Set when someone opens the Advisor Sign-Up flow. HttpOnly. */
export const ADVISOR_SIGNUP_COOKIE = "ub_advisor_signup";

export interface AdvisorMetadataPatch {
  publicMetadata: { role: "advisor" };
  unsafeMetadata: { role: "advisor" };
}

/**
 * Metadata to write after a successful Advisor Sign-Up.
 * The signup page sets a cookie, and the SignUp component sets
 * unsafeMetadata.role to "advisor". Both have to agree — a signed-in
 * individual who only opens the page is not retagged.
 * Admins are never downgraded. A fully tagged advisor is left alone.
 */
export function advisorMetadataPatch(
  input: RoleSource & { hasSignupCookie: boolean }
): AdvisorMetadataPatch | null {
  if (!input.hasSignupCookie) return null;
  if (resolveRole(input) === "admin") return null;
  const publicRole = input.publicMetadata?.role;
  const unsafeRole = input.unsafeMetadata?.role;
  const cameThroughAdvisorSignup = unsafeRole === "advisor" || publicRole === "advisor";
  if (!cameThroughAdvisorSignup) return null;
  if (publicRole === "advisor" && unsafeRole === "advisor") return null;
  return {
    publicMetadata: { role: "advisor" },
    unsafeMetadata: { role: "advisor" },
  };
}
