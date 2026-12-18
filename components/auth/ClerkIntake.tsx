"use client";

import { useUser } from "@clerk/nextjs";
import IntakeForm, { IntakeSkeleton } from "@/components/IntakeForm";
import { advisorDisplayName, isAdvisorRole, roleFromMetadata } from "@/lib/roles";

/** Intake that locks to the client form when the signed-in user is an advisor. */
export default function ClerkIntake() {
  const { isLoaded, isSignedIn, user } = useUser();

  if (!isLoaded) return <IntakeSkeleton />;

  const advisor = Boolean(
    isSignedIn && user && isAdvisorRole(roleFromMetadata(user.publicMetadata, user.unsafeMetadata))
  );
  const name = advisor
    ? advisorDisplayName({
        fullName: user?.fullName,
        firstName: user?.firstName,
        emailAddress: user?.primaryEmailAddress?.emailAddress ?? null,
      })
    : null;

  return <IntakeForm lockedAdvisorName={name} />;
}
