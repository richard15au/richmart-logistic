import type { Metadata } from "next";

import { getOrderStatusSummary } from "@skateshop/db/assistant-queries";
import { Button } from "@skateshop/ui/components/button";
import { MAIN_CONTENT_ID } from "@skateshop/ui/components/skip-nav";
import {
  CheckCircle2,
  ExternalLink,
  Package,
  ShoppingBag,
} from "lucide-react";
import Link from "next/link";

import { LandingHeader } from "@/components/landing/landing-header";
import { getDb } from "@/lib/db";
import { demoStoreSlug } from "@/lib/site";

export const instant = false;

export const metadata: Metadata = {
  title: "Order Confirmed",
  description: "Your RichMart order has been confirmed.",
};

function formatMoney(cents: number, currency: string) {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100);
}

export default async function OrderConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; code?: string }>;
}) {
  const { order: rawOrder, code: rawCode } = await searchParams;
  const orderId = rawOrder?.trim() ?? "";
  const trackingCode = rawCode?.trim().toUpperCase() ?? "";

  let summary = null;
  if (orderId) {
    try {
      const db = await getDb();
      summary = await getOrderStatusSummary(db, orderId);
    } catch {
      summary = null;
    }
  }

  const finalTracking = summary?.trackingNumber ?? trackingCode;
  const logisticsBase = process.env.NEXT_PUBLIC_LOGISTICS_URL?.trim().replace(
    /\/$/,
    "",
  );
  const trackHref = finalTracking
    ? logisticsBase
      ? `${logisticsBase}/track?code=${encodeURIComponent(finalTracking)}`
      : `/track?code=${encodeURIComponent(finalTracking)}`
    : logisticsBase || "/track";
  const isExternalTrack = Boolean(logisticsBase);

  return (
    <div className="min-h-dvh bg-background">
      <LandingHeader />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16"
      >
        <div className="rounded-2xl border bg-card p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
              <CheckCircle2 className="size-5" />
            </span>
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                RichMart Order Receipt
              </p>
              <h1 className="text-2xl font-semibold tracking-tight">
                Thank you for your order!
              </h1>
            </div>
          </div>

          <p className="mt-4 text-sm text-muted-foreground">
            Your RichMart demo order is confirmed and handed off to{" "}
            <strong className="text-foreground">Rich Logistics</strong> for
            fulfillment.
          </p>

          <dl className="mt-6 grid gap-4 rounded-xl border bg-muted/30 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">Order ID</dt>
              <dd className="mt-0.5 break-all font-mono text-xs font-medium">
                {summary?.orderId ?? (orderId || "Confirmed")}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">
                Rich Logistics Tracking
              </dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold">
                {finalTracking || "Pending"}
              </dd>
            </div>
          </dl>

          {summary && summary.items.length > 0 ? (
            <div className="mt-6 border-t pt-5">
              <h2 className="text-sm font-semibold">Items ordered</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {summary.items.map((item, index) => (
                  <li
                    key={`${item.productName}-${index}`}
                    className="flex items-center justify-between gap-4"
                  >
                    <span className="text-muted-foreground">
                      {item.quantity} × {item.productName} ({item.variantName})
                    </span>
                    <span className="font-medium">
                      {formatMoney(
                        item.unitPriceCents * item.quantity,
                        summary.currency,
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between border-t pt-3 text-sm font-semibold">
                <span>Total paid (incl. shipping)</span>
                <span>{formatMoney(summary.totalCents, summary.currency)}</span>
              </div>
            </div>
          ) : null}

          <div className="mt-8 flex flex-wrap gap-3">
            {isExternalTrack ? (
              <Button
                render={
                  <a href={trackHref} target="_blank" rel="noreferrer" />
                }
              >
                <Package className="size-4" />
                Track on Rich Logistics
                <ExternalLink className="size-3.5" />
              </Button>
            ) : (
              <Button render={<Link href={trackHref} />}>
                <Package className="size-4" />
                Track with Rich Logistics
              </Button>
            )}

            <Button
              variant="outline"
              render={<Link href={`/s/${demoStoreSlug}`} />}
            >
              <ShoppingBag className="size-4" />
              Continue shopping
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
