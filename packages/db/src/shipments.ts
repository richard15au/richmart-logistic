import { randomInt } from "node:crypto";

import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";

import type { Database } from "./index.ts";

import {
  orderItems,
  orders,
  shipments,
  trackingEvents,
  variants,
} from "./schema/index.ts";

export interface ShipmentWithEvents {
  id: string;
  orderId: string | null;
  trackingNumber: string;
  carrier: string;
  status: string;
  origin: string;
  destination: string;
  estimatedDelivery: Date | null;
  createdAt: Date;
  updatedAt: Date;
  events: {
    id: string;
    status: string;
    location: string;
    description: string;
    timestamp: Date;
  }[];
}

/** Finds a Rich Logistics shipment and its tracking timeline by tracking number. */
export async function getShipmentByTrackingNumber(
  db: Database,
  trackingNumber: string,
): Promise<ShipmentWithEvents | null> {
  const normalized = trackingNumber.trim().toUpperCase();
  if (!normalized) return null;

  const [shipment] = await db
    .select()
    .from(shipments)
    .where(eq(shipments.trackingNumber, normalized))
    .limit(1);

  if (!shipment) return null;

  const events = await db
    .select({
      id: trackingEvents.id,
      status: trackingEvents.status,
      location: trackingEvents.location,
      description: trackingEvents.description,
      timestamp: trackingEvents.timestamp,
    })
    .from(trackingEvents)
    .where(eq(trackingEvents.shipmentId, shipment.id))
    .orderBy(desc(trackingEvents.timestamp));

  return { ...shipment, events };
}

/** Finds the most recent shipment linked to an order ID. */
export async function getShipmentByOrderId(
  db: Database,
  orderId: string,
): Promise<ShipmentWithEvents | null> {
  const [shipment] = await db
    .select()
    .from(shipments)
    .where(eq(shipments.orderId, orderId))
    .orderBy(desc(shipments.createdAt))
    .limit(1);

  if (!shipment) return null;

  const events = await db
    .select({
      id: trackingEvents.id,
      status: trackingEvents.status,
      location: trackingEvents.location,
      description: trackingEvents.description,
      timestamp: trackingEvents.timestamp,
    })
    .from(trackingEvents)
    .where(eq(trackingEvents.shipmentId, shipment.id))
    .orderBy(desc(trackingEvents.timestamp));

  return { ...shipment, events };
}

/** Lists recent Rich Logistics shipments, newest first. */
export async function listShipments(db: Database, limit = 20) {
  return db
    .select()
    .from(shipments)
    .orderBy(desc(shipments.createdAt))
    .limit(limit);
}

export interface DemoCheckoutItem {
  variantId: string;
  productName: string;
  variantName: string;
  unitPrice: number;
  quantity: number;
}

/** Creates a paid demo order, deducts stock, and generates a linked Rich Logistics shipment. */
export async function createDemoOrderWithShipment(
  db: Database,
  input: {
    orderId: string;
    storeId: string;
    locale: string;
    currency: string;
    email?: string | null;
    shippingTotal?: number;
    shippingRateName?: string | null;
    stripeCheckoutSessionId?: string;
    items: DemoCheckoutItem[];
  },
): Promise<{ orderId: string; trackingNumber: string } | null> {
  if (input.items.length === 0) return null;

  return db.transaction(async (tx) => {
    for (const item of input.items) {
      const updated = await tx
        .update(variants)
        .set({ inventory: sql`${variants.inventory} - ${item.quantity}` })
        .where(
          and(
            eq(variants.id, item.variantId),
            eq(variants.storeId, input.storeId),
            gte(variants.inventory, item.quantity),
          ),
        )
        .returning({ id: variants.id });
      if (updated.length === 0) return null;
    }

    const subtotal = input.items.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0,
    );
    const shippingTotal = input.shippingTotal ?? 0;
    const total = subtotal + shippingTotal;
    const trackingNumber = `RL-${randomInt(20000, 99999)}`;
    const now = new Date();
    const estimatedDelivery = new Date(
      now.getTime() + 3 * 24 * 60 * 60 * 1000,
    );

    await tx.insert(orders).values({
      id: input.orderId,
      storeId: input.storeId,
      status: "paid",
      email: input.email ?? null,
      locale: input.locale,
      currency: input.currency,
      subtotal,
      shippingTotal,
      shippingRateName: input.shippingRateName ?? "Rich Logistics Standard",
      total,
      stripeAccountId: "acct_richmart_demo",
      stripeCheckoutSessionId:
        input.stripeCheckoutSessionId ?? `cs_demo_${input.orderId}`,
      trackingNumber,
      paidAt: now,
    });

    await tx.insert(orderItems).values(
      input.items.map((item) => ({
        orderId: input.orderId,
        storeId: input.storeId,
        variantId: item.variantId,
        productName: item.productName,
        variantName: item.variantName,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
      })),
    );

    const [shipment] = await tx
      .insert(shipments)
      .values({
        orderId: input.orderId,
        trackingNumber,
        carrier: "Rich Logistics",
        status: "label_created",
        origin: "Melbourne Fulfillment Center, VIC",
        destination: "Sydney Metro Hub, NSW",
        estimatedDelivery,
      })
      .returning({ id: shipments.id });

    if (shipment) {
      await tx.insert(trackingEvents).values({
        shipmentId: shipment.id,
        status: "label_created",
        location: "Melbourne Fulfillment Center, VIC",
        description:
          "RichMart demo order confirmed and Rich Logistics shipping label created.",
        timestamp: now,
      });
    }

    return { orderId: input.orderId, trackingNumber };
  });
}

export interface MemberOrderSummary {
  id: string;
  status: string;
  currency: string;
  totalCents: number;
  shippingRateName: string | null;
  trackingNumber: string | null;
  createdAt: Date;
  items: {
    productName: string;
    variantName: string;
    quantity: number;
    unitPriceCents: number;
  }[];
}

/** Lists orders belonging to a member email address, newest first. */
export async function listOrdersByEmail(
  db: Database,
  email: string,
  limit = 30,
): Promise<MemberOrderSummary[]> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return [];

  const rows = await db
    .select({
      id: orders.id,
      status: orders.status,
      currency: orders.currency,
      totalCents: orders.total,
      shippingRateName: orders.shippingRateName,
      trackingNumber: orders.trackingNumber,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .where(sql`lower(${orders.email}) = ${normalized}`)
    .orderBy(desc(orders.createdAt))
    .limit(limit);

  if (rows.length === 0) return [];

  const orderIds = rows.map((row) => row.id);
  const itemRows = await db
    .select({
      orderId: orderItems.orderId,
      productName: orderItems.productName,
      variantName: orderItems.variantName,
      quantity: orderItems.quantity,
      unitPriceCents: orderItems.unitPrice,
    })
    .from(orderItems)
    .where(inArray(orderItems.orderId, orderIds));

  const itemsByOrder = new Map<string, MemberOrderSummary["items"]>();
  for (const item of itemRows) {
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push({
      productName: item.productName,
      variantName: item.variantName,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
    });
    itemsByOrder.set(item.orderId, list);
  }

  return rows.map((row) => ({
    ...row,
    items: itemsByOrder.get(row.id) ?? [],
  }));
}

/** Lists Rich Logistics shipments linked to orders placed by a member email. */
export async function listShipmentsByEmail(
  db: Database,
  email: string,
  limit = 30,
) {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return [];

  return db
    .select({
      id: shipments.id,
      orderId: shipments.orderId,
      trackingNumber: shipments.trackingNumber,
      carrier: shipments.carrier,
      status: shipments.status,
      origin: shipments.origin,
      destination: shipments.destination,
      estimatedDelivery: shipments.estimatedDelivery,
      createdAt: shipments.createdAt,
    })
    .from(shipments)
    .innerJoin(orders, eq(shipments.orderId, orders.id))
    .where(sql`lower(${orders.email}) = ${normalized}`)
    .orderBy(desc(shipments.createdAt))
    .limit(limit);
}

/** Idempotently ensures a Rich Logistics shipment and initial event exist for an order. */
export async function ensureShipmentForOrder(
  db: Database,
  input: { orderId: string; trackingNumber?: string },
): Promise<{ trackingNumber: string; created: boolean }> {
  const existing = await getShipmentByOrderId(db, input.orderId);
  if (existing) {
    return { trackingNumber: existing.trackingNumber, created: false };
  }

  const trackingNumber = input.trackingNumber || `RL-${randomInt(20000, 99999)}`;
  const now = new Date();
  const estimatedDelivery = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

  await db.transaction(async (tx) => {
    const [shipment] = await tx
      .insert(shipments)
      .values({
        orderId: input.orderId,
        trackingNumber,
        carrier: "Rich Logistics",
        status: "label_created",
        origin: "Melbourne Fulfillment Center, VIC",
        destination: "Sydney Metro Hub, NSW",
        estimatedDelivery,
      })
      .returning({ id: shipments.id });

    if (shipment) {
      await tx.insert(trackingEvents).values({
        shipmentId: shipment.id,
        status: "label_created",
        location: "Melbourne Fulfillment Center, VIC",
        description:
          "Async SQS worker verified order and created Rich Logistics shipping label.",
        timestamp: now,
      });
    }
  });

  return { trackingNumber, created: true };
}
