import type { Metadata } from "next";

import { redirect } from "next/navigation";

import { getCognitoMember } from "@/lib/cognito";

import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = {
  title: "Member Sign In",
  description: "Sign in with your RichMart & Rich Logistics member account.",
};

export default async function LogisticsSignInPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; verified?: string }>;
}) {
  const member = await getCognitoMember();
  if (member) {
    redirect("/member/shipments");
  }

  const { email, verified } = await searchParams;

  return (
    <main className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-2xl border bg-card p-6 sm:p-8">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Amazon Cognito Member Access
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          Sign in to Rich Logistics
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Use your shared RichMart &amp; Rich Logistics account to see all your
          parcels in one place.
        </p>
        <SignInForm defaultEmail={email?.trim()} verified={verified === "1"} />
      </div>
    </main>
  );
}
