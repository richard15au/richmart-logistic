"use client";

import { Button } from "@skateshop/ui/components/button";
import { Input } from "@skateshop/ui/components/input";
import Link from "next/link";
import { useActionState, useState } from "react";

import {
  confirmMemberAction,
  type MemberAuthState,
  resendCodeAction,
  signInMemberAction,
} from "../actions";

const initialState: MemberAuthState = {};

export function SignInForm({
  defaultEmail,
  verified,
}: {
  defaultEmail?: string;
  verified?: boolean;
}) {
  const [state, signInDispatch, signInPending] = useActionState(
    signInMemberAction,
    initialState,
  );
  const [confirmState, confirmDispatch, confirmPending] = useActionState(
    confirmMemberAction,
    initialState,
  );
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const needsConfirmation =
    state.needsConfirmation || confirmState.needsConfirmation;
  const emailForConfirm =
    confirmState.email ?? state.email ?? defaultEmail ?? "";

  if (needsConfirmation && emailForConfirm) {
    return (
      <form action={confirmDispatch} className="mt-6 space-y-4">
        <input type="hidden" name="email" value={emailForConfirm} />
        <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
          Enter the 6-digit verification code sent to{" "}
          <strong className="text-foreground">{emailForConfirm}</strong>.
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
          {confirmPending ? "Verifying…" : "Verify email"}
        </Button>
        <button
          type="button"
          onClick={async () => {
            setResendMessage(await resendCodeAction(emailForConfirm));
          }}
          className="w-full text-center text-xs text-muted-foreground underline hover:text-foreground"
        >
          Resend verification code
        </button>
      </form>
    );
  }

  return (
    <form action={signInDispatch} className="mt-6 space-y-4">
      {verified ? (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-foreground">
          Email verified! Sign in with your password below.
        </p>
      ) : null}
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
          defaultValue={defaultEmail}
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
          autoComplete="current-password"
          className="mt-1.5"
        />
      </div>
      {state.error ? (
        <p className="text-sm text-destructive">{state.error}</p>
      ) : null}
      <Button type="submit" disabled={signInPending} className="w-full">
        {signInPending ? "Signing in…" : "Sign in"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        New to RichMart?{" "}
        <Link
          href="/member/sign-up"
          className="font-medium text-foreground underline"
        >
          Create a member account
        </Link>
      </p>
    </form>
  );
}
