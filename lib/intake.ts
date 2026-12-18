/**
 * Intake screen (before the calculator). `description` is the stored key for
 * Client Notes so existing submissions and session payloads keep working.
 *
 * Answers are written to sessionStorage and localStorage. A Clerk redirect
 * can drop the session copy; the local copy is the fallback.
 */

import { readEither, writeBoth, type StorePair } from "@/lib/persist";

export const INTAKE_STORAGE_KEY = "ub-intake";

export const REFERRAL_SOURCES = [
  "Email",
  "In-person referral",
  "Social media",
  "Co-worker",
  "Event",
] as const;

export type ReferralSource = (typeof REFERRAL_SOURCES)[number];

export type FillerType = "individual" | "advisor";

export interface IntakeInfo {
  filler: FillerType;
  name: string;
  phone: string;
  email: string;
  /** Client Notes. The key stays `description` for database compatibility. */
  description: string;
  referralSource: ReferralSource | "";
  referralEvent: string;
}

export function isReferralSource(value: unknown): value is ReferralSource {
  return typeof value === "string" && (REFERRAL_SOURCES as readonly string[]).includes(value);
}

/**
 * Apply a referral-source change. The event name is kept only while Event is
 * selected, and cleared as soon as another option (or none) is chosen.
 */
export function applyReferralSource(
  source: string,
  event: string
): { referralSource: ReferralSource | ""; referralEvent: string } {
  const referralSource = isReferralSource(source) ? source : "";
  return {
    referralSource,
    referralEvent: referralSource === "Event" ? event : "",
  };
}

export function referralSummary(source: ReferralSource | "", event: string): string {
  if (!source) return "";
  if (source === "Event") {
    const name = event.trim();
    return name ? `Event — ${name}` : "Event";
  }
  return source;
}

export function normalizeIntake(raw: unknown): IntakeInfo | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Partial<IntakeInfo>;
  if (record.filler !== "individual" && record.filler !== "advisor") return null;
  const referral = applyReferralSource(
    typeof record.referralSource === "string" ? record.referralSource : "",
    typeof record.referralEvent === "string" ? record.referralEvent : ""
  );
  return {
    filler: record.filler,
    name: typeof record.name === "string" ? record.name : "",
    phone: typeof record.phone === "string" ? record.phone : "",
    email: typeof record.email === "string" ? record.email : "",
    description: typeof record.description === "string" ? record.description : "",
    referralSource: referral.referralSource,
    referralEvent: referral.referralEvent,
  };
}

export function saveIntake(intake: IntakeInfo, stores?: StorePair): void {
  writeBoth(INTAKE_STORAGE_KEY, JSON.stringify(intake), stores);
}

export function loadIntake(stores?: StorePair): IntakeInfo | null {
  const raw = readEither(INTAKE_STORAGE_KEY, stores);
  if (!raw) return null;
  try {
    return normalizeIntake(JSON.parse(raw));
  } catch {
    return null;
  }
}
