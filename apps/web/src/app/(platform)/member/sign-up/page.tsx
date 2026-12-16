import type { Metadata } from "next";

import { MAIN_CONTENT_ID } from "@skateshop/ui/components/skip-nav";
import { redirect } from "next/navigation";

import { LandingHeader } from "@/components/landing/landing-header";
import { getCognitoMember } from "@/lib/cognito";

import { SignUpForm } from "./sign-up-form";

export const instant = false;

export const metadata: Metadata = {
  title: "Create Member Account",
  description: "Create a RichMart & Rich Logistics member account.",
};

export default async function MemberSignUpPage() {
  const member = await getCognitoMember();
  if (member) {
    redirect("/member/orders");
  }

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
            Create your account
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Track your RichMart orders and Rich Logistics parcels in one place.
          </p>
          <SignUpForm />
        </div>
      </main>
    </div>
  );
}
