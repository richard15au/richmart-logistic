"use server";

import { redirect } from "next/navigation";

import {
  clearCognitoSession,
  cognitoConfirmSignUp,
  cognitoResendCode,
  cognitoSignIn,
  cognitoSignUp,
  isCognitoConfigured,
  setCognitoSessionCookie,
} from "@/lib/cognito";

export interface MemberAuthState {
  error?: string;
  info?: string;
  needsConfirmation?: boolean;
  email?: string;
}

function getField(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function formatCognitoError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "Authentication request failed. Please try again.";
}

export async function signInMemberAction(
  _prev: MemberAuthState,
  formData: FormData,
): Promise<MemberAuthState> {
  if (!isCognitoConfigured()) {
    return { error: "Amazon Cognito is not configured in this environment." };
  }

  const email = getField(formData, "email").toLowerCase();
  const password = getField(formData, "password");
  if (!email || !password) {
    return { error: "Please enter both your email and password." };
  }

  try {
    const { accessToken, expiresIn } = await cognitoSignIn({ email, password });
    await setCognitoSessionCookie(accessToken, expiresIn);
  } catch (error) {
    const message = formatCognitoError(error);
    if (message.toLowerCase().includes("not confirmed")) {
      return {
        error: "Your email is not verified yet. Enter your verification code.",
        needsConfirmation: true,
        email,
      };
    }
    return { error: message };
  }

  redirect("/member/shipments");
}

export async function signUpMemberAction(
  _prev: MemberAuthState,
  formData: FormData,
): Promise<MemberAuthState> {
  if (!isCognitoConfigured()) {
    return { error: "Amazon Cognito is not configured in this environment." };
  }

  const name = getField(formData, "name");
  const email = getField(formData, "email").toLowerCase();
  const password = getField(formData, "password");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  try {
    const result = await cognitoSignUp({ email, password, name });
    if (result.UserConfirmed) {
      const { accessToken, expiresIn } = await cognitoSignIn({
        email,
        password,
      });
      await setCognitoSessionCookie(accessToken, expiresIn);
    } else {
      return {
        needsConfirmation: true,
        email,
        info: `We sent a 6-digit verification code to ${email}. Enter it below to activate your account.`,
      };
    }
  } catch (error) {
    return { error: formatCognitoError(error) };
  }

  redirect("/member/shipments");
}

export async function confirmMemberAction(
  _prev: MemberAuthState,
  formData: FormData,
): Promise<MemberAuthState> {
  const email = getField(formData, "email").toLowerCase();
  const code = getField(formData, "code");
  if (!email || !code) {
    return {
      error: "Please enter the 6-digit verification code from your email.",
      needsConfirmation: true,
      email,
    };
  }

  try {
    await cognitoConfirmSignUp({ email, code });
  } catch (error) {
    return {
      error: formatCognitoError(error),
      needsConfirmation: true,
      email,
    };
  }

  redirect(`/member/sign-in?verified=1&email=${encodeURIComponent(email)}`);
}

export async function resendCodeAction(email: string): Promise<string> {
  try {
    await cognitoResendCode(email);
    return `A new verification code was sent to ${email}.`;
  } catch (error) {
    return formatCognitoError(error);
  }
}

export async function signOutMemberAction() {
  await clearCognitoSession();
  redirect("/");
}
