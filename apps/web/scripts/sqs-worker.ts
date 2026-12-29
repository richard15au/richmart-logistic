import { createDb, getDatabaseUrl } from "@skateshop/db";
import { ensureShipmentForOrder } from "@skateshop/db/shipments";

import {
  deleteOrderEvent,
  isSqsConfigured,
  type OrderPlacedEvent,
  receiveOrderEvents,
} from "../src/lib/aws/sqs.ts";

const runOnce = process.argv.includes("--once");

async function processBatch() {
  const messages = await receiveOrderEvents(5);
  if (messages.length === 0) return 0;

  const db = createDb(getDatabaseUrl());
  let processed = 0;

  for (const msg of messages) {
    if (!msg.Body || !msg.ReceiptHandle) continue;

    try {
      const event = JSON.parse(msg.Body) as Partial<OrderPlacedEvent>;
      if (event.type !== "order.placed" || !event.orderId) {
        console.warn("Skipping unrecognized SQS message:", msg.MessageId);
        await deleteOrderEvent(msg.ReceiptHandle);
        continue;
      }

      const result = await ensureShipmentForOrder(db, {
        orderId: event.orderId,
        trackingNumber: event.trackingNumber,
      });
      console.log(
        `[SQS] Processed order.placed order=${event.orderId} tracking=${result.trackingNumber} created=${result.created}`,
      );
      await deleteOrderEvent(msg.ReceiptHandle);
      processed++;
    } catch (error) {
      // Leave the message on the queue so SQS retries and redrives to DLQ after 3 attempts.
      console.error(`[SQS] Failed message ${msg.MessageId}:`, error);
    }
  }

  return processed;
}

async function main() {
  if (!isSqsConfigured()) {
    console.log("SQS_QUEUE_URL is not set; SQS worker exiting cleanly.");
    return;
  }

  console.log("RichMart SQS order worker started.");
  if (runOnce) {
    await processBatch();
    return;
  }
  for (;;) {
    await processBatch();
  }
}

await main();
