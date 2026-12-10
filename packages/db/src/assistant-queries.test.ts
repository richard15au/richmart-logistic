import assert from "node:assert/strict";
import { after, describe, test } from "node:test";

import {
  getOrderStatusSummary,
  searchCatalogProducts,
} from "./assistant-queries.ts";
import { orders } from "./schema/index.ts";
import { seedRichLogisticsShipments } from "./seed-richmart.ts";
import { createTestDb } from "./testing.ts";

const { client, db } = await createTestDb();

after(async () => {
  await client.close();
});

describe("assistant catalog and order queries", () => {
  test("searches active products with optional price cap", async () => {
    const all = await searchCatalogProducts(db, { limit: 10 });
    assert.ok(all.length > 0);
    assert.ok(all[0]!.path.startsWith("/s/"));

    const cheapest = all[0]!;
    const capped = await searchCatalogProducts(db, {
      maxPriceCents: cheapest.minPriceCents,
    });
    assert.ok(capped.length > 0);
    assert.ok(
      capped.every((item) => item.minPriceCents <= cheapest.minPriceCents),
    );

    const byName = await searchCatalogProducts(db, {
      query: cheapest.name.split(" ")[0],
    });
    assert.ok(byName.some((item) => item.id === cheapest.id));
  });

  test("returns null for malformed or unknown order IDs and resolves seeded orders", async () => {
    assert.equal(await getOrderStatusSummary(db, "not-a-uuid"), null);
    assert.equal(
      await getOrderStatusSummary(db, "00000000-0000-0000-0000-000000000000"),
      null,
    );

    await seedRichLogisticsShipments(db);
    const [order] = await db.select({ id: orders.id }).from(orders).limit(1);
    if (order) {
      const summary = await getOrderStatusSummary(db, order.id);
      assert.ok(summary);
      assert.equal(summary.orderId, order.id);
    }
  });
});
