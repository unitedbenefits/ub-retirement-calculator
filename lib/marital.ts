/**
 * Marital-status helpers.
 *
 * Divorced is its own status. It is not married: current-spouse income and a
 * current-spouse FERS survivor annuity election apply only when the status
 * is "married". A divorce decree can assign a former-spouse survivor benefit,
 * but this calculator does not assume one.
 */

import type { MaritalStatus } from "@/types/federal";

export const MARITAL_OPTIONS: { value: MaritalStatus; label: string }[] = [
  { value: "single", label: "Single" },
  { value: "married", label: "Married" },
  { value: "divorced", label: "Divorced" },
];

export function normalizeMaritalStatus(value: unknown): MaritalStatus {
  if (value === "single" || value === "married" || value === "divorced") return value;
  return "single";
}

export function maritalStatusLabel(status: MaritalStatus | null | undefined): string {
  return MARITAL_OPTIONS.find((option) => option.value === status)?.label ?? "Not provided";
}

/**
 * True only for a current spouse. Survivor-annuity and spousal-income
 * calculations must use this so a divorced participant is not treated as married.
 */
export function includesCurrentSpouseBenefits(
  status: MaritalStatus | null | undefined
): boolean {
  return status === "married";
}
