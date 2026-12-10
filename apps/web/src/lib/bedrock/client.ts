import { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";

const defaultRegion = "us-east-1";
const defaultModelId = "us.amazon.nova-lite-v1:0";
const defaultEmbeddingModelId = "amazon.titan-embed-text-v2:0";

const globalForBedrock = globalThis as {
  bedrockClient?: BedrockRuntimeClient;
};

/** Returns the configured AWS region for Amazon Bedrock requests. */
export function getBedrockRegion() {
  return process.env.AWS_REGION?.trim() || defaultRegion;
}

/** Returns the configured Amazon Bedrock chat model ID. */
export function getBedrockModelId() {
  return process.env.BEDROCK_MODEL_ID?.trim() || defaultModelId;
}

/** Returns the configured Amazon Bedrock embedding model ID. */
export function getBedrockEmbeddingModelId() {
  return (
    process.env.BEDROCK_EMBEDDING_MODEL_ID?.trim() || defaultEmbeddingModelId
  );
}

/** Returns optional Bedrock Guardrail config when both ID and version are set. */
export function getBedrockGuardrailConfig() {
  const guardrailIdentifier = process.env.BEDROCK_GUARDRAIL_ID?.trim();
  const guardrailVersion = process.env.BEDROCK_GUARDRAIL_VERSION?.trim();
  if (!guardrailIdentifier || !guardrailVersion) return undefined;
  return { guardrailIdentifier, guardrailVersion };
}

/** Reports whether static AWS credentials are present in server environment variables. */
export function isBedrockConfigured() {
  return Boolean(
    process.env.AWS_ACCESS_KEY_ID?.trim() &&
      process.env.AWS_SECRET_ACCESS_KEY?.trim(),
  );
}

/** Returns a lazily initialized server-side BedrockRuntimeClient. */
export function getBedrockClient() {
  globalForBedrock.bedrockClient ??= new BedrockRuntimeClient({
    region: getBedrockRegion(),
  });
  return globalForBedrock.bedrockClient;
}
