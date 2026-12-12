import {
  appendChatMessage,
  createChatSession,
  getChatSession,
  getChatSessionMessages,
} from "@skateshop/db/chat";
import { NextResponse } from "next/server";
import { z } from "zod";

import { type ChatTurn, streamBedrockChat } from "@/lib/bedrock/chat";
import { getBedrockModelId, isBedrockConfigured } from "@/lib/bedrock/client";
import {
  guardrailBlockedMessage,
  isGuardrailIntervention,
  sanitizeTextForStorage,
} from "@/lib/bedrock/guardrails";
import { retrievePolicyContext } from "@/lib/bedrock/rag";
import { richMartSystemPrompt } from "@/lib/bedrock/system-prompt";
import { getDb } from "@/lib/db";

const chatRequestSchema = z.object({
  message: z.string().trim().min(1, "Message is required.").max(2000),
  sessionId: z.string().uuid().optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      }),
    )
    .max(20)
    .optional(),
});

const rateLimitWindowMs = 60_000;
const rateLimitMaxRequests = 20;
const ipHits = new Map<string, number[]>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const cutoff = now - rateLimitWindowMs;
  const recent = (ipHits.get(ip) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= rateLimitMaxRequests) {
    ipHits.set(ip, recent);
    return false;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  return true;
}

function getClientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip") ?? "local";
}

function getCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin");
  if (!origin) return {};

  const allowed = new Set<string>([
    "https://richlogistics.vercel.app",
    "http://localhost:3001",
    "http://localhost:3000",
  ]);
  const configured = process.env.NEXT_PUBLIC_LOGISTICS_URL?.trim();
  if (configured) {
    try {
      allowed.add(new URL(configured).origin);
    } catch {
      // Ignore malformed env URL.
    }
  }

  if (!allowed.has(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

function sseFrame(event: string, data: Record<string, unknown>) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export function OPTIONS(request: Request) {
  return new Response(null, {
    status: 204,
    headers: getCorsHeaders(request),
  });
}

export async function GET(request: Request) {
  const cors = getCorsHeaders(request);
  const { searchParams } = new URL(request.url);
  const rawSessionId = searchParams.get("sessionId");
  const parsed = z.string().uuid().safeParse(rawSessionId);

  if (!parsed.success) {
    return NextResponse.json(
      { sessionId: null, messages: [] },
      { headers: cors },
    );
  }

  try {
    const db = await getDb();
    const session = await getChatSession(db, parsed.data);
    if (!session) {
      return NextResponse.json(
        { sessionId: null, messages: [] },
        { headers: cors },
      );
    }
    const messages = await getChatSessionMessages(db, session.id);
    return NextResponse.json(
      {
        sessionId: session.id,
        messages: messages
          .filter((msg) => msg.role === "user" || msg.role === "assistant")
          .map((msg) => ({
            id: msg.id,
            role: msg.role,
            content: msg.content,
            citations: Array.isArray(msg.metadata?.citations)
              ? msg.metadata.citations
              : [],
            createdAt: msg.createdAt.toISOString(),
          })),
      },
      { headers: cors },
    );
  } catch {
    return NextResponse.json(
      { sessionId: null, messages: [] },
      { headers: cors },
    );
  }
}

export async function POST(request: Request) {
  const cors = getCorsHeaders(request);
  const ip = getClientIp(request);
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: "Too many chat requests. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": "60", ...cors } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400, headers: cors },
    );
  }

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400, headers: cors },
    );
  }

  if (!isBedrockConfigured()) {
    return NextResponse.json(
      {
        error:
          "Amazon Bedrock is not configured yet. Set AWS_REGION, AWS_ACCESS_KEY_ID, and AWS_SECRET_ACCESS_KEY in apps/web/.env.local.",
      },
      { status: 503, headers: cors },
    );
  }

  const { message, sessionId: requestedSessionId, history } = parsed.data;
  let activeSessionId: string | null = null;
  let conversation: ChatTurn[] = [];
  let dbAvailable = false;

  try {
    const db = await getDb();
    dbAvailable = true;

    if (requestedSessionId) {
      const existing = await getChatSession(db, requestedSessionId);
      if (existing) {
        activeSessionId = existing.id;
      }
    }

    if (!activeSessionId) {
      const created = await createChatSession(db, {
        title: message.slice(0, 80),
      });
      activeSessionId = created.id;
    }

    const persisted = await getChatSessionMessages(db, activeSessionId, 20);
    conversation = persisted
      .filter(
        (m): m is typeof m & { role: "user" | "assistant" } =>
          m.role === "user" || m.role === "assistant",
      )
      .map((m) => ({ role: m.role, content: m.content }));

    await appendChatMessage(db, {
      sessionId: activeSessionId,
      role: "user",
      content: sanitizeTextForStorage(message),
    });
    conversation.push({ role: "user", content: message });
  } catch {
    dbAvailable = false;
    conversation = [...(history ?? []), { role: "user", content: message }];
  }

  const encoder = new TextEncoder();
  const modelId = getBedrockModelId();
  let retrieval: Awaited<ReturnType<typeof retrievePolicyContext>> = {
    chunks: [],
    citations: [],
    promptContext: "",
    mode: "lexical",
  };
  try {
    retrieval = await retrievePolicyContext(message);
  } catch {
    // Continue without RAG context if retrieval fails unexpectedly.
  }
  const systemPrompt = retrieval.promptContext
    ? `${richMartSystemPrompt}\n\n${retrieval.promptContext}`
    : richMartSystemPrompt;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let fullReply = "";
      try {
        if (activeSessionId) {
          controller.enqueue(
            encoder.encode(sseFrame("session", { sessionId: activeSessionId })),
          );
        }

        if (retrieval.citations.length > 0) {
          controller.enqueue(
            encoder.encode(
              sseFrame("citations", {
                citations: retrieval.citations,
                mode: retrieval.mode,
              }),
            ),
          );
        }

        let stopReason: string | undefined;
        let toolsUsed: string[] = [];
        for await (const chunk of streamBedrockChat({
          messages: conversation,
          systemPrompt,
          signal: request.signal,
        })) {
          if (chunk.type === "delta") {
            fullReply += chunk.text;
            controller.enqueue(
              encoder.encode(sseFrame("delta", { text: chunk.text })),
            );
          } else if (chunk.type === "tool") {
            controller.enqueue(
              encoder.encode(sseFrame("tool", { name: chunk.name })),
            );
          } else if (chunk.type === "done") {
            stopReason = chunk.stopReason;
            toolsUsed = chunk.toolsUsed;
          }
        }

        const guardrailIntervened = isGuardrailIntervention(stopReason);
        if (guardrailIntervened && !fullReply.trim()) {
          fullReply = guardrailBlockedMessage;
          controller.enqueue(
            encoder.encode(sseFrame("delta", { text: fullReply })),
          );
        }

        if (dbAvailable && activeSessionId && fullReply.trim()) {
          try {
            const db = await getDb();
            await appendChatMessage(db, {
              sessionId: activeSessionId,
              role: "assistant",
              content: sanitizeTextForStorage(fullReply),
              metadata: {
                modelId,
                stopReason,
                toolsUsed,
                guardrailIntervened,
                citations: retrieval.citations,
              },
            });
          } catch {
            // Do not fail the completed stream if history persistence fails.
          }
        }

        controller.enqueue(
          encoder.encode(
            sseFrame("done", {
              sessionId: activeSessionId,
              stopReason: stopReason ?? "end_turn",
              toolsUsed,
              guardrailIntervened,
            }),
          ),
        );
      } catch (error) {
        const messageText =
          error instanceof Error
            ? error.message
            : "Failed to stream response from Amazon Bedrock.";
        controller.enqueue(
          encoder.encode(sseFrame("error", { message: messageText })),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      ...cors,
    },
  });
}
