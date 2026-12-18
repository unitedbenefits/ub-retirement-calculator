"use client";

import { useUser } from "@clerk/nextjs";
import { useEffect, useRef } from "react";

/**
 * After Advisor Sign-Up, ask the server to copy the advisor role onto the
 * signed-in user. The server no-ops unless the signup cookie is present.
 */
export default function ClaimAdvisorRole() {
  const { isLoaded, isSignedIn } = useUser();
  const sent = useRef(false);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || sent.current) return;
    sent.current = true;
    fetch("/api/auth/claim-advisor", { method: "POST" }).catch(() => undefined);
  }, [isLoaded, isSignedIn]);

  return null;
}
