"use client";

import { useEffect, useState } from "react";
import { loadIntake, type IntakeInfo } from "@/lib/intake";
import { profileFacts } from "@/lib/profile-facts";
import type { WizardState } from "@/components/wizard-state";

/** Marital status, union, client notes, referral, and TSP dollar allocation. */
export default function ProfileFacts({ state }: { state: WizardState }) {
  const [intake, setIntake] = useState<IntakeInfo | null>(null);
  useEffect(() => {
    setIntake(loadIntake());
  }, []);

  const facts = profileFacts(state.federal, state.tsp, intake);

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
      <h3 className="text-sm font-semibold text-gray-700">Profile summary</h3>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt className="text-sm text-gray-500">{fact.label}</dt>
            <dd className="font-semibold text-navy whitespace-pre-wrap">{fact.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
