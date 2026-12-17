/**
 * Shared profile lines for on-screen summaries and PDF reports.
 */

import type { IntakeInfo } from "@/lib/intake";
import { referralSummary } from "@/lib/intake";
import { maritalStatusLabel } from "@/lib/marital";
import { allocationRows, formatShare, sumAllocation } from "@/lib/tsp-funds";
import { unionDisplayLabel } from "@/lib/unions";
import { usd } from "@/lib/format";
import type { FederalProfile, TSPProfile } from "@/types/federal";

export interface ProfileFact {
  label: string;
  value: string;
}

export function profileFacts(
  federal: FederalProfile,
  tsp: TSPProfile,
  intake: IntakeInfo | null
): ProfileFact[] {
  const facts: ProfileFact[] = [
    { label: "Marital status", value: maritalStatusLabel(federal.maritalStatus) },
    { label: "Union affiliation", value: unionDisplayLabel(federal.union, federal.unionOther) },
  ];

  const heard = intake ? referralSummary(intake.referralSource, intake.referralEvent) : "";
  if (heard) facts.push({ label: "How did you hear about us", value: heard });

  const notes = intake?.description.trim() ?? "";
  if (notes) facts.push({ label: "Client Notes", value: notes });

  const rows = allocationRows(tsp.allocationAmounts).filter((row) => row.amount > 0);
  for (const row of rows) {
    facts.push({
      label: `TSP ${row.label}`,
      value: `${usd(row.amount)} (${formatShare(row.share)})`,
    });
  }
  if (rows.length > 0) {
    facts.push({
      label: "TSP allocation total",
      value: `${usd(sumAllocation(tsp.allocationAmounts))} (100%)`,
    });
  }

  return facts;
}
