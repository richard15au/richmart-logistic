import { getOrderStatusSummary } from "@skateshop/db/assistant-queries";
import { getCheckoutStore, listCheckoutVariants } from "@skateshop/db/checkout";
import { createDemoOrderWithShipment } from "@skateshop/db/shipments";
import { NextResponse } from "next/server";

import { emptyCart } from "@/lib/cart";
import { writeCart } from "@/lib/cart-cookie";
import { publishOrderPlacedEvent } from "@/lib/aws/sqs";
import { getDb } from "@/lib/db";
import { invalidateSearchCache } from "@/lib/redis";
import { demoStoreSlug } from "@/lib/site";
import { getStripe } from "@/lib/stripe";

interface CompactCartItem {
  v: string;
  q: number;
}

function parseCompactItems(raw: string | undefined): CompactCartItem[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is CompactCartItem =>
        Boolean(entry) &&
        typeof entry === "object" &&
        typeof (entry as CompactCartItem).v === "string" &&
        typeof (entry as CompactCartItem).q === "number" &&
        (entry as CompactCartItem).q > 0,
    );
  } catch {
    return [];
  }
}

function getPublicOrigin(request: Request, fallback: string) {
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  if (!forwardedHost) return fallback;
  const proto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  return `${proto}://${forwardedHost}`;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const publicOrigin = getPublicOrigin(request, url.origin);
  const sessionId = url.searchParams.get("session_id")?.trim();
  const fallbackUrl = new URL(`/s/${demoStoreSlug}/cart`, publicOrigin);

  if (!sessionId || !process.env.STRIPE_SECRET_KEY?.trim()) {
    return NextResponse.redirect(fallbackUrl);
  }

  let session;
  try {
    session = await getStripe().checkout.sessions.retrieve(sessionId);
  } catch {
    return NextResponse.redirect(fallbackUrl);
  }

  if (session.payment_status !== "paid") {
    return NextResponse.redirect(fallbackUrl);
  }

  const meta = session.metadata ?? {};
  const orderId = meta.orderId?.trim();
  const storeId = meta.storeId?.trim();
  const locale = meta.locale?.trim() || "en";
  const compactItems = parseCompactItems(meta.items);

  if (!orderId || !storeId || compactItems.length === 0) {
    return NextResponse.redirect(fallbackUrl);
  }

  const db = await getDb();
  const existing = await getOrderStatusSummary(db, orderId);
  if (existing) {
    await writeCart(storeId, emptyCart);
    const confirmedUrl = new URL("/order-confirmed", publicOrigin);
    confirmedUrl.searchParams.set("order", existing.orderId);
    if (existing.trackingNumber) {
      confirmedUrl.searchParams.set("code", existing.trackingNumber);
    }
    return NextResponse.redirect(confirmedUrl);
  }

  const store = await getCheckoutStore(db, storeId);
  if (!store) {
    return NextResponse.redirect(fallbackUrl);
  }

  // Always reload unit prices from the database rather than trusting session metadata.
  const variants = await listCheckoutVariants(
    db,
    { id: store.id, defaultLocale: locale },
    locale,
    compactItems.map((item) => item.v),
  );
  const items = compactItems.flatMap((entry) => {
    const variant = variants.find((candidate) => candidate.id === entry.v);
    if (!variant) return [];
    return [
      {
        variantId: variant.id,
        productName: variant.productName,
        variantName: variant.variantName,
        unitPrice: variant.price,
        quantity: entry.q,
      },
    ];
  });

  if (items.length === 0) {
    return NextResponse.redirect(fallbackUrl);
  }

  const shippingTotal =
    session.shipping_cost?.amount_total ?? Number(meta.shippingTotal ?? 0);
  const placed = await createDemoOrderWithShipment(db, {
    orderId,
    storeId,
    locale,
    currency: store.currency,
    email: session.customer_details?.email ?? session.customer_email ?? null,
    shippingTotal: Number.isFinite(shippingTotal) ? shippingTotal : 0,
    shippingRateName: meta.shippingRateName || "Rich Logistics Standard",
    stripeCheckoutSessionId: session.id,
    items,
  });

  await Promise.all([
    writeCart(storeId, emptyCart),
    invalidateSearchCache(demoStoreSlug),
    publishOrderPlacedEvent({
      type: "order.placed",
      orderId: placed?.orderId ?? orderId,
      storeId,
      trackingNumber: placed?.trackingNumber,
      email: session.customer_details?.email ?? session.customer_email ?? null,
      currency: store.currency,
      createdAt: new Date().toISOString(),
    }),
  ]);

  const confirmedUrl = new URL("/order-confirmed", publicOrigin);
  confirmedUrl.searchParams.set("order", placed?.orderId ?? orderId);
  if (placed?.trackingNumber) {
    confirmedUrl.searchParams.set("code", placed.trackingNumber);
  }
  return NextResponse.redirect(confirmedUrl);
}
