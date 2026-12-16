import type { Metadata } from "next";

import { listOrdersByEmail } from "@skateshop/db/shipments";
import { Badge } from "@skateshop/ui/components/badge";
import { Button } from "@skateshop/ui/components/button";
import { MAIN_CONTENT_ID } from "@skateshop/ui/components/skip-nav";
import { LogOut, Package, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { LandingHeader } from "@/components/landing/landing-header";
import { getCognitoMember } from "@/lib/cognito";
import { getDb } from "@/lib/db";
import { demoStoreSlug } from "@/lib/site";

import { signOutMemberAction } from "../actions";

export const instant = false;

export const metadata: Metadata = {
  title: "My Orders",
  description: "View your RichMart orders and Rich Logistics tracking numbers.",
};

function formatMoney(cents: number, currency: string) {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100);
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-AU", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default async function MemberOrdersPage() {
  const member = await getCognitoMember();
  if (!member) {
    redirect("/member/sign-in");
  }

  let memberOrders: Awaited<ReturnType<typeof listOrdersByEmail>> = [];
  try {
    const db = await getDb();
    memberOrders = await listOrdersByEmail(db, member.email);
  } catch {
    memberOrders = [];
  }

  const logisticsBase = process.env.NEXT_PUBLIC_LOGISTICS_URL?.trim().replace(
    /\/$/,
    "",
  );

  return (
    <div className="min-h-dvh bg-background">
      <LandingHeader />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto max-w-4xl px-4 py-12 sm:px-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-6">
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Member Account · Amazon Cognito
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">
              {member.name ? `Welcome, ${member.name}` : "My Orders"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{member.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              render={<Link href={`/s/${demoStoreSlug}`} />}
            >
              <ShoppingBag className="size-4" />
              Shop RichMart
            </Button>
            <form action={signOutMemberAction}>
              <Button variant="outline" size="sm" type="submit">
                <LogOut className="size-4" />
                Sign out
              </Button>
            </form>
          </div>
        </div>

        <section className="mt-8">
          <h2 className="text-lg font-semibold">Your RichMart Orders</h2>
          {memberOrders.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed p-8 text-center">
              <p className="font-medium">No orders yet for {member.email}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Place an order on RichMart while signed in and it will appear
                here with live Rich Logistics tracking.
              </p>
              <Button
                className="mt-4"
                render={<Link href={`/s/${demoStoreSlug}`} />}
              >
                Browse RichMart
              </Button>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {memberOrders.map((order) => {
                const trackHref = order.trackingNumber
                  ? logisticsBase
                    ? `${logisticsBase}/track?code=${encodeURIComponent(order.trackingNumber)}`
                    : `/track?code=${encodeURIComponent(order.trackingNumber)}`
                  : null;
                return (
                  <div
                    key={order.id}
                    className="rounded-2xl border bg-card p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                      <div>
                        <p className="font-mono text-xs text-muted-foreground">
                          Order {order.id}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {formatDate(order.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">{order.status}</Badge>
                        <span className="text-sm font-semibold">
                          {formatMoney(order.totalCents, order.currency)}
                        </span>
                      </div>
                    </div>

                    {order.items.length > 0 ? (
                      <ul className="mt-3 space-y-1.5 text-sm">
                        {order.items.map((item, idx) => (
                          <li
                            key={`${order.id}-${idx}`}
                            className="flex items-center justify-between gap-4"
                          >
                            <span className="text-muted-foreground">
                              {item.quantity} × {item.productName} (
                              {item.variantName})
                            </span>
                            <span>
                              {formatMoney(
                                item.unitPriceCents * item.quantity,
                                order.currency,
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    {order.trackingNumber && trackHref ? (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                        <span className="text-xs text-muted-foreground">
                          Rich Logistics:{" "}
                          <strong className="font-mono text-foreground">
                            {order.trackingNumber}
                          </strong>
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          render={
                            logisticsBase ? (
                              <a
                                href={trackHref}
                                target="_blank"
                                rel="noreferrer"
                              />
                            ) : (
                              <Link href={trackHref} />
                            )
                          }
                        >
                          <Package className="size-3.5" />
                          Track parcel
                        </Button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
