import {
  type ContentBlock,
  type ConversationRole,
  ConverseStreamCommand,
  type Message,
  type Tool,
} from "@aws-sdk/client-bedrock-runtime";

import {
  getBedrockClient,
  getBedrockGuardrailConfig,
  getBedrockModelId,
} from "./client.ts";
import { richMartSystemPrompt } from "./system-prompt.ts";
import {
  bedrockToolDefinitions,
  executeBedrockTool,
  type ToolExecutionResult,
} from "./tools.ts";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export type BedrockStreamChunk =
  | { type: "delta"; text: string }
  | { type: "tool"; name: string }
  | { type: "done"; stopReason?: string; toolsUsed: string[] };

const maxToolRounds = 4;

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

function parseToolInput(rawJson: string): Record<string, unknown> {
  const trimmed = rawJson.trim();
  if (!trimmed) return {};
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

/** Streams assistant text deltas from Amazon Bedrock ConverseStream with tool calling. */
export async function* streamBedrockChat(input: {
  messages: ChatTurn[];
  systemPrompt?: string;
  signal?: AbortSignal;
  tools?: Tool[];
  toolExecutor?: (
    name: string,
    toolInput: unknown,
  ) => Promise<ToolExecutionResult>;
}): AsyncGenerator<BedrockStreamChunk> {
  const conversation = toBedrockMessages(input.messages);
  if (conversation.length === 0) {
    throw new Error("At least one user message is required.");
  }

  const client = getBedrockClient();
  const guardrailConfig = getBedrockGuardrailConfig();
  const tools = input.tools ?? bedrockToolDefinitions;
  const runTool = input.toolExecutor ?? executeBedrockTool;
  const toolsUsed: string[] = [];

  let stopReason: string | undefined;

  for (let round = 0; round <= maxToolRounds; round++) {
    const command = new ConverseStreamCommand({
      modelId: getBedrockModelId(),
      system: [{ text: input.systemPrompt ?? richMartSystemPrompt }],
      messages: conversation,
      inferenceConfig: {
        maxTokens: 1024,
        temperature: 0.4,
      },
      ...(tools.length > 0 ? { toolConfig: { tools } } : {}),
      ...(guardrailConfig ? { guardrailConfig } : {}),
    });

    const response = await client.send(command, {
      abortSignal: input.signal,
    });

    if (!response.stream) {
      break;
    }

    let roundText = "";
    const pendingTools = new Map<
      number,
      { toolUseId: string; name: string; inputJson: string }
    >();

    for await (const event of response.stream) {
      const start = event.contentBlockStart;
      if (start?.start?.toolUse && start.contentBlockIndex !== undefined) {
        const { toolUseId, name } = start.start.toolUse;
        if (toolUseId && name) {
          pendingTools.set(start.contentBlockIndex, {
            toolUseId,
            name,
            inputJson: "",
          });
        }
      }

      const delta = event.contentBlockDelta;
      if (delta?.delta?.text) {
        roundText += delta.delta.text;
        yield { type: "delta", text: delta.delta.text };
      }

      if (
        delta?.delta?.toolUse?.input &&
        delta.contentBlockIndex !== undefined
      ) {
        const entry = pendingTools.get(delta.contentBlockIndex);
        if (entry) {
          entry.inputJson += delta.delta.toolUse.input;
        }
      }

      if (event.messageStop?.stopReason) {
        stopReason = event.messageStop.stopReason;
      }
    }

    if (
      stopReason !== "tool_use" ||
      pendingTools.size === 0 ||
      round === maxToolRounds
    ) {
      break;
    }

    const assistantBlocks: ContentBlock[] = [];
    if (roundText) {
      assistantBlocks.push({ text: roundText });
    }

    const toolEntries = [...pendingTools.values()].map((entry) => ({
      toolUseId: entry.toolUseId,
      name: entry.name,
      parsedInput: parseToolInput(entry.inputJson),
    }));

    for (const tool of toolEntries) {
      assistantBlocks.push({
        toolUse: {
          toolUseId: tool.toolUseId,
          name: tool.name,
          input: tool.parsedInput as never,
        },
      });
    }

    conversation.push({ role: "assistant", content: assistantBlocks });

    const toolResultBlocks: ContentBlock[] = [];
    for (const tool of toolEntries) {
      toolsUsed.push(tool.name);
      yield { type: "tool", name: tool.name };
      const execution = await runTool(tool.name, tool.parsedInput);
      toolResultBlocks.push({
        toolResult: {
          toolUseId: tool.toolUseId,
          status: execution.status,
          content: [{ json: execution.data as never }],
        },
      });
    }

    conversation.push({ role: "user", content: toolResultBlocks });
  }

  yield { type: "done", stopReason, toolsUsed };
}
