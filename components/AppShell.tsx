"use client";

import { createContext, useContext } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import AdvisorEntryLinks from "@/components/auth/AdvisorEntryLinks";

const ClerkHeaderSession = dynamic(() => import("@/components/auth/ClerkHeaderSession"), {
  ssr: false,
});
const ClaimAdvisorRole = dynamic(() => import("@/components/auth/ClaimAdvisorRole"), {
  ssr: false,
});

const ClerkEnabledContext = createContext(false);

/** Whether the server mounted ClerkProvider. False when either key is missing. */
export function useClerkEnabled(): boolean {
  return useContext(ClerkEnabledContext);
}

function SiteHeader({ clerkEnabled }: { clerkEnabled: boolean }) {
  return (
    <header className="bg-white shadow-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-6">
        <Image
          src="/images/ub-logo.webp"
          alt="United Benefits"
          width={160}
          height={48}
          priority
          className="h-10 w-auto"
        />
        <span className="hidden border-l border-gray-200 pl-4 font-heading text-lg font-semibold text-navy sm:inline">
          Retirement Readiness Calculator
        </span>
        <div className="ml-auto">
          {clerkEnabled ? <ClerkHeaderSession /> : <AdvisorEntryLinks />}
        </div>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="bg-navy text-white">
      <div className="mx-auto max-w-6xl px-4 py-6 text-sm sm:px-6">
        <p className="font-semibold">© 2026 United Benefits</p>
        <p className="mt-1 text-white/80">
          This calculator is for educational purposes only and does not constitute financial,
          tax, or investment advice. Estimates assume constant returns and inflation. Please
          consult a United Benefits advisor about your specific situation.
        </p>
      </div>
    </footer>
  );
}

export default function AppShell({
  clerkEnabled,
  children,
}: {
  clerkEnabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <ClerkEnabledContext.Provider value={clerkEnabled}>
      <SiteHeader clerkEnabled={clerkEnabled} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
      {clerkEnabled ? <ClaimAdvisorRole /> : null}
      <SiteFooter />
    </ClerkEnabledContext.Provider>
  );
}
