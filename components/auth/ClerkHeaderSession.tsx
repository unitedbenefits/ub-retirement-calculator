"use client";

import { UserButton, useUser } from "@clerk/nextjs";
import AdvisorEntryLinks from "@/components/auth/AdvisorEntryLinks";
import { advisorDisplayName, isAdvisorRole, roleFromMetadata } from "@/lib/roles";

export default function ClerkHeaderSession() {
  const { isLoaded, isSignedIn, user } = useUser();

  if (!isLoaded) {
    return <div className="h-10 w-40" aria-hidden />;
  }

  if (!isSignedIn || !user) {
    return <AdvisorEntryLinks />;
  }

  const advisor = isAdvisorRole(roleFromMetadata(user.publicMetadata, user.unsafeMetadata));
  const name = advisor
    ? advisorDisplayName({
        fullName: user.fullName,
        firstName: user.firstName,
        emailAddress: user.primaryEmailAddress?.emailAddress ?? null,
      })
    : user.fullName?.trim() ||
      user.firstName?.trim() ||
      user.primaryEmailAddress?.emailAddress ||
      "your account";

  return (
    <div className="flex items-center gap-3">
      <p className="text-sm text-navy">
        Signed in as <span className="font-semibold">{name}</span>
      </p>
      <UserButton afterSignOutUrl="/login" />
    </div>
  );
}
