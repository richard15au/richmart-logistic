import { desc, eq } from "drizzle-orm";

import type { Database } from "./index.ts";

import { shipments, trackingEvents } from "./schema/index.ts";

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
