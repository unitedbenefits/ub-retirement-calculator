import { NextResponse } from "next/server";
import { buildSubmissionRow, insertSubmissionWithFallback } from "@/lib/submissions";
import { supabaseConfigured, supabaseRest } from "@/lib/supabase-server";

export const runtime = "nodejs";

/**
 * POST /api/submissions — persist a completed calculator run.
 *
 * Body: { intake, state, results, aiNarratives } from the client.
 * Maps the wizard state onto the flat `submissions` columns
 * (see supabase/schema.sql). Never blocks the UI: the client fires
 * this in the background when the report is generated.
 *
 * LES file columns are optional until the storage migration is applied.
 * A missing-column error retries once without them, the same way optional
 * Clerk columns are skipped, so the rest of the submission still saves.
 */

interface IntakeInfo {
  filler?: string;
  name?: string;
  phone?: string;
  email?: string;
  /** Client Notes. Key remains `description`. */
  description?: string;
  referralSource?: string;
  referralEvent?: string;
}

export async function POST(req: Request) {
  if (!supabaseConfigured()) {
    return NextResponse.json({ saved: false, reason: "not-configured" }, { status: 200 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const intake = (body.intake ?? {}) as IntakeInfo;
  const state = (body.state ?? {}) as Record<string, any>;

  const contactName = typeof intake.name === "string" ? intake.name.trim() : "";
  const contactEmail = typeof intake.email === "string" ? intake.email.trim() : "";
  const contactPhone = typeof intake.phone === "string" ? intake.phone.trim() : "";
  if (!contactName || !contactEmail || !contactPhone) {
    return NextResponse.json({ error: "Missing intake contact fields" }, { status: 400 });
  }

  // Resolve advisor_id from name (best effort)
  let advisorId: string | null = null;
  const advisorName = typeof state.advisorName === "string" ? state.advisorName : "";
  try {
    const rows = await supabaseRest<{ id: string }[]>("advisors", {
      query: `select=id&name=eq.${encodeURIComponent(advisorName)}&limit=1`,
    });
    advisorId = rows[0]?.id ?? null;
  } catch {
    // non-fatal
  }

  const built = buildSubmissionRow({
    intake,
    state,
    results: body.results ?? null,
    aiNarratives: body.aiNarratives ?? null,
    advisorId,
  });
  if (!built.ok) {
    return NextResponse.json({ error: built.error }, { status: 400 });
  }

  try {
    const inserted = await insertSubmissionWithFallback(built.row, (row) =>
      supabaseRest<{ id: string }[]>("submissions", {
        method: "POST",
        body: row,
        returnRepresentation: true,
      })
    );
    return NextResponse.json({ saved: true, id: inserted[0]?.id ?? null });
  } catch (e) {
    console.error("submission save failed:", e);
    return NextResponse.json({ saved: false, reason: "db-error" }, { status: 502 });
  }
}
