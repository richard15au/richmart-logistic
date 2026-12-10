import assert from "node:assert/strict";
import { after, describe, test } from "node:test";

import {
  appendChatMessage,
  createChatSession,
  getChatSession,
  getChatSessionMessages,
} from "./chat.ts";
import { createTestDb } from "./testing.ts";

const { client, db } = await createTestDb();

after(async () => {
  await client.close();
});

describe("chat persistence", () => {
  test("creates sessions and returns messages in chronological order", async () => {
    const session = await createChatSession(db, {
      title: "Return policy question",
    });
    assert.ok(session.id);

    const found = await getChatSession(db, session.id);
    assert.equal(found?.title, "Return policy question");

    await appendChatMessage(db, {
      sessionId: session.id,
      role: "user",
      content: "What is the RichMart return policy?",
    });
    await appendChatMessage(db, {
      sessionId: session.id,
      role: "assistant",
      content: "RichMart accepts returns within 30 days of delivery.",
      metadata: { model: "us.amazon.nova-lite-v1:0" },
    });

    const messages = await getChatSessionMessages(db, session.id);
    assert.equal(messages.length, 2);
    assert.equal(messages[0]?.role, "user");
    assert.equal(messages[1]?.role, "assistant");
    assert.deepEqual(messages[1]?.metadata, {
      model: "us.amazon.nova-lite-v1:0",
    });
  });

  test("returns null for unknown session IDs", async () => {
    const missing = await getChatSession(
      db,
      "00000000-0000-0000-0000-000000000000",
    );
    assert.equal(missing, null);
  });
});
