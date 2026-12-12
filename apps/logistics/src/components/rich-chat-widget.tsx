"use client";

import { Button } from "@skateshop/ui/components/button";
import { Input } from "@skateshop/ui/components/input";
import { cn } from "@skateshop/ui/lib/utils";
import {
  FileText,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";

interface ChatCitation {
  source: string;
  title: string;
  section: string;
  excerpt: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: ChatCitation[];
}

const sessionStorageKey = "rich-logistics-chat-session-id";

const starterChips = [
  "Track parcel RL-10001",
  "Estimate express shipping for 2kg to Sydney",
  "Can Rich Logistics ship lithium batteries?",
  "What is the return policy?",
] as const;

const toolActivityLabel: Record<string, string> = {
  search_products: "Searching RichMart catalog…",
  get_order_status: "Checking order status…",
  track_shipment: "Tracking Rich Logistics parcel…",
  estimate_shipping: "Calculating shipping estimate…",
};

function createMessageId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function renderInlineMarkdown(text: string): ReactNode[] {
  const tokenPattern = /(\*\*[^*]+\*\*|\[[^\]]+\]\(\/[^\s)]+\))/g;
  const parts = text.split(tokenPattern);

  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }

    const linkMatch = /^\[([^\]]+)\]\((\/[^\s)]+)\)$/.exec(part);
    if (linkMatch?.[1] && linkMatch[2]) {
      return (
        <Link
          key={index}
          href={linkMatch[2]}
          className="underline underline-offset-2 hover:opacity-80"
        >
          {linkMatch[1]}
        </Link>
      );
    }

    return part;
  });
}

function parseSseBlock(block: string) {
  let event = "message";
  const dataLines: string[] = [];

  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) {
      event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trim());
    }
  }

  if (dataLines.length === 0) return null;
  try {
    return {
      event,
      data: JSON.parse(dataLines.join("\n")) as Record<string, unknown>,
    };
  } catch {
    return null;
  }
}

export function RichChatWidget({ apiBaseUrl }: { apiBaseUrl: string }) {
  const endpoint = `${apiBaseUrl.replace(/\/$/, "")}/api/chat`;
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(sessionStorageKey);
    if (!saved) return;

    let cancelled = false;
    void fetch(`${endpoint}?sessionId=${encodeURIComponent(saved)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            sessionId: string | null;
            messages?: ChatMessage[];
          } | null,
        ) => {
          if (cancelled || !payload?.sessionId) return;
          setSessionId(payload.sessionId);
          if (Array.isArray(payload.messages) && payload.messages.length > 0) {
            setMessages(payload.messages);
          }
        },
      )
      .catch(() => {
        // Ignore history load errors; users can still start a new conversation.
      });

    return () => {
      cancelled = true;
    };
  }, [endpoint]);

  const lastMessageLength = messages.at(-1)?.content.length ?? 0;

  useEffect(() => {
    if (!open || !listRef.current) return;
    if (messages.length === 0 && lastMessageLength === 0) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [lastMessageLength, messages.length, open]);

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || streaming) return;

    setError(null);
    setInput("");

    const userMsg: ChatMessage = {
      id: createMessageId(),
      role: "user",
      content: text,
    };
    const assistantId = createMessageId();

    const historyPayload = messages.slice(-16).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          ...(sessionId ? { sessionId } : {}),
          history: historyPayload,
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        let messageText = "Unable to reach Rich right now.";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload.error) messageText = payload.error;
        } catch {
          // Keep default error message when body is not JSON.
        }
        setError(messageText);
        setMessages((prev) => prev.filter((m) => m.id !== assistantId));
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split("\n\n");
        buffer = blocks.pop() ?? "";

        for (const block of blocks) {
          const parsed = parseSseBlock(block);
          if (!parsed) continue;

          if (
            parsed.event === "session" &&
            typeof parsed.data.sessionId === "string"
          ) {
            setSessionId(parsed.data.sessionId);
            window.localStorage.setItem(
              sessionStorageKey,
              parsed.data.sessionId,
            );
          } else if (
            parsed.event === "citations" &&
            Array.isArray(parsed.data.citations)
          ) {
            const incoming = parsed.data.citations as ChatCitation[];
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, citations: incoming } : m,
              ),
            );
          } else if (
            parsed.event === "tool" &&
            typeof parsed.data.name === "string"
          ) {
            setActiveTool(parsed.data.name);
          } else if (
            parsed.event === "delta" &&
            typeof parsed.data.text === "string"
          ) {
            setActiveTool(null);
            const deltaText = parsed.data.text;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: m.content + deltaText }
                  : m,
              ),
            );
          } else if (
            parsed.event === "error" &&
            typeof parsed.data.message === "string"
          ) {
            setError(parsed.data.message);
          }
        }
      }
    } catch (error_) {
      if (error_ instanceof DOMException && error_.name === "AbortError") {
        return;
      }
      setError("Connection interrupted while streaming response.");
    } finally {
      abortRef.current = null;
      setActiveTool(null);
      setStreaming(false);
    }
  }

  function resetChat() {
    abortRef.current?.abort();
    setMessages([]);
    setSessionId(null);
    setError(null);
    setStreaming(false);
    window.localStorage.removeItem(sessionStorageKey);
  }

  return (
    <div className="fixed inset-e-4 bottom-4 z-50 flex flex-col items-end gap-3 sm:inset-e-6 sm:bottom-6">
      {open ? (
        <section
          aria-label="Rich AI Assistant"
          className="flex h-128 w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border bg-background shadow-xl"
        >
          <header className="flex items-center justify-between border-b bg-card px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Sparkles className="size-3.5" />
              </span>
              <div>
                <h2 className="text-sm leading-none font-semibold">Rich</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Powered by Amazon Bedrock
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={resetChat}
                aria-label="Start new conversation"
                title="New chat"
              >
                <RotateCcw className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
              >
                <X className="size-4" />
              </Button>
            </div>
          </header>

          <div
            ref={listRef}
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
          >
            {messages.length === 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Hi, I&apos;m Rich! Ask me to track parcels, calculate shipping
                  rates, or check shipping policies.
                </p>
                <div className="flex flex-wrap gap-2">
                  {starterChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void sendMessage(chip)}
                      className="rounded-full border bg-card px-3 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-muted"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "flex",
                    message.role === "user" ? "justify-end" : "justify-start",
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap",
                      message.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-foreground",
                    )}
                  >
                    {message.content ? (
                      message.role === "assistant" ? (
                        renderInlineMarkdown(message.content)
                      ) : (
                        message.content
                      )
                    ) : streaming ? (
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Loader2 className="size-3.5 animate-spin" />
                        {activeTool
                          ? (toolActivityLabel[activeTool] ?? "Working…")
                          : "Thinking…"}
                      </span>
                    ) : null}

                    {message.role === "assistant" &&
                    message.citations &&
                    message.citations.length > 0 &&
                    message.content ? (
                      <div className="mt-2.5 border-t border-border/60 pt-2">
                        <p className="text-[11px] font-medium text-muted-foreground">
                          Sources
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {message.citations.map((citation) => (
                            <span
                              key={`${citation.source}-${citation.section}`}
                              title={citation.excerpt}
                              className="inline-flex items-center gap-1 rounded-md border bg-background px-1.5 py-0.5 text-[11px] text-muted-foreground"
                            >
                              <FileText className="size-3" />
                              {citation.source}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))
            )}

            {error ? (
              <div
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {error}
              </div>
            ) : null}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2 border-t bg-card p-3"
          >
            <Input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask Rich to track a parcel or quote shipping…"
              aria-label="Chat message"
              disabled={streaming}
            />
            <Button
              type="submit"
              size="icon"
              disabled={streaming || !input.trim()}
              aria-label="Send message"
            >
              {streaming ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
            </Button>
          </form>
        </section>
      ) : null}

      <Button
        type="button"
        size="lg"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? "Close Rich chat" : "Open Rich chat"}
        className="h-12 rounded-full px-4 shadow-lg"
      >
        {open ? (
          <X className="size-5" />
        ) : (
          <>
            <MessageSquare className="size-5" />
            <span className="text-sm font-medium">Ask Rich</span>
          </>
        )}
      </Button>
    </div>
  );
}
