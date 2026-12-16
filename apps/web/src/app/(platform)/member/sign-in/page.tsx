import type { Metadata } from "next";

import { MAIN_CONTENT_ID } from "@skateshop/ui/components/skip-nav";
import { redirect } from "next/navigation";

import { LandingHeader } from "@/components/landing/landing-header";
import { getCognitoMember } from "@/lib/cognito";

import { SignInForm } from "./sign-in-form";

export const instant = false;

export const metadata: Metadata = {
  title: "Member Sign In",
  description: "Sign in to your RichMart & Rich Logistics member account.",
};

export default async function MemberSignInPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; verified?: string }>;
}) {
  const member = await getCognitoMember();
  if (member) {
    redirect("/member/orders");
  }

  const { email, verified } = await searchParams;

  return (
    <div className="min-h-dvh bg-background">
      <LandingHeader />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto max-w-md px-4 py-14 sm:px-6"
      >
        <div className="rounded-2xl border bg-card p-6 sm:p-8">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Amazon Cognito Member Access
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Sign in to RichMart
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Use one account across RichMart and Rich Logistics to view your
            orders and live shipments.
          </p>
          <SignInForm
            defaultEmail={email?.trim()}
            verified={verified === "1"}
          />
        </div>
      </main>
    </div>
  );
}
