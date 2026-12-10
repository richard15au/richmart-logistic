import {
  type ConversationRole,
  ConverseStreamCommand,
  type Message,
} from "@aws-sdk/client-bedrock-runtime";

import {
  getBedrockClient,
  getBedrockGuardrailConfig,
  getBedrockModelId,
} from "./client.ts";
import { richMartSystemPrompt } from "./system-prompt.ts";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export type BedrockStreamChunk =
  | { type: "delta"; text: string }
  | { type: "done"; stopReason?: string };

/** Converts chat turns into valid alternating Bedrock Converse messages. */
export function toBedrockMessages(turns: ChatTurn[]): Message[] {
  const messages: Message[] = [];

  for (const turn of turns) {
    const text = turn.content.trim();
    if (!text) continue;

    const role: ConversationRole = turn.role;
    const prev = messages.at(-1);

    // Bedrock Converse requires strictly alternating user and assistant turns.
    if (prev && prev.role === role) {
      prev.content = [...(prev.content ?? []), { text }];
    } else if (messages.length > 0 || role === "user") {
      messages.push({ role, content: [{ text }] });
    }
  }

  return messages;
}

/** Streams assistant text deltas from Amazon Bedrock ConverseStream. */
export async function* streamBedrockChat(input: {
  messages: ChatTurn[];
  systemPrompt?: string;
  signal?: AbortSignal;
}): AsyncGenerator<BedrockStreamChunk> {
  const bedrockMessages = toBedrockMessages(input.messages);
  if (bedrockMessages.length === 0) {
    throw new Error("At least one user message is required.");
  }

  const client = getBedrockClient();
  const guardrailConfig = getBedrockGuardrailConfig();

  const command = new ConverseStreamCommand({
    modelId: getBedrockModelId(),
    system: [{ text: input.systemPrompt ?? richMartSystemPrompt }],
    messages: bedrockMessages,
    inferenceConfig: {
      maxTokens: 1024,
      temperature: 0.4,
    },
    ...(guardrailConfig ? { guardrailConfig } : {}),
  });

  const response = await client.send(command, {
    abortSignal: input.signal,
  });

  if (!response.stream) {
    yield { type: "done" };
    return;
  }

  let stopReason: string | undefined;

  for await (const event of response.stream) {
    const deltaText = event.contentBlockDelta?.delta?.text;
    if (deltaText) {
      yield { type: "delta", text: deltaText };
    }
    if (event.messageStop?.stopReason) {
      stopReason = event.messageStop.stopReason;
    }
  }

  yield { type: "done", stopReason };
}
