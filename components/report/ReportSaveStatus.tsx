"use client";

import dynamic from "next/dynamic";
import { useClerkEnabled } from "@/components/AppShell";
import AnonymousReportSave from "@/components/report/AnonymousReportSave";
import type { ReportSavePayload } from "@/components/report/report-save-types";

const AuthenticatedReportSave = dynamic(
  () => import("@/components/report/AuthenticatedReportSave"),
  { ssr: false }
);

export default function ReportSaveStatus({
  ready,
  maxWaitMs = 0,
  payload,
}: {
  ready: boolean;
  maxWaitMs?: number;
  payload: () => ReportSavePayload;
}) {
  const clerkEnabled = useClerkEnabled();
  if (!clerkEnabled) {
    return <AnonymousReportSave ready={ready} maxWaitMs={maxWaitMs} payload={payload} />;
  }
  return <AuthenticatedReportSave ready={ready} maxWaitMs={maxWaitMs} payload={payload} />;
}
