import {
  DeleteMessageCommand,
  ReceiveMessageCommand,
  SendMessageCommand,
  SQSClient,
} from "@aws-sdk/client-sqs";

export interface OrderPlacedEvent {
  type: "order.placed";
  orderId: string;
  storeId: string;
  trackingNumber?: string;
  email?: string | null;
  currency: string;
  createdAt: string;
}

const globalForSqs = globalThis as { sqsClient?: SQSClient };

/** Returns whether SQS_QUEUE_URL is configured for async order event publishing. */
export function isSqsConfigured(): boolean {
  return Boolean(process.env.SQS_QUEUE_URL?.trim());
}

function getSqsQueueUrl(): string | null {
  return process.env.SQS_QUEUE_URL?.trim() || null;
}

function getSqsClient(): SQSClient {
  const region =
    process.env.AWS_REGION?.trim() ||
    process.env.BEDROCK_REGION?.trim() ||
    "ap-southeast-2";
  globalForSqs.sqsClient ??= new SQSClient({ region });
  return globalForSqs.sqsClient;
}

/** Publishes an order.placed event to Amazon SQS, no-oping cleanly when unset. */
export async function publishOrderPlacedEvent(
  event: OrderPlacedEvent,
): Promise<{ queued: boolean; messageId?: string }> {
  const queueUrl = getSqsQueueUrl();
  if (!queueUrl) {
    return { queued: false };
  }

  try {
    const result = await getSqsClient().send(
      new SendMessageCommand({
        QueueUrl: queueUrl,
        MessageBody: JSON.stringify(event),
        MessageAttributes: {
          eventType: { DataType: "String", StringValue: event.type },
          orderId: { DataType: "String", StringValue: event.orderId },
        },
      }),
    );
    return { queued: true, messageId: result.MessageId };
  } catch (error) {
    console.error("Failed to publish order.placed event to SQS", error);
    return { queued: false };
  }
}

/** Long-polls Amazon SQS for pending order.placed events. */
export async function receiveOrderEvents(maxMessages = 5) {
  const queueUrl = getSqsQueueUrl();
  if (!queueUrl) return [];

  const result = await getSqsClient().send(
    new ReceiveMessageCommand({
      QueueUrl: queueUrl,
      MaxNumberOfMessages: maxMessages,
      WaitTimeSeconds: 10,
      MessageAttributeNames: ["All"],
    }),
  );

  return result.Messages ?? [];
}

/** Acknowledges and removes a processed message from Amazon SQS. */
export async function deleteOrderEvent(receiptHandle: string): Promise<void> {
  const queueUrl = getSqsQueueUrl();
  if (!queueUrl) return;

  await getSqsClient().send(
    new DeleteMessageCommand({
      QueueUrl: queueUrl,
      ReceiptHandle: receiptHandle,
    }),
  );
}
