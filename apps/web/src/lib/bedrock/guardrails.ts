import { getBedrockGuardrailConfig } from "./client.ts";

const cardNumberPattern = /\b(?:\d[ -]*?){13,19}\b/g;

/** Fallback message shown when an Amazon Bedrock Guardrail intervenes. */
export const guardrailBlockedMessage =
  "I can only help with RichMart shopping, order status, and Rich Logistics shipping questions. Please rephrase your request without sensitive personal information.";

/** Reports whether Bedrock stopped generation due to a guardrail intervention. */
export function isGuardrailIntervention(stopReason?: string) {
  return stopReason === "guardrail_intervened";
}

/** Reports whether a Bedrock Guardrail is configured in server environment variables. */
export function isGuardrailEnabled() {
  return Boolean(getBedrockGuardrailConfig());
}

/** Redacts potential payment card numbers before persisting chat text. */
export function sanitizeTextForStorage(text: string) {
  return text.replaceAll(cardNumberPattern, "[REDACTED-NUMBER]");
}
