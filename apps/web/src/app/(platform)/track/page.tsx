import type { Metadata } from "next";

import { getShipmentByTrackingNumber } from "@skateshop/db/shipments";
import { Badge } from "@skateshop/ui/components/badge";
import { Button } from "@skateshop/ui/components/button";
import { Input } from "@skateshop/ui/components/input";
import { MAIN_CONTENT_ID } from "@skateshop/ui/components/skip-nav";
import { CheckCircle2, Package, Search, Truck } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { LandingHeader } from "@/components/landing/landing-header";
import { getDb } from "@/lib/db";

export const instant = false;

export const metadata: Metadata = {
  title: "Track Parcel",
  description: "Track your Rich Logistics shipment in real time.",
};

const sampleCodes = ["RL-10001", "RL-10002", "RL-10003"] as const;

const statusLabel: Record<string, string> = {
  label_created: "Label created",
  in_transit: "In transit",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  exception: "Delivery exception",
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-AU", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

async function TrackingResult({ code }: { code: string }) {
  let shipment = null;
  let dbError = false;

  try {
    const db = await getDb();
    shipment = await getShipmentByTrackingNumber(db, code);
  } catch {
    dbError = true;
  }

  if (dbError) {
    return (
      <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        Database connection is not configured yet. Set{" "}
        <code className="font-mono text-foreground">DATABASE_URL</code> in{" "}
        <code className="font-mono text-foreground">apps/web/.env.local</code>{" "}
        and run <code className="font-mono text-foreground">db:migrate</code>{" "}
        and <code className="font-mono text-foreground">db:seed:richmart</code>.
      </div>
    );
  }

  if (!shipment) {
    return (
      <div className="rounded-xl border bg-card p-6">
        <p className="font-medium">No shipment found for &ldquo;{code}&rdquo;</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Check the tracking number and try again, or try one of the seeded
          Rich Logistics samples above.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 rounded-xl border bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {shipment.carrier}
          </p>
          <h2 className="mt-1 font-mono text-xl font-semibold">
            {shipment.trackingNumber}
          </h2>
        </div>
        <Badge variant="secondary">
          {statusLabel[shipment.status] ?? shipment.status}
        </Badge>
      </div>

      <dl className="grid gap-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-muted-foreground">Origin</dt>
          <dd className="mt-0.5 font-medium">{shipment.origin}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Destination</dt>
          <dd className="mt-0.5 font-medium">{shipment.destination}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Estimated delivery</dt>
          <dd className="mt-0.5 font-medium">
            {shipment.estimatedDelivery
              ? formatDate(shipment.estimatedDelivery)
              : "Pending"}
          </dd>
        </div>
      </dl>

      <div>
        <h3 className="flex items-center gap-2 text-sm font-medium">
          <Truck className="size-4 text-muted-foreground" />
          Tracking history
        </h3>
        <ol className="mt-4 space-y-4 border-s ps-4">
          {shipment.events.map((event) => (
            <li key={event.id} className="relative">
              <span className="absolute -inset-s-5.25 top-1.5 size-2 rounded-full bg-foreground" />
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-medium">
                  {statusLabel[event.status] ?? event.status} — {event.location}
                </p>
                <time className="text-xs text-muted-foreground">
                  {formatDate(event.timestamp)}
                </time>
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {event.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; order?: string }>;
}) {
  const { code: rawCode, order: rawOrder } = await searchParams;
  const code = rawCode?.trim().toUpperCase() ?? "";
  const orderId = rawOrder?.trim() ?? "";

  return (
    <div className="min-h-screen bg-background">
      <LandingHeader />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6"
      >
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Package className="size-4" />
          Rich Logistics
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Track your parcel
        </h1>
        <p className="mt-2 text-muted-foreground">
          Enter a Rich Logistics tracking number to see live delivery milestones
          and estimated arrival.
        </p>

        {orderId ? (
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-500" />
            <div>
              <p className="font-medium text-foreground">
                RichMart demo order confirmed!
              </p>
              <p className="mt-0.5 text-muted-foreground">
                Order ID:{" "}
                <code className="font-mono text-foreground">{orderId}</code>.
                Your Rich Logistics label is live below — try asking{" "}
                <strong className="text-foreground">Ask RichMart</strong> to
                track it or check your order status.
              </p>
            </div>
          </div>
        ) : null}

        <form action="/track" method="get" className="mt-6 flex gap-2">
          <Input
            name="code"
            defaultValue={code}
            placeholder="e.g. RL-10001"
            aria-label="Tracking number"
            className="font-mono"
          />
          <Button type="submit">
            <Search className="size-4" />
            Track
          </Button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>Try a sample:</span>
          {sampleCodes.map((sample) => (
            <Link
              key={sample}
              href={`/track?code=${sample}`}
              className="rounded-md border px-2 py-0.5 font-mono text-foreground transition-colors hover:bg-muted"
            >
              {sample}
            </Link>
          ))}
        </div>

        <div className="mt-8">
          {code ? (
            <Suspense
              fallback={
                <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
                  Looking up {code}…
                </div>
              }
            >
              <TrackingResult code={code} />
            </Suspense>
          ) : (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              Enter a Rich Logistics tracking number above to view shipment
              details.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
