import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { ADVISOR_SIGNUP_COOKIE } from "@/lib/advisor-claim";
import { isClerkConfigured } from "@/lib/clerk-config";

/**
 * Clerk session middleware. When the publishable key or secret key is
 * missing, every route stays open and Clerk is not initialized — the
 * calculator keeps working for anonymous visitors.
 *
 * No route is protected. Individuals can use the calculator signed out.
 * Advisor sign-up drops a short-lived cookie so the claim route can tag
 * that account as an advisor after they finish.
 */

const clerk = clerkMiddleware();

function applyAdvisorSignupCookie(request: NextRequest, response: NextResponse): NextResponse {
  if (request.nextUrl.pathname.startsWith("/advisor/sign-up")) {
    response.cookies.set({
      name: ADVISOR_SIGNUP_COOKIE,
      value: "1",
      path: "/",
      maxAge: 60 * 60 * 24,
      sameSite: "lax",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
    });
  }
  return response;
}

function asNextResponse(result: Response | null | undefined | void): NextResponse {
  if (!result) return NextResponse.next();
  if (result instanceof NextResponse) return result;
  return new NextResponse(result.body, {
    status: result.status,
    statusText: result.statusText,
    headers: result.headers,
  });
}

export default async function middleware(request: NextRequest, event: NextFetchEvent) {
  if (!isClerkConfigured()) {
    return applyAdvisorSignupCookie(request, NextResponse.next());
  }
  const result = await Promise.resolve(clerk(request, event));
  return applyAdvisorSignupCookie(request, asNextResponse(result));
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
