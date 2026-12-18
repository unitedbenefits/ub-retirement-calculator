"use client";

import { useUser } from "@clerk/nextjs";
import { useEffect } from "react";
import { advisorDisplayName, isAdvisorRole, roleFromMetadata } from "@/lib/roles";

/**
 * When a signed-in advisor is present, report their display name upward so
 * the wizard can skip the advisor question and store that name.
 * Guests resolve to null.
 */
export default function AdvisorNameLock({
  onResolved,
}: {
  onResolved: (advisorName: string | null) => void;
}) {
  const { isLoaded, user } = useUser();
  const name = !isLoaded
    ? undefined
    : user && isAdvisorRole(roleFromMetadata(user.publicMetadata, user.unsafeMetadata))
      ? advisorDisplayName({
          fullName: user.fullName,
          firstName: user.firstName,
          emailAddress: user.primaryEmailAddress?.emailAddress ?? null,
        })
      : null;

  useEffect(() => {
    if (name === undefined) return;
    onResolved(name);
  }, [name, onResolved]);

  return null;
}
