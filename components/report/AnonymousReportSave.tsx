"use client";

import { reportSavePlan } from "@/lib/report-save";
import type { ReportSaveProps } from "@/components/report/report-save-types";
import { useReadyFlag, useReportSubmit } from "@/components/report/useReportSubmit";

/** Historical behavior: save in the background, no account prompt. */
export default function AnonymousReportSave({ ready, maxWaitMs = 0, payload }: ReportSaveProps) {
  const open = useReadyFlag(ready, maxWaitMs);
  const plan = reportSavePlan({
    clerkEnabled: false,
    authLoaded: true,
    signedIn: false,
    ready: open,
  });
  useReportSubmit(plan, payload);
  return null;
}
