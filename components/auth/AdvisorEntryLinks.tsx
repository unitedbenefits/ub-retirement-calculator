import Link from "next/link";

/** Advisor Sign In / Sign Up entry points. Safe to render with or without Clerk. */
export default function AdvisorEntryLinks({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="Advisor account" className={`flex flex-wrap items-center gap-2 ${className}`}>
      <Link href="/advisor/sign-in" className="btn-secondary !min-h-0 !px-3 !py-2 text-sm">
        Advisor Sign In
      </Link>
      <Link href="/advisor/sign-up" className="btn-primary !min-h-0 !px-3 !py-2 text-sm">
        Advisor Sign Up
      </Link>
    </nav>
  );
}
