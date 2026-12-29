import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { isSqsConfigured, publishOrderPlacedEvent } from "./sqs.ts";

describe("aws sqs order publisher", () => {
  test("no-ops cleanly when SQS_QUEUE_URL is unset", async () => {
    const prev = process.env.SQS_QUEUE_URL;
    delete process.env.SQS_QUEUE_URL;

    try {
      assert.equal(isSqsConfigured(), false);
      const res = await publishOrderPlacedEvent({
        type: "order.placed",
        orderId: "00000000-0000-0000-0000-000000000001",
        storeId: "00000000-0000-0000-0000-000000000002",
        currency: "AUD",
        createdAt: new Date().toISOString(),
      });
      assert.deepEqual(res, { queued: false });
    } finally {
      if (prev !== undefined) process.env.SQS_QUEUE_URL = prev;
    }
  });
});
