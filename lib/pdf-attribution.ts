/**
 * Cover-line copy for the Mini and Full report PDFs.
 * An unassigned advisor (blank or "Not sure / Assign me one") is omitted
 * so the sentence never has an empty "by" clause.
 */

import { formatDateLong } from "@/lib/format";

export const UNASSIGNED_ADVISOR = "Not sure / Assign me one";

export interface LabeledValue {
  label: string;
  value: string;
}

/** Advisor name when one is actually attached, otherwise null. */
export function assignedAdvisorName(advisorName: string | null | undefined): string | null {
  const name = collapseSpace(advisorName);
  if (!name) return null;
  if (name.toLowerCase() === UNASSIGNED_ADVISOR.toLowerCase()) return null;
  return name;
}

/** Name for the "Prepared for" clause. Falls back when intake has no name. */
export function displayUserName(userName: string | null | undefined): string {
  return collapseSpace(userName) || "you";
}

/**
 * "Prepared for Jane Doe, by Sam, on December 17, 2026"
 * or, with no advisor, "Prepared for Jane Doe on December 17, 2026".
 */
export function preparedForLine(input: {
  userName?: string | null;
  advisorName?: string | null;
  date: string;
}): string {
  const user = displayUserName(input.userName);
  const advisor = assignedAdvisorName(input.advisorName);
  const date = collapseSpace(input.date);
  if (advisor) return `Prepared for ${user}, by ${advisor}, on ${date}`;
  return `Prepared for ${user} on ${date}`;
}

export function formatReportDate(date: Date = new Date()): string {
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/** ISO dates become "June 15, 2031". Anything else is returned unchanged. */
export function displayIsoDate(value: string | null | undefined): string {
  if (!value) return "";
  const formatted = formatDateLong(value.slice(0, 10));
  return formatted || value;
}

/** Profile lines vs TSP dollar-allocation lines (labels start with "TSP "). */
export function splitProfileFacts(facts: LabeledValue[]): {
  profile: LabeledValue[];
  allocation: LabeledValue[];
} {
  const profile: LabeledValue[] = [];
  const allocation: LabeledValue[] = [];
  for (const fact of facts) {
    if (fact.label.startsWith("TSP ")) allocation.push(fact);
    else profile.push(fact);
  }
  return { profile, allocation };
}

function collapseSpace(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}
