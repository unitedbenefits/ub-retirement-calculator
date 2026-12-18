"use client";

import { SignInButton, SignUpButton, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { reportSavePlan } from "@/lib/report-save";
import { isAdvisorRole, roleFromMetadata } from "@/lib/roles";
import type { ReportSaveProps } from "@/components/report/report-save-types";
import { useReadyFlag, useReportSubmit } from "@/components/report/useReportSubmit";

export default function AuthenticatedReportSave({ ready, maxWaitMs = 0, payload }: ReportSaveProps) {
  const { isLoaded, isSignedIn, user } = useUser();
  const open = useReadyFlag(ready, maxWaitMs);
  const plan = reportSavePlan({
    clerkEnabled: true,
    authLoaded: isLoaded,
    signedIn: Boolean(isSignedIn),
    ready: open,
  });
  const result = useReportSubmit(plan, payload);
  const advisor = Boolean(
    user && isAdvisorRole(roleFromMetadata(user.publicMetadata, user.unsafeMetadata))
  );

  return (
    <div className="no-print space-y-3">
      {plan === "prompt" && (
        <div className="card border-l-4 border-l-gold">
          <h2 className="text-xl font-bold">Save your retirement report</h2>
          <p className="mt-2 text-gray-600">
            Create a free account and we&apos;ll keep this report with you. Everything you&apos;ve
            entered stays in this browser while you sign up or sign in.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <SignUpButton mode="modal" fallbackRedirectUrl="/calculator">
              <button type="button" className="btn-primary">
                Sign up to save
              </button>
            </SignUpButton>
            <SignInButton mode="modal" fallbackRedirectUrl="/calculator">
              <button type="button" className="btn-secondary">
                Sign in
              </button>
            </SignInButton>
          </div>
          <p className="mt-3 text-sm text-gray-500">
            Prefer a full page?{" "}
            <Link href="/sign-up" className="font-semibold text-navy underline">
              Sign up
            </Link>{" "}
            or{" "}
            <Link href="/sign-in" className="font-semibold text-navy underline">
              sign in
            </Link>
            . You&apos;ll come straight back to this report.
          </p>
        </div>
      )}

      {result === "saved" && !advisor && (
        <p
          role="status"
          className="rounded-lg border border-green/30 bg-green/10 px-4 py-3 text-sm font-semibold text-green"
        >
          Saved to your account
        </p>
      )}

      {result === "saved" && advisor && (
        <p role="status" className="text-sm font-semibold text-navy">
          Client report saved
        </p>
      )}

      {result === "error" && (
        <p role="alert" className="error-text">
          We couldn&apos;t save this report. Your answers are still in this browser.
        </p>
      )}
    </div>
  );
}
