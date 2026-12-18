"use client";

import { SignIn, SignUp } from "@clerk/nextjs";
import { clerkAppearance } from "@/components/auth/clerk-appearance";

export interface AuthCardProps {
  mode: "sign-in" | "sign-up";
  path: string;
  signInUrl: string;
  signUpUrl: string;
  forceRedirectUrl: string;
  /** Tags the new user with unsafeMetadata.role = "advisor". */
  advisorSignup?: boolean;
}

export default function ClerkAuthCard({
  mode,
  path,
  signInUrl,
  signUpUrl,
  forceRedirectUrl,
  advisorSignup = false,
}: AuthCardProps) {
  return (
    <div className="mx-auto flex max-w-lg justify-center py-2">
      {mode === "sign-in" ? (
        <SignIn
          routing="path"
          path={path}
          signUpUrl={signUpUrl}
          forceRedirectUrl={forceRedirectUrl}
          appearance={clerkAppearance}
        />
      ) : (
        <SignUp
          routing="path"
          path={path}
          signInUrl={signInUrl}
          forceRedirectUrl={forceRedirectUrl}
          unsafeMetadata={advisorSignup ? { role: "advisor" } : undefined}
          appearance={clerkAppearance}
        />
      )}
    </div>
  );
}
