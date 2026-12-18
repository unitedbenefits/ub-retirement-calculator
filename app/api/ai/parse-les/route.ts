/**
 * POST /api/ai/parse-les — extract pay data from an uploaded Leave & Earnings
 * Statement (PDF or image). Uses OpenRouter when OPENROUTER_API_KEY is set,
 * Anthropic when only ANTHROPIC_API_KEY is set, and a null-filled mock when
 * neither is set. The file is also stored in the private les-uploads bucket
 * when Supabase is configured; a storage failure still returns the parse.
 */

import { NextResponse } from "next/server";
import { completeChat, resolveAiConfig, type AiUserPart } from "@/lib/ai-client";
import { extractJson } from "@/lib/insights";
import { isLesMimeType, LES_MAX_BYTES, sanitizeLesFilename } from "@/lib/les-files";
import { normalizeLesParseResult } from "@/lib/les-parse";
import { uploadLesFile, type LesFileUploadFields } from "@/lib/les-storage";
import type { LESParseResult } from "@/types/federal";

export const runtime = "nodejs";

const ANTHROPIC_MODEL = "claude-sonnet-4-6";

const SYSTEM_PROMPT = `You are a document-extraction assistant. You will be given a U.S. federal employee Leave & Earnings Statement (LES). Extract the requested fields.

Respond with STRICT JSON only (no markdown, no code fences) matching exactly:
{
  "grossPay": number | null,
  "ytdEarnings": number | null,
  "tspContribution": number | null,
  "tspContributionType": "percent" | "dollar" | null,
  "fegliDeduction": number | null,
  "payPeriod": string | null,
  "annualSalary": number | null,
  "scd": string | null,
  "retirementSystem": "FERS" | "CSRS" | "FERS-RAE" | null,
  "tspTaxType": "traditional" | "roth" | "split" | null,
  "tspTraditionalPercent": number | null,
  "fegliEnrollment": "none" | "basic" | "basic-a" | "basic-b" | "basic-c" | null,
  "fegliOptionBMultiple": number | null,
  "fehb": boolean | null,
  "hsa": boolean | null,
  "confidence": "high" | "medium" | "low"
}

Rules:
- grossPay is gross pay for the pay period, in dollars.
- ytdEarnings is year-to-date earnings, in dollars. Do not copy YTD into annualSalary.
- annualSalary is the annual base or adjusted base pay rate shown on the statement, in dollars. If only a pay-period gross is shown, use null.
- tspContribution is the employee TSP contribution. tspContributionType is "percent" or "dollar" (per pay period). Use null when you cannot tell.
- tspTaxType is "traditional", "roth", or "split" when the statement shows Traditional TSP, Roth TSP, or both. tspTraditionalPercent is 0-100 and only when both Traditional and Roth amounts are shown (Traditional / (Traditional + Roth) × 100). Otherwise null.
- scd is the Service Computation Date as YYYY-MM-DD, not the pay-period start. Use null if it is missing or not a date.
- retirementSystem is only "FERS", "CSRS", or "FERS-RAE". If the statement says FERS-FRAE or anything else, use null.
- fegliDeduction is the FEGLI premium for the pay period, in dollars.
- fegliEnrollment: "basic-b" when Option B is shown, "basic-a" for Option A, "basic-c" for Option C, "basic" for Basic only, "none" when FEGLI is waived. fegliOptionBMultiple is 1-5 when Option B multiples are shown, otherwise null.
- fehb is true when an FEHB or health-benefits deduction appears, false when the statement clearly shows no FEHB, null when it isn't mentioned.
- hsa is true when an HSA deduction appears, false when clearly none, null when it isn't mentioned.
- payPeriod is "biweekly", "monthly", or the pay-period dates shown.
- Use null for any field you cannot find. Never invent values.`;

function mockResult(): LESParseResult {
  return {
    mock: true,
    grossPay: null,
    ytdEarnings: null,
    tspContribution: null,
    tspContributionType: null,
    fegliDeduction: null,
    payPeriod: null,
    annualSalary: null,
    scd: null,
    retirementSystem: null,
    tspTaxType: null,
    tspTraditionalPercent: null,
    fegliEnrollment: null,
    fegliOptionBMultiple: null,
    fehb: null,
    hsa: null,
    confidence: "low",
  };
}

function withFile(result: LESParseResult, file: LesFileUploadFields): LESParseResult {
  return { ...result, ...file };
}

function decodeBase64(input: string): Buffer {
  const match = /^data:[^;,]+;base64,([\s\S]*)$/i.exec(input.trim());
  return Buffer.from(match ? match[1] : input, "base64");
}

export async function POST(request: Request) {
  let bytes: Buffer | null = null;
  let mediaType: string | null = null;
  let filename = "les";

  const contentType = request.headers.get("content-type") || "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Missing file upload" }, { status: 400 });
      }
      if (file.size > LES_MAX_BYTES) {
        return NextResponse.json({ error: "File exceeds 10MB limit" }, { status: 413 });
      }
      mediaType = file.type || null;
      filename = file.name || filename;
      bytes = Buffer.from(await file.arrayBuffer());
    } else {
      const body = (await request.json()) as {
        fileBase64?: string;
        mediaType?: string;
        fileName?: string;
      };
      if (typeof body.fileBase64 === "string" && body.fileBase64.length > Math.ceil((LES_MAX_BYTES * 4) / 3) + 128) {
        return NextResponse.json({ error: "File exceeds 10MB limit" }, { status: 413 });
      }
      if (body.fileBase64) bytes = decodeBase64(body.fileBase64);
      mediaType = body.mediaType ?? null;
      if (typeof body.fileName === "string" && body.fileName.trim()) filename = body.fileName.trim();
    }
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!bytes || bytes.length === 0 || !mediaType) {
    return NextResponse.json(
      { error: "fileBase64 and mediaType are required" },
      { status: 400 }
    );
  }
  if (!isLesMimeType(mediaType)) {
    return NextResponse.json(
      { error: "Unsupported file type. Upload a PDF or image (JPEG/PNG/GIF/WebP)." },
      { status: 415 }
    );
  }
  if (bytes.length > LES_MAX_BYTES) {
    return NextResponse.json({ error: "File exceeds 10MB limit" }, { status: 413 });
  }

  const safeName = sanitizeLesFilename(filename, mediaType);
  const fileBase64 = bytes.toString("base64");
  const uploadPromise = uploadLesFile({ bytes, filename: safeName, mime: mediaType });

  const config = resolveAiConfig();
  if (config.provider === "none") {
    return NextResponse.json(withFile(mockResult(), await uploadPromise));
  }

  const filePart: AiUserPart =
    mediaType === "application/pdf"
      ? { type: "pdf", filename: safeName, dataBase64: fileBase64 }
      : { type: "image", mediaType, dataBase64: fileBase64 };

  try {
    const text = await completeChat({
      system: SYSTEM_PROMPT,
      user: [filePart, { type: "text", text: "Extract the LES fields. Respond with STRICT JSON only." }],
      maxTokens: 1500,
      temperature: 0,
      anthropicModel: ANTHROPIC_MODEL,
    });

    let parsed: unknown;
    try {
      parsed = extractJson(text);
    } catch {
      await uploadPromise.catch(() => undefined);
      return NextResponse.json(
        { error: "The LES could not be parsed. Please try again or enter values manually." },
        { status: 502 }
      );
    }

    const normalized = normalizeLesParseResult(parsed);
    if (!normalized) {
      await uploadPromise.catch(() => undefined);
      return NextResponse.json(
        { error: "The LES extraction was incomplete. Please enter values manually." },
        { status: 502 }
      );
    }

    const file = await uploadPromise;
    return NextResponse.json(withFile({ ...normalized, mock: false }, file));
  } catch (err) {
    console.error("LES parse API error:", err instanceof Error ? err.message : err);
    await uploadPromise.catch(() => undefined);
    return NextResponse.json(
      { error: "We couldn't read your LES right now. Please try again." },
      { status: 502 }
    );
  }
}
