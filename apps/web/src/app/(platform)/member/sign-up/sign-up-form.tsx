"use client";

import { Button } from "@skateshop/ui/components/button";
import { Input } from "@skateshop/ui/components/input";
import Link from "next/link";
import { useActionState, useState } from "react";

import {
  confirmMemberAction,
  type MemberAuthState,
  resendCodeAction,
  signUpMemberAction,
} from "../actions";

const initialState: MemberAuthState = {};

export function SignUpForm() {
  const [signUpState, signUpDispatch, signUpPending] = useActionState(
    signUpMemberAction,
    initialState,
  );
  const [confirmState, confirmDispatch, confirmPending] = useActionState(
    confirmMemberAction,
    initialState,
  );
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const needsConfirmation =
    signUpState.needsConfirmation || confirmState.needsConfirmation;
  const email = confirmState.email ?? signUpState.email ?? "";

  if (needsConfirmation && email) {
    return (
      <form action={confirmDispatch} className="mt-6 space-y-4">
        <input type="hidden" name="email" value={email} />
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-foreground">
          {signUpState.info ??
            `Enter the 6-digit verification code sent to ${email}.`}
        </p>
        <div>
          <label htmlFor="code" className="text-sm font-medium">
            Verification code
          </label>
          <Input
            id="code"
            name="code"
            required
            autoComplete="one-time-code"
            placeholder="123456"
            className="mt-1.5 font-mono"
          />
        </div>
        {confirmState.error ? (
          <p className="text-sm text-destructive">{confirmState.error}</p>
        ) : null}
        {resendMessage ? (
          <p className="text-sm text-muted-foreground">{resendMessage}</p>
        ) : null}
        <Button type="submit" disabled={confirmPending} className="w-full">
          {confirmPending ? "Verifying…" : "Verify and continue"}
        </Button>
        <button
          type="button"
          onClick={async () => {
            setResendMessage(await resendCodeAction(email));
          }}
          className="w-full text-center text-xs text-muted-foreground underline hover:text-foreground"
        >
          Resend verification code
        </button>
      </form>
    );
  }

  return (
    <form action={signUpDispatch} className="mt-6 space-y-4">
      <div>
        <label htmlFor="name" className="text-sm font-medium">
          Full name
        </label>
        <Input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          placeholder="Alex Mercer"
          className="mt-1.5"
        />
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="mt-1.5"
        />
      </div>
      <div>
        <label htmlFor="password" className="text-sm font-medium">
          Password
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className="mt-1.5"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Minimum 8 characters with uppercase, lowercase, number, and symbol.
        </p>
      </div>
      {signUpState.error ? (
        <p className="text-sm text-destructive">{signUpState.error}</p>
      ) : null}
      <Button type="submit" disabled={signUpPending} className="w-full">
        {signUpPending ? "Creating account…" : "Create member account"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/member/sign-in"
          className="font-medium text-foreground underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
