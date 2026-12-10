import { and, asc, eq, exists, ilike, lte, or, sql } from "drizzle-orm";

import type { Database } from "./index.ts";

import {
  collectionTranslations,
  orderItems,
  orders,
  productCollections,
  products,
  productTranslations,
  stores,
  variants,
} from "./schema/index.ts";
import { getShipmentByOrderId } from "./shipments.ts";

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CatalogSearchResult {
  id: string;
  name: string;
  description: string | null;
  slug: string;
  storeSlug: string;
  storeName: string;
  currency: string;
  minPriceCents: number;
  inStock: boolean;
  path: string;
}

export interface OrderStatusSummary {
  orderId: string;
  status: string;
  currency: string;
  totalCents: number;
  createdAt: Date;
  shippedAt: Date | null;
  trackingNumber: string | null;
  shipmentStatus: string | null;
  destination: string | null;
  items: {
    productName: string;
    variantName: string;
    quantity: number;
    unitPriceCents: number;
  }[];
}

/** Searches active storefront products by keyword, max price, and collection. */
export async function searchCatalogProducts(
  db: Database,
  input: {
    query?: string;
    maxPriceCents?: number;
    category?: string;
    limit?: number;
  } = {},
): Promise<CatalogSearchResult[]> {
  const limit = Math.min(Math.max(input.limit ?? 8, 1), 20);
  const query = input.query?.trim();
  const category = input.category?.trim();

  const conditions = [
    eq(products.status, "active"),
    eq(productTranslations.locale, stores.defaultLocale),
  ];

  if (query) {
    const pattern = `%${query}%`;
    const match = or(
      ilike(productTranslations.name, pattern),
      ilike(productTranslations.description, pattern),
    );
    if (match) conditions.push(match);
  }

  if (category) {
    const catPattern = `%${category}%`;
    conditions.push(
      exists(
        db
          .select({ id: productCollections.collectionId })
          .from(productCollections)
          .innerJoin(
            collectionTranslations,
            and(
              eq(
                collectionTranslations.collectionId,
                productCollections.collectionId,
              ),
              eq(collectionTranslations.locale, stores.defaultLocale),
            ),
          )
          .where(
            and(
              eq(productCollections.productId, products.id),
              or(
                ilike(collectionTranslations.name, catPattern),
                ilike(collectionTranslations.slug, catPattern),
              ),
            ),
          ),
      ),
    );
  }

  const minPriceExpr = sql<number>`min(${variants.price})::int`;
  const totalInventoryExpr = sql<number>`coalesce(sum(${variants.inventory}), 0)::int`;

  const baseQuery = db
    .select({
      id: products.id,
      name: productTranslations.name,
      description: productTranslations.description,
      slug: productTranslations.slug,
      storeSlug: stores.slug,
      storeName: stores.name,
      currency: stores.currency,
      minPriceCents: minPriceExpr,
      totalInventory: totalInventoryExpr,
    })
    .from(products)
    .innerJoin(stores, eq(stores.id, products.storeId))
    .innerJoin(
      productTranslations,
      and(
        eq(productTranslations.productId, products.id),
        eq(productTranslations.storeId, products.storeId),
      ),
    )
    .innerJoin(
      variants,
      and(
        eq(variants.productId, products.id),
        eq(variants.storeId, products.storeId),
      ),
    )
    .where(and(...conditions))
    .groupBy(
      products.id,
      productTranslations.name,
      productTranslations.description,
      productTranslations.slug,
      stores.slug,
      stores.name,
      stores.currency,
    );

  const rows =
    input.maxPriceCents !== undefined
      ? await baseQuery
          .having(lte(minPriceExpr, input.maxPriceCents))
          .orderBy(asc(minPriceExpr))
          .limit(limit)
      : await baseQuery.orderBy(asc(minPriceExpr)).limit(limit);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    slug: row.slug,
    storeSlug: row.storeSlug,
    storeName: row.storeName,
    currency: row.currency,
    minPriceCents: row.minPriceCents,
    inStock: row.totalInventory > 0,
    path: `/s/${row.storeSlug}/${row.slug}`,
  }));
}

/** Retrieves non-sensitive order status details and linked Rich Logistics tracking info. */
export async function getOrderStatusSummary(
  db: Database,
  orderId: string,
): Promise<OrderStatusSummary | null> {
  const trimmed = orderId.trim();
  if (!uuidRegex.test(trimmed)) return null;

  const [order] = await db
    .select({
      id: orders.id,
      status: orders.status,
      currency: orders.currency,
      total: orders.total,
      createdAt: orders.createdAt,
      shippedAt: orders.shippedAt,
      trackingNumber: orders.trackingNumber,
      shippingAddress: orders.shippingAddress,
    })
    .from(orders)
    .where(eq(orders.id, trimmed))
    .limit(1);

  if (!order) return null;

  const [items, shipment] = await Promise.all([
    db
      .select({
        productName: orderItems.productName,
        variantName: orderItems.variantName,
        quantity: orderItems.quantity,
        unitPriceCents: orderItems.unitPrice,
      })
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id)),
    getShipmentByOrderId(db, order.id),
  ]);

  const address = order.shippingAddress;
  const destination =
    shipment?.destination ??
    (address ? [address.city, address.country].filter(Boolean).join(", ") : null);

  return {
    orderId: order.id,
    status: order.status,
    currency: order.currency,
    totalCents: order.total,
    createdAt: order.createdAt,
    shippedAt: order.shippedAt,
    trackingNumber: shipment?.trackingNumber ?? order.trackingNumber ?? null,
    shipmentStatus: shipment?.status ?? null,
    destination,
    items,
  };
}
