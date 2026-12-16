import type { Metadata } from "next";

import { redirect } from "next/navigation";

import { getCognitoMember } from "@/lib/cognito";

import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = {
  title: "Create Member Account",
  description: "Create a shared RichMart & Rich Logistics member account.",
};

export default async function LogisticsSignUpPage() {
  const member = await getCognitoMember();
  if (member) {
    redirect("/member/shipments");
  }

  return (
    <main className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-2xl border bg-card p-6 sm:p-8">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Amazon Cognito Member Access
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          Create your account
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          One member account works across both RichMart and Rich Logistics.
        </p>
        <SignUpForm />
      </div>
    </main>
  );
}
