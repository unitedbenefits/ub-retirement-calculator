import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADVISOR_SIGNUP_COOKIE, advisorMetadataPatch } from "@/lib/advisor-claim";
import { isClerkConfigured } from "@/lib/clerk-config";
import { asMetadataRecord } from "@/lib/roles";

export const runtime = "nodejs";

/**
 * POST /api/auth/claim-advisor
 *
 * Tags the signed-in user as an advisor after they came through
 * Advisor Sign-Up. The signup page sets an httpOnly cookie; this route
 * writes publicMetadata.role and unsafeMetadata.role. Admins are left
 * alone. Anyone without the cookie gets a no-op.
 */
export async function POST() {
  const jar = cookies();
  const hasSignupCookie = jar.get(ADVISOR_SIGNUP_COOKIE)?.value === "1";
  if (!hasSignupCookie) {
    return NextResponse.json({ claimed: false, reason: "no-signup" });
  }
  if (!isClerkConfigured()) {
    return NextResponse.json({ claimed: false, reason: "clerk-disabled" });
  }

  try {
    const { auth, clerkClient, currentUser } = await import("@clerk/nextjs/server");
    const session = await auth();
    const userId = session?.userId ?? null;
    if (!userId) {
      return NextResponse.json({ claimed: false, reason: "signed-out" });
    }

    const user = await currentUser();
    const patch = advisorMetadataPatch({
      hasSignupCookie: true,
      publicMetadata: asMetadataRecord(user?.publicMetadata),
      unsafeMetadata: asMetadataRecord(user?.unsafeMetadata),
    });

    if (patch) {
      const client = await clerkClient();
      await client.users.updateUserMetadata(userId, patch);
    }

    jar.set(ADVISOR_SIGNUP_COOKIE, "", { path: "/", maxAge: 0 });
    return NextResponse.json({ claimed: Boolean(patch) });
  } catch (error) {
    console.error("advisor claim failed:", error);
    return NextResponse.json({ claimed: false, reason: "error" }, { status: 502 });
  }
}
