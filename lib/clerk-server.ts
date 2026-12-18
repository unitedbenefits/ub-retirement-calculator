import { isClerkConfigured } from "@/lib/clerk-config";
import { advisorDisplayName, isAdvisorRole, roleFromMetadata } from "@/lib/roles";
import type { VerifiedClerkUser } from "@/lib/submission";

const SIGNED_OUT: VerifiedClerkUser = {
  configured: false,
  userId: null,
  role: "individual",
  isAdvisor: false,
  advisorName: null,
};

/**
 * Read the signed-in Clerk user from the request.
 * Returns a disabled identity when keys are absent, so callers can keep
 * the anonymous submission path. Never trusts ids sent by the browser.
 */
export async function readVerifiedClerkUser(): Promise<VerifiedClerkUser> {
  if (!isClerkConfigured()) return SIGNED_OUT;

  try {
    const { auth, currentUser } = await import("@clerk/nextjs/server");
    const session = await auth();
    const userId = session?.userId ?? null;
    if (!userId) {
      return { ...SIGNED_OUT, configured: true };
    }
    const user = await currentUser();
    const role = roleFromMetadata(user?.publicMetadata, user?.unsafeMetadata);
    const isAdvisor = isAdvisorRole(role);
    return {
      configured: true,
      userId,
      role,
      isAdvisor,
      advisorName: isAdvisor
        ? advisorDisplayName({
            fullName: user?.fullName,
            firstName: user?.firstName,
            emailAddress: user?.primaryEmailAddress?.emailAddress ?? null,
          })
        : null,
    };
  } catch (error) {
    console.error("Clerk session lookup failed:", error);
    return { ...SIGNED_OUT, configured: true };
  }
}
