"use client";

import dynamic from "next/dynamic";
import { useClerkEnabled } from "@/components/AppShell";
import AuthUnavailable from "@/components/auth/AuthUnavailable";
import type { AuthCardProps } from "@/components/auth/ClerkAuthCard";

const ClerkAuthCard = dynamic(() => import("@/components/auth/ClerkAuthCard"), { ssr: false });

export default function AuthScreen(props: AuthCardProps) {
  const clerkEnabled = useClerkEnabled();
  if (!clerkEnabled) return <AuthUnavailable mode={props.mode} />;
  return <ClerkAuthCard {...props} />;
}
