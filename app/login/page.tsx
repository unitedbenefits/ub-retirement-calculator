"use client";

import dynamic from "next/dynamic";
import { useClerkEnabled } from "@/components/AppShell";
import IntakeForm from "@/components/IntakeForm";

const ClerkIntake = dynamic(() => import("@/components/auth/ClerkIntake"), { ssr: false });

export type { IntakeInfo } from "@/lib/intake";

export default function LoginPage() {
  const clerkEnabled = useClerkEnabled();
  if (!clerkEnabled) return <IntakeForm lockedAdvisorName={null} />;
  return <ClerkIntake />;
}
