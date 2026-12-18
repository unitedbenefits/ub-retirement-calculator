/**
 * Advisor recognition for Clerk users.
 *
 * An advisor is anyone whose Clerk `publicMetadata.role` is "advisor" or
 * "admin", or whose `unsafeMetadata.role` is "advisor" (set automatically
 * by the Advisor Sign-Up flow). "admin" can only come from publicMetadata,
 * which users cannot edit themselves.
 */

export type AppRole = "admin" | "advisor" | "individual";

export interface RoleSource {
  publicMetadata?: Record<string, unknown> | null;
  unsafeMetadata?: Record<string, unknown> | null;
}

export function asMetadataRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function resolveRole(source: RoleSource | null | undefined): AppRole {
  const publicRole = source?.publicMetadata?.role;
  if (publicRole === "admin") return "admin";
  if (publicRole === "advisor") return "advisor";
  if (source?.unsafeMetadata?.role === "advisor") return "advisor";
  return "individual";
}

export function roleFromMetadata(publicMetadata: unknown, unsafeMetadata: unknown): AppRole {
  return resolveRole({
    publicMetadata: asMetadataRecord(publicMetadata),
    unsafeMetadata: asMetadataRecord(unsafeMetadata),
  });
}

export function isAdvisorRole(role: AppRole): boolean {
  return role === "advisor" || role === "admin";
}

export interface AdvisorNameSource {
  fullName?: string | null;
  firstName?: string | null;
  /** Primary email, or any email address string. */
  emailAddress?: string | null;
}

/**
 * Display name for a signed-in advisor.
 * fullName, then firstName, then the email local-part.
 */
export function advisorDisplayName(user: AdvisorNameSource | null | undefined): string {
  const full = user?.fullName?.trim();
  if (full) return full;
  const first = user?.firstName?.trim();
  if (first) return first;
  const email = user?.emailAddress?.trim() ?? "";
  const username = email.split("@")[0]?.trim();
  if (username) return username;
  return "Advisor";
}
