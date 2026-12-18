"use client";

import { UserButton } from "@clerk/nextjs";

export default function AdvisorSessionBar({ name }: { name: string }) {
  return (
    <div className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-navy/10 bg-navy/5 px-3 py-2 text-sm text-navy">
      <p>
        Signed in as <span className="font-semibold">{name}</span>
      </p>
      <UserButton afterSignOutUrl="/login" />
    </div>
  );
}
