import { index, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { id, timestamps } from "./columns.ts";
import { orders } from "./orders.ts";
import { skateshop } from "./pg-schema.ts";

export const shipmentStatus = skateshop.enum("shipment_status", [
  "label_created",
  "in_transit",
  "out_for_delivery",
  "delivered",
  "exception",
]);

export type ShipmentStatus = (typeof shipmentStatus.enumValues)[number];

export const shipments = skateshop.table(
  "shipments",
  {
    id: id(),
    orderId: uuid().references(() => orders.id, { onDelete: "set null" }),
    trackingNumber: text().notNull().unique(),
    carrier: text().notNull().default("Rich Logistics"),
    status: shipmentStatus().notNull().default("label_created"),
    origin: text().notNull(),
    destination: text().notNull(),
    estimatedDelivery: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (table) => [index().on(table.orderId), index().on(table.trackingNumber)],
);

export const trackingEvents = skateshop.table(
  "tracking_events",
  {
    id: id(),
    shipmentId: uuid()
      .notNull()
      .references(() => shipments.id, { onDelete: "cascade" }),
    status: text().notNull(),
    location: text().notNull(),
    description: text().notNull(),
    timestamp: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index().on(table.shipmentId)],
);
