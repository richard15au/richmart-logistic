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

const openThinkTag = "<thinking>";
const closeThinkTag = "</thinking>";
const watchTags = [openThinkTag, "<response>", "</response>"] as const;

function findPartialSuffix(text: string, tags: readonly string[]) {
  let maxKeep = 0;
  for (const tag of tags) {
    const maxLen = Math.min(text.length, tag.length - 1);
    for (let len = maxLen; len > maxKeep; len--) {
      if (text.endsWith(tag.slice(0, len))) {
        maxKeep = len;
        break;
      }
    }
  }
  return maxKeep;
}

function findNextTag(text: string) {
  let bestIdx = -1;
  let bestTag = "";
  for (const tag of watchTags) {
    const idx = text.indexOf(tag);
    if (idx !== -1 && (bestIdx === -1 || idx < bestIdx)) {
      bestIdx = idx;
      bestTag = tag;
    }
  }
  return bestIdx === -1 ? null : { index: bestIdx, tag: bestTag };
}

/** Strips Nova Lite thinking blocks and response wrapper tags across streamed chunks. */
export function createThinkingFilter() {
  let inThinking = false;
  let buffer = "";
  let emittedAny = false;

  return {
    push(chunk: string): string {
      buffer += chunk;
      let output = "";

      while (buffer.length > 0) {
        if (inThinking) {
          const endIdx = buffer.indexOf(closeThinkTag);
          if (endIdx === -1) {
            const keep = findPartialSuffix(buffer, [closeThinkTag]);
            buffer = keep > 0 ? buffer.slice(-keep) : "";
            break;
          }
          buffer = buffer.slice(endIdx + closeThinkTag.length);
          inThinking = false;
        } else {
          const next = findNextTag(buffer);
          if (!next) {
            const keep = findPartialSuffix(buffer, watchTags);
            const safe = keep > 0 ? buffer.slice(0, -keep) : buffer;
            buffer = keep > 0 ? buffer.slice(-keep) : "";
            output += safe;
            break;
          }
          output += buffer.slice(0, next.index);
          buffer = buffer.slice(next.index + next.tag.length);
          if (next.tag === openThinkTag) {
            inThinking = true;
          }
        }
      }

      if (!emittedAny && output) {
        output = output.trimStart();
      }
      if (output) emittedAny = true;
      return output;
    },
    flush(): string {
      if (inThinking) {
        buffer = "";
        return "";
      }
      const rest = emittedAny ? buffer : buffer.trimStart();
      buffer = "";
      if (rest) emittedAny = true;
      return rest;
    },
  };
}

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
    const thinkingFilter = createThinkingFilter();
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
        const visible = thinkingFilter.push(delta.delta.text);
        if (visible) {
          yield { type: "delta", text: visible };
        }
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

    const trailing = thinkingFilter.flush();
    if (trailing) {
      yield { type: "delta", text: trailing };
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
