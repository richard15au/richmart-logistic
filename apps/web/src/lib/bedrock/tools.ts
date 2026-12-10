import type { Tool } from "@aws-sdk/client-bedrock-runtime";
import type { Database } from "@skateshop/db";

import {
  getOrderStatusSummary,
  searchCatalogProducts,
} from "@skateshop/db/assistant-queries";
import { getShipmentByTrackingNumber } from "@skateshop/db/shipments";
import { z } from "zod";

async function loadDefaultDb(): Promise<Database> {
  const mod = await import("../db.ts");
  return mod.getDb();
}

const searchProductsInputSchema = z.object({
  query: z.string().trim().max(120).optional(),
  maxPrice: z.number().positive().max(100_000).optional(),
  category: z.string().trim().max(80).optional(),
});

const getOrderStatusInputSchema = z.object({
  orderId: z.string().trim().min(1).max(120),
});

const trackShipmentInputSchema = z.object({
  trackingNumber: z.string().trim().min(1).max(64),
});

const estimateShippingInputSchema = z.object({
  weightKg: z.number().positive().max(50),
  destination: z.string().trim().min(2).max(120),
  speed: z.enum(["standard", "express", "overnight"]).default("standard"),
});

const domesticAuKeywords = [
  "australia",
  "sydney",
  "melbourne",
  "brisbane",
  "perth",
  "adelaide",
  "canberra",
  "hobart",
  "darwin",
  "nsw",
  "vic",
  "qld",
  "wa",
  "sa",
  "tas",
  "act",
  "nt",
  "au",
];

function formatMoney(cents: number, currency: string) {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100);
}

/** Calculates Rich Logistics shipping rate and delivery estimate. */
export function estimateRichLogisticsShipping(input: {
  weightKg: number;
  destination: string;
  speed: "standard" | "express" | "overnight";
}) {
  const destLower = input.destination.toLowerCase();
  const isDomestic = domesticAuKeywords.some((kw) =>
    new RegExp(`\\b${kw}\\b`, "i").test(destLower),
  );
  const billableKg = Math.max(0.5, Math.ceil(input.weightKg * 2) / 2);

  if (isDomestic) {
    const rates = {
      standard: { base: 895, perKg: 220, etaDays: "3–5 business days" },
      express: { base: 1495, perKg: 350, etaDays: "1–2 business days" },
      overnight: { base: 2495, perKg: 500, etaDays: "Next business day" },
    }[input.speed];

    const totalCents = Math.round(rates.base + billableKg * rates.perKg);
    return {
      carrier: "Rich Logistics",
      zone: "Domestic (Australia)",
      speed: input.speed,
      weightKg: input.weightKg,
      destination: input.destination,
      estimatedPrice: formatMoney(totalCents, "AUD"),
      estimatedPriceCents: totalCents,
      currency: "AUD",
      estimatedDelivery: rates.etaDays,
    };
  }

  const effectiveSpeed = input.speed === "overnight" ? "express" : input.speed;
  const rates = {
    standard: { base: 2495, perKg: 850, etaDays: "7–12 business days" },
    express: { base: 4295, perKg: 1350, etaDays: "3–5 business days" },
  }[effectiveSpeed];

  const totalCents = Math.round(rates.base + billableKg * rates.perKg);
  return {
    carrier: "Rich Logistics International",
    zone: "International",
    speed: effectiveSpeed,
    note:
      input.speed === "overnight"
        ? "Overnight is domestic-only; quoted International Express instead."
        : undefined,
    weightKg: input.weightKg,
    destination: input.destination,
    estimatedPrice: formatMoney(totalCents, "AUD"),
    estimatedPriceCents: totalCents,
    currency: "AUD",
    estimatedDelivery: rates.etaDays,
  };
}

/** Tool specifications registered with Amazon Bedrock ConverseStream. */
export const bedrockToolDefinitions: Tool[] = [
  {
    toolSpec: {
      name: "search_products",
      description:
        "Search the RichMart product catalog by keyword, maximum price in major currency units (e.g. 50 for $50), or collection/category name.",
      inputSchema: {
        json: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Search keyword for product name or description.",
            },
            maxPrice: {
              type: "number",
              description: "Maximum price in major units (for example 50 for $50).",
            },
            category: {
              type: "string",
              description: "Optional collection or category name.",
            },
          },
        },
      },
    },
  },
  {
    toolSpec: {
      name: "get_order_status",
      description:
        "Retrieve a RichMart order's status, items, total, and linked Rich Logistics tracking number using its order ID.",
      inputSchema: {
        json: {
          type: "object",
          properties: {
            orderId: {
              type: "string",
              description: "The UUID of the RichMart order.",
            },
          },
          required: ["orderId"],
        },
      },
    },
  },
  {
    toolSpec: {
      name: "track_shipment",
      description:
        "Look up live Rich Logistics shipment status, origin, destination, estimated delivery, and tracking checkpoints by tracking number (e.g. RL-10001).",
      inputSchema: {
        json: {
          type: "object",
          properties: {
            trackingNumber: {
              type: "string",
              description: "Rich Logistics tracking number such as RL-10001.",
            },
          },
          required: ["trackingNumber"],
        },
      },
    },
  },
  {
    toolSpec: {
      name: "estimate_shipping",
      description:
        "Calculate a Rich Logistics shipping quote and delivery time estimate from parcel weight in kg, destination, and delivery speed.",
      inputSchema: {
        json: {
          type: "object",
          properties: {
            weightKg: {
              type: "number",
              description: "Parcel weight in kilograms (up to 50 kg).",
            },
            destination: {
              type: "string",
              description: "Destination city, state, or country.",
            },
            speed: {
              type: "string",
              enum: ["standard", "express", "overnight"],
              description: "Desired shipping speed.",
            },
          },
          required: ["weightKg", "destination"],
        },
      },
    },
  },
];

export interface ToolExecutionResult {
  status: "success" | "error";
  data: Record<string, unknown>;
}

/** Executes a single validated server-side Bedrock tool call. */
export async function executeBedrockTool(
  name: string,
  rawInput: unknown,
  resolveDb: () => Promise<Database> = loadDefaultDb,
): Promise<ToolExecutionResult> {
  try {
    if (name === "estimate_shipping") {
      const parsed = estimateShippingInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return {
          status: "error",
          data: { error: parsed.error.issues[0]?.message ?? "Invalid input." },
        };
      }
      return {
        status: "success",
        data: estimateRichLogisticsShipping(parsed.data),
      };
    }

    if (name === "search_products") {
      const parsed = searchProductsInputSchema.safeParse(rawInput ?? {});
      if (!parsed.success) {
        return {
          status: "error",
          data: { error: parsed.error.issues[0]?.message ?? "Invalid input." },
        };
      }
      const db = await resolveDb();
      const products = await searchCatalogProducts(db, {
        query: parsed.data.query,
        maxPriceCents:
          parsed.data.maxPrice !== undefined
            ? Math.round(parsed.data.maxPrice * 100)
            : undefined,
        category: parsed.data.category,
      });
      return {
        status: "success",
        data: {
          count: products.length,
          products: products.map((item) => ({
            name: item.name,
            storeName: item.storeName,
            price: formatMoney(item.minPriceCents, item.currency),
            inStock: item.inStock,
            link: item.path,
          })),
        },
      };
    }

    if (name === "get_order_status") {
      const parsed = getOrderStatusInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return {
          status: "error",
          data: { error: parsed.error.issues[0]?.message ?? "Invalid input." },
        };
      }
      const db = await resolveDb();
      const summary = await getOrderStatusSummary(db, parsed.data.orderId);
      if (!summary) {
        return {
          status: "success",
          data: {
            found: false,
            message: `No RichMart order found for ID "${parsed.data.orderId}".`,
          },
        };
      }
      return {
        status: "success",
        data: {
          found: true,
          orderId: summary.orderId,
          status: summary.status,
          total: formatMoney(summary.totalCents, summary.currency),
          trackingNumber: summary.trackingNumber,
          shipmentStatus: summary.shipmentStatus,
          destination: summary.destination,
          items: summary.items.map((item) => ({
            name: `${item.productName} (${item.variantName})`,
            quantity: item.quantity,
            unitPrice: formatMoney(item.unitPriceCents, summary.currency),
          })),
        },
      };
    }

    if (name === "track_shipment") {
      const parsed = trackShipmentInputSchema.safeParse(rawInput);
      if (!parsed.success) {
        return {
          status: "error",
          data: { error: parsed.error.issues[0]?.message ?? "Invalid input." },
        };
      }
      const db = await resolveDb();
      const shipment = await getShipmentByTrackingNumber(
        db,
        parsed.data.trackingNumber,
      );
      if (!shipment) {
        return {
          status: "success",
          data: {
            found: false,
            message: `No Rich Logistics shipment found for "${parsed.data.trackingNumber}".`,
          },
        };
      }
      const latestEvent = shipment.events[0] ?? null;
      return {
        status: "success",
        data: {
          found: true,
          trackingNumber: shipment.trackingNumber,
          carrier: shipment.carrier,
          status: shipment.status,
          origin: shipment.origin,
          destination: shipment.destination,
          estimatedDelivery: shipment.estimatedDelivery?.toISOString() ?? null,
          trackUrl: `/track?code=${encodeURIComponent(shipment.trackingNumber)}`,
          latestCheckpoint: latestEvent
            ? {
                status: latestEvent.status,
                location: latestEvent.location,
                description: latestEvent.description,
                timestamp: latestEvent.timestamp.toISOString(),
              }
            : null,
          events: shipment.events.map((event) => ({
            status: event.status,
            location: event.location,
            description: event.description,
            timestamp: event.timestamp.toISOString(),
          })),
        },
      };
    }

    return {
      status: "error",
      data: { error: `Unknown tool "${name}".` },
    };
  } catch (error) {
    return {
      status: "error",
      data: {
        error:
          error instanceof Error
            ? error.message
            : "Database or tool execution failed.",
      },
    };
  }
}
