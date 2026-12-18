import type { Metadata } from "next";
import { Playfair_Display, Open_Sans } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import AppShell from "@/components/AppShell";
import { clerkPublishableKey, isClerkConfigured } from "@/lib/clerk-config";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

const openSans = Open_Sans({
  subsets: ["latin"],
  variable: "--font-opensans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Retirement Calculator | United Benefits",
  description:
    "See if you're on track for retirement with the United Benefits Retirement Readiness Calculator — a free 5-step educational tool.",
  icons: { icon: "/favicon.png" },
  openGraph: {
    title: "Retirement Calculator | United Benefits",
    description:
      "See if you're on track for retirement with the United Benefits Retirement Readiness Calculator.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const publishableKey = clerkPublishableKey();
  const clerkEnabled = Boolean(publishableKey && isClerkConfigured());

  const tree = (
    <html lang="en" className={`${playfair.variable} ${openSans.variable}`}>
      <body className="flex min-h-screen flex-col">
        <AppShell clerkEnabled={clerkEnabled}>{children}</AppShell>
      </body>
    </html>
  );

  if (!clerkEnabled || !publishableKey) return tree;

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/calculator"
      signUpFallbackRedirectUrl="/calculator"
      afterSignOutUrl="/login"
    >
      {tree}
    </ClerkProvider>
  );
}
