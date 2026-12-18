import Link from "next/link";

export default function AuthUnavailable({ mode }: { mode: "sign-in" | "sign-up" }) {
  const title = mode === "sign-up" ? "Sign-up isn’t available" : "Sign-in isn’t available";
  return (
    <div className="mx-auto max-w-lg">
      <div className="card">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-gray-600">
          Account sign-in isn’t configured in this environment. You can keep using the calculator
          without an account — your answers stay in this browser.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/login" className="btn-primary">
            Back to the start
          </Link>
          <Link href="/calculator" className="btn-secondary">
            Continue the calculator
          </Link>
        </div>
      </div>
    </div>
  );
}
