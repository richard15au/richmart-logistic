import assert from "node:assert/strict";
import { after, describe, test } from "node:test";

import { eq } from "drizzle-orm";

import { chatMessages, chatSessions } from "./schema/index.ts";
import {
  seedRichLogisticsShipments,
  seedRichMartStore,
} from "./seed-richmart.ts";
import {
  getShipmentByTrackingNumber,
  listShipments,
} from "./shipments.ts";
import { createTestDb } from "./testing.ts";

const { client, db } = await createTestDb();

after(async () => {
  await client.close();
});

describe("rich logistics shipments and chat schema", () => {
  test("seeds sample shipments idempotently and returns newest events first", async () => {
    const first = await seedRichLogisticsShipments(db);
    assert.equal(first.inserted, 3);

    const second = await seedRichLogisticsShipments(db);
    assert.equal(second.inserted, 0);

    const shipment = await getShipmentByTrackingNumber(db, "rl-10001");
    assert.ok(shipment);
    assert.equal(shipment.trackingNumber, "RL-10001");
    assert.equal(shipment.carrier, "Rich Logistics");
    assert.equal(shipment.status, "in_transit");
    assert.equal(shipment.events.length, 3);
    assert.ok(
      shipment.events[0]!.timestamp >= shipment.events[1]!.timestamp,
    );

    const all = await listShipments(db);
    assert.equal(all.length, 3);
  });

  test("returns null for unknown tracking numbers", async () => {
    assert.equal(await getShipmentByTrackingNumber(db, "RL-99999"), null);
    assert.equal(await getShipmentByTrackingNumber(db, "   "), null);
  });

  test("persists chat sessions and ordered messages", async () => {
    const [session] = await db
      .insert(chatSessions)
      .values({ title: "Track RL-10001" })
      .returning();
    assert.ok(session);

    await db.insert(chatMessages).values([
      {
        sessionId: session.id,
        role: "user",
        content: "Where is parcel RL-10001?",
      },
      {
        sessionId: session.id,
        role: "assistant",
        content: "RL-10001 is currently in transit toward Sydney Metro Hub.",
        metadata: { tool: "track_shipment" },
      },
    ]);

    const rows = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.sessionId, session.id));
    assert.equal(rows.length, 2);
  });

  test("seeds the RichMart flagship store and everyday catalog idempotently", async () => {
    const first = await seedRichMartStore(db);
    assert.equal(first.created, true);
    assert.equal(first.productsInserted, 12);
    assert.equal(first.imagesInserted, 12);

    const second = await seedRichMartStore(db);
    assert.equal(second.created, false);
    assert.equal(second.productsInserted, 0);
    assert.equal(second.imagesInserted, 0);
  });
});
