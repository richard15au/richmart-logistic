import { listShipments } from "@skateshop/db/shipments";
import { Badge } from "@skateshop/ui/components/badge";
import { Button } from "@skateshop/ui/components/button";
import { Input } from "@skateshop/ui/components/input";
import { ArrowRight, Package, Search, Truck } from "lucide-react";
import Link from "next/link";

import { RateCalculator } from "@/components/rate-calculator";
import { getLogisticsDb } from "@/lib/db";

export const dynamic = "force-dynamic";

const statusLabel: Record<string, string> = {
  label_created: "Label created",
  in_transit: "In transit",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  exception: "Delivery exception",
};

export default async function LogisticsHomePage() {
  let recent: Awaited<ReturnType<typeof listShipments>> = [];
  try {
    recent = await listShipments(getLogisticsDb(), 6);
  } catch {
    recent = [];
  }

  return (
    <main className="mx-auto max-w-5xl space-y-12 px-4 py-12 sm:px-6 sm:py-16">
      <section className="space-y-6">
        <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
          <Truck className="size-3.5 text-foreground" />
          Rich Logistics Carrier Portal
        </div>
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
          Track every RichMart parcel from depot to doorstep.
        </h1>
        <p className="max-w-xl text-base text-muted-foreground">
          Enter your Rich Logistics tracking number below for live checkpoint
          milestones, delivery ETAs, and domestic or international rate quotes.
        </p>

        <form action="/track" method="get" className="flex max-w-xl gap-2">
          <Input
            name="code"
            placeholder="Enter tracking number (e.g. RL-10001)"
            aria-label="Tracking number"
            className="font-mono"
          />
          <Button type="submit">
            <Search className="size-4" />
            Track
          </Button>
        </form>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Package className="size-4 text-muted-foreground" />
            Recent Shipments
          </h2>
          <Link
            href="/track"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Full tracker
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {recent.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((shipment) => (
              <Link
                key={shipment.id}
                href={`/track?code=${encodeURIComponent(shipment.trackingNumber)}`}
                className="rounded-xl border bg-card p-4 transition-colors hover:border-foreground/30"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold">
                    {shipment.trackingNumber}
                  </span>
                  <Badge variant="secondary">
                    {statusLabel[shipment.status] ?? shipment.status}
                  </Badge>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {shipment.origin} → {shipment.destination}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
            Connect <code className="font-mono text-foreground">DATABASE_URL</code>{" "}
            to view live Rich Logistics shipments from Supabase.
          </div>
        )}
      </section>

      <section id="calculator">
        <RateCalculator />
      </section>
    </main>
  );
}
