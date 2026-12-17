/**
 * Union affiliation options.
 *
 * The 15 entries in FEDERAL_UNIONS are the largest US unions whose members
 * are primarily federal or postal employees, ordered from largest to smaller.
 * Counts below are national DOL LM-2 membership (or the union's own published
 * count) from 2024–2026 filings, not bargaining-unit coverage:
 *
 * - NALC 298,601 (year ending Mar 31, 2026)
 * - AFGE 225,355 (year ending Dec 31, 2025)
 * - APWU 204,739 (year ending Dec 31, 2025)
 * - NRLCA — rural letter carriers; consistently grouped with the large postal
 *   unions, on the order of 100,000 members
 * - NPMHU 124,592 reported members at Dec 31, 2024, of which 41,614 were
 *   regular bargaining-unit members (a LIUNA division — LIUNA is not listed
 *   again as a separate parent union)
 * - NTEU 105,804 (year ending Sep 30, 2025)
 * - IFPTE 64,816 (year ending Mar 31, 2026; includes non-federal locals)
 * - NAGE 42,166 (year ending Aug 31, 2025)
 * - NATCA 20,321 (calendar 2025)
 * - AFSA about 12,000 (Sep 2025; about 17,000 in Dec 2024)
 * - NFFE 9,715 dues-paying members (calendar 2025)
 * - PASS 4,623 members, representing about 11,000 FAA employees (2025)
 * - POPA, NWSEO, and NAAE are smaller exclusive federal representatives and
 *   complete the 15. Parent organizations whose membership is mostly
 *   non-federal (FOP, AFSCME national, LIUNA national) are not ranked here.
 *
 * AFSCME stays as a legacy code so a session saved under the previous
 * dropdown still loads.
 */

import type { UnionAffiliation } from "@/types/federal";

export interface UnionOption {
  value: UnionAffiliation;
  acronym: string;
  name: string;
  label: string;
}

function union(acronym: UnionAffiliation, name: string): UnionOption {
  return { value: acronym, acronym, name, label: `${acronym} — ${name}` };
}

export const FEDERAL_UNIONS: UnionOption[] = [
  union("NALC", "National Association of Letter Carriers"),
  union("AFGE", "American Federation of Government Employees"),
  union("APWU", "American Postal Workers Union"),
  union("NRLCA", "National Rural Letter Carriers' Association"),
  union("NPMHU", "National Postal Mail Handlers Union (LIUNA)"),
  union("NTEU", "National Treasury Employees Union"),
  union("IFPTE", "International Federation of Professional and Technical Engineers"),
  union("NAGE", "National Association of Government Employees"),
  union("NATCA", "National Air Traffic Controllers Association"),
  union("AFSA", "American Foreign Service Association"),
  union("NFFE", "National Federation of Federal Employees"),
  union("PASS", "Professional Aviation Safety Specialists"),
  union("POPA", "Patent Office Professional Association"),
  union("NWSEO", "National Weather Service Employees Organization"),
  union("NAAE", "National Association of Agriculture Employees"),
];

const NONE: UnionOption = {
  value: "None",
  acronym: "None",
  name: "No union affiliation",
  label: "None",
};

const OTHER: UnionOption = {
  value: "Other",
  acronym: "Other",
  name: "Another union",
  label: "Other",
};

/** Legacy option kept out of the primary dropdown unless it is already selected. */
export const LEGACY_UNIONS: UnionOption[] = [
  union("AFSCME", "American Federation of State, County and Municipal Employees"),
];

/** None, the 15 largest federal/postal unions, then Other. */
export const UNION_OPTIONS: UnionOption[] = [NONE, ...FEDERAL_UNIONS, OTHER];

const ALL_UNIONS: UnionOption[] = [...UNION_OPTIONS, ...LEGACY_UNIONS];

export function isUnionAffiliation(value: unknown): value is UnionAffiliation {
  return typeof value === "string" && ALL_UNIONS.some((option) => option.value === value);
}

export function normalizeUnion(value: unknown): UnionAffiliation {
  return isUnionAffiliation(value) ? value : "None";
}

export function unionOptionsFor(current: UnionAffiliation): UnionOption[] {
  if (UNION_OPTIONS.some((option) => option.value === current)) return UNION_OPTIONS;
  const legacy = LEGACY_UNIONS.find((option) => option.value === current);
  return legacy ? [...UNION_OPTIONS, legacy] : UNION_OPTIONS;
}

export function unionDisplayLabel(unionCode: UnionAffiliation, unionOther: string): string {
  if (unionCode === "Other") {
    const name = unionOther.trim();
    return name ? `Other — ${name}` : "Other";
  }
  return ALL_UNIONS.find((option) => option.value === unionCode)?.label ?? unionCode;
}
