import {
  CognitoIdentityProviderClient,
  ConfirmSignUpCommand,
  GetUserCommand,
  GlobalSignOutCommand,
  InitiateAuthCommand,
  ResendConfirmationCodeCommand,
  SignUpCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import { cookies } from "next/headers";
import { createHmac } from "node:crypto";

const sessionCookieName = "richlogistics_cognito_token";

export interface CognitoMember {
  sub: string;
  email: string;
  name: string | null;
}

const globalForCognito = globalThis as {
  cognitoClient?: CognitoIdentityProviderClient;
};

/** Returns whether Amazon Cognito environment variables are configured. */
export function isCognitoConfigured(): boolean {
  return Boolean(
    process.env.COGNITO_USER_POOL_ID?.trim() &&
      process.env.COGNITO_CLIENT_ID?.trim(),
  );
}

function getCognitoConfig() {
  const region =
    process.env.COGNITO_REGION?.trim() ||
    process.env.AWS_REGION?.trim() ||
    "ap-southeast-2";
  const clientId = process.env.COGNITO_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.COGNITO_CLIENT_SECRET?.trim() || undefined;
  return { region, clientId, clientSecret };
}

function getCognitoClient() {
  const { region } = getCognitoConfig();
  globalForCognito.cognitoClient ??= new CognitoIdentityProviderClient({
    region,
  });
  return globalForCognito.cognitoClient;
}

function computeSecretHash(username: string): string | undefined {
  const { clientId, clientSecret } = getCognitoConfig();
  if (!clientSecret) return undefined;
  return createHmac("sha256", clientSecret)
    .update(`${username}${clientId}`)
    .digest("base64");
}

/** Registers a new member account in Amazon Cognito. */
export async function cognitoSignUp(input: {
  email: string;
  password: string;
  name?: string;
}) {
  const { clientId } = getCognitoConfig();
  const username = input.email.trim().toLowerCase();
  const userAttributes = [{ Name: "email", Value: username }];
  if (input.name?.trim()) {
    userAttributes.push({ Name: "name", Value: input.name.trim() });
  }

  return getCognitoClient().send(
    new SignUpCommand({
      ClientId: clientId,
      Username: username,
      Password: input.password,
      SecretHash: computeSecretHash(username),
      UserAttributes: userAttributes,
    }),
  );
}

/** Confirms a member's email address with the 6-digit Cognito verification code. */
export async function cognitoConfirmSignUp(input: {
  email: string;
  code: string;
}) {
  const { clientId } = getCognitoConfig();
  const username = input.email.trim().toLowerCase();

  return getCognitoClient().send(
    new ConfirmSignUpCommand({
      ClientId: clientId,
      Username: username,
      ConfirmationCode: input.code.trim(),
      SecretHash: computeSecretHash(username),
    }),
  );
}

/** Resends the Cognito email verification code. */
export async function cognitoResendCode(email: string) {
  const { clientId } = getCognitoConfig();
  const username = email.trim().toLowerCase();

  return getCognitoClient().send(
    new ResendConfirmationCodeCommand({
      ClientId: clientId,
      Username: username,
      SecretHash: computeSecretHash(username),
    }),
  );
}

/** Signs a member in with email and password via Cognito USER_PASSWORD_AUTH. */
export async function cognitoSignIn(input: {
  email: string;
  password: string;
}) {
  const { clientId } = getCognitoConfig();
  const username = input.email.trim().toLowerCase();
  const secretHash = computeSecretHash(username);

  const response = await getCognitoClient().send(
    new InitiateAuthCommand({
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: clientId,
      AuthParameters: {
        USERNAME: username,
        PASSWORD: input.password,
        ...(secretHash ? { SECRET_HASH: secretHash } : {}),
      },
    }),
  );

  const accessToken = response.AuthenticationResult?.AccessToken;
  const expiresIn = response.AuthenticationResult?.ExpiresIn ?? 3600;
  if (!accessToken) {
    throw new Error("Sign in did not return an access token.");
  }

  return { accessToken, expiresIn };
}

/** Persists the Cognito access token in an HttpOnly session cookie. */
export async function setCognitoSessionCookie(
  accessToken: string,
  maxAgeSeconds: number,
) {
  const cookieStore = await cookies();
  cookieStore.set(sessionCookieName, accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

/** Revokes the Cognito session if possible and clears the session cookie. */
export async function clearCognitoSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;
  if (token && isCognitoConfigured()) {
    try {
      await getCognitoClient().send(
        new GlobalSignOutCommand({ AccessToken: token }),
      );
    } catch {
      // Clear the local cookie even if the remote token is already expired.
    }
  }
  cookieStore.delete(sessionCookieName);
}

/** Returns the currently signed-in Cognito member verified against AWS, or null. */
export async function getCognitoMember(): Promise<CognitoMember | null> {
  if (!isCognitoConfigured()) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;
  if (!token) return null;

  try {
    const user = await getCognitoClient().send(
      new GetUserCommand({ AccessToken: token }),
    );
    const attrs = new Map(
      (user.UserAttributes ?? [])
        .filter((attr): attr is { Name: string; Value: string } =>
          Boolean(attr.Name && attr.Value),
        )
        .map((attr) => [attr.Name, attr.Value]),
    );
    const email = attrs.get("email");
    const sub = attrs.get("sub") ?? user.Username;
    if (!email || !sub) return null;
    return { sub, email, name: attrs.get("name") ?? null };
  } catch {
    return null;
  }
}
