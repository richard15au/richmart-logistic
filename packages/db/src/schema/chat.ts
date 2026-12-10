import { index, jsonb, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { id, timestamps } from "./columns.ts";
import { skateshop } from "./pg-schema.ts";

export const chatRole = skateshop.enum("chat_role", [
  "user",
  "assistant",
  "tool",
]);

export type ChatRole = (typeof chatRole.enumValues)[number];

export const chatSessions = skateshop.table("chat_sessions", {
  id: id(),
  userId: text(),
  title: text(),
  ...timestamps,
});

export const chatMessages = skateshop.table(
  "chat_messages",
  {
    id: id(),
    sessionId: uuid()
      .notNull()
      .references(() => chatSessions.id, { onDelete: "cascade" }),
    role: chatRole().notNull(),
    content: text().notNull(),
    metadata: jsonb().$type<Record<string, unknown>>(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index().on(table.sessionId)],
);
