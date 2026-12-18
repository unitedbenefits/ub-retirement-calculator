/**
 * When to persist a finished report.
 *
 * Without Clerk, the historical behavior stands: save as soon as the
 * report is ready (lead capture, no account).
 * With Clerk, guests see a sign-up prompt and nothing is written until
 * they are signed in. Advisors are signed in already, so their client
 * reports save with no extra prompt.
 */

export type ReportSavePlan = "wait-auth" | "wait-ready" | "save" | "prompt";

export function reportSavePlan(input: {
  clerkEnabled: boolean;
  authLoaded: boolean;
  signedIn: boolean;
  ready: boolean;
}): ReportSavePlan {
  if (!input.clerkEnabled) {
    return input.ready ? "save" : "wait-ready";
  }
  if (!input.authLoaded) return "wait-auth";
  if (!input.signedIn) return "prompt";
  return input.ready ? "save" : "wait-ready";
}
