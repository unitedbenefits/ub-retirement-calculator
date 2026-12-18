/**
 * Server-only Clerk env checks.
 * Do not import this from client components: `CLERK_SECRET_KEY` is not a
 * public env var, and Next will refuse to bundle it into browser code.
 *
 * The UI learns whether Clerk is on from the server layout (see AppShell),
 * which can see both keys. When either key is missing, the app skips
 * ClerkProvider, middleware, and server auth and keeps working.
 */

export function clerkPublishableKey(): string | null {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();
  return key ? key : null;
}

export function clerkSecretKey(): string | null {
  const key = process.env.CLERK_SECRET_KEY?.trim();
  return key ? key : null;
}

/** True only when both the publishable key and the secret key are set. */
export function isClerkConfigured(): boolean {
  return Boolean(clerkPublishableKey() && clerkSecretKey());
}
