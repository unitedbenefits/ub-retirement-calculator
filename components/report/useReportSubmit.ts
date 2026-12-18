"use client";

import { useEffect, useRef, useState } from "react";
import type { ReportSavePlan } from "@/lib/report-save";
import { submitReport, type SubmitReportResult } from "@/lib/submit-report";
import type { ReportSavePayload } from "@/components/report/report-save-types";

export function useReadyFlag(ready: boolean, maxWaitMs: number): boolean {
  const [timedOut, setTimedOut] = useState(maxWaitMs <= 0);
  useEffect(() => {
    if (ready || maxWaitMs <= 0) return;
    const timer = window.setTimeout(() => setTimedOut(true), maxWaitMs);
    return () => window.clearTimeout(timer);
  }, [ready, maxWaitMs]);
  return ready || timedOut;
}

/** Fire the submission once when the plan says to save. */
export function useReportSubmit(
  plan: ReportSavePlan,
  payload: () => ReportSavePayload
): SubmitReportResult | "idle" {
  const payloadRef = useRef(payload);
  payloadRef.current = payload;
  const started = useRef(false);
  const [result, setResult] = useState<SubmitReportResult | "idle">("idle");

  useEffect(() => {
    if (plan !== "save" || started.current) return;
    const body = payloadRef.current();
    if (!body.intake) return;
    started.current = true;
    submitReport(body).then(setResult);
  }, [plan]);

  return result;
}
