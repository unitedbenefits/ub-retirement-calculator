export type SubmitReportResult = "saved" | "skipped" | "auth-required" | "error";

/** POST a finished calculator run. Never throws. */
export async function submitReport(body: unknown): Promise<SubmitReportResult> {
  try {
    const res = await fetch("/api/submissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as { saved?: boolean; reason?: string };
    if (res.status === 401 || data.reason === "auth-required") return "auth-required";
    if (data.reason === "not-configured") return "skipped";
    if (!res.ok || data.saved === false) return "error";
    return "saved";
  } catch {
    return "error";
  }
}
