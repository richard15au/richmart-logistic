import { asc, eq } from "drizzle-orm";

import type { Database } from "./index.ts";
import type { ChatRole } from "./schema/index.ts";

import { chatMessages, chatSessions } from "./schema/index.ts";

export interface PersistedChatMessage {
  id: string;
  sessionId: string;
  role: ChatRole;
  content: string;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

/** Creates a new persistent chat session and returns its ID. */
export async function createChatSession(
  db: Database,
  input: { userId?: string | null; title?: string | null } = {},
) {
  const [session] = await db
    .insert(chatSessions)
    .values({
      userId: input.userId ?? null,
      title: input.title?.slice(0, 120) ?? null,
    })
    .returning();

  if (!session) {
    throw new Error("Failed to create chat session.");
  }

  return session;
}

/** Checks whether a chat session exists. */
export async function getChatSession(db: Database, sessionId: string) {
  const [session] = await db
    .select()
    .from(chatSessions)
    .where(eq(chatSessions.id, sessionId))
    .limit(1);

  return session ?? null;
}

/** Lists messages in a chat session in chronological order. */
export async function getChatSessionMessages(
  db: Database,
  sessionId: string,
  limit = 50,
): Promise<PersistedChatMessage[]> {
  return db
    .select({
      id: chatMessages.id,
      sessionId: chatMessages.sessionId,
      role: chatMessages.role,
      content: chatMessages.content,
      metadata: chatMessages.metadata,
      createdAt: chatMessages.createdAt,
    })
    .from(chatMessages)
    .where(eq(chatMessages.sessionId, sessionId))
    .orderBy(asc(chatMessages.createdAt))
    .limit(limit);
}

/** Appends a single message to an existing chat session. */
export async function appendChatMessage(
  db: Database,
  input: {
    sessionId: string;
    role: ChatRole;
    content: string;
    metadata?: Record<string, unknown> | null;
  },
): Promise<PersistedChatMessage> {
  const [message] = await db
    .insert(chatMessages)
    .values({
      sessionId: input.sessionId,
      role: input.role,
      content: input.content,
      metadata: input.metadata ?? null,
    })
    .returning();

  if (!message) {
    throw new Error("Failed to append chat message.");
  }

  return message;
}
