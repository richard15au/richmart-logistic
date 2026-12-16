import type { Metadata } from "next";

import { listShipmentsByEmail } from "@skateshop/db/shipments";
import { Badge } from "@skateshop/ui/components/badge";
import { Button } from "@skateshop/ui/components/button";
import { ArrowRight, LogOut, Package } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getCognitoMember } from "@/lib/cognito";
import { getLogisticsDb } from "@/lib/db";

import { signOutMemberAction } from "../actions";

export const metadata: Metadata = {
  title: "My Shipments",
  description: "View all Rich Logistics parcels linked to your member account.",
};

const statusLabel: Record<string, string> = {
  label_created: "Label created",
  in_transit: "In transit",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  exception: "Delivery exception",
};

export default async function MemberShipmentsPage() {
  const member = await getCognitoMember();
  if (!member) {
    redirect("/member/sign-in");
  }

  let memberShipments: Awaited<ReturnType<typeof listShipmentsByEmail>> = [];
  try {
    const db = getLogisticsDb();
    memberShipments = await listShipmentsByEmail(db, member.email);
  } catch {
    memberShipments = [];
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-6">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Member Account · Amazon Cognito
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            {member.name ? `${member.name}'s Shipments` : "My Shipments"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{member.email}</p>
        </div>
        <form action={signOutMemberAction}>
          <Button variant="outline" size="sm" type="submit">
            <LogOut className="size-4" />
            Sign out
          </Button>
        </form>
      </div>

      <section className="mt-8">
        {memberShipments.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-8 text-center">
            <p className="font-medium">No shipments yet for {member.email}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Place an order on RichMart while signed in with this email and
              your Rich Logistics parcel will appear here automatically.
            </p>
            <Button className="mt-4" render={<Link href="/track" />}>
              Track by code
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {memberShipments.map((shipment) => (
              <Link
                key={shipment.id}
                href={`/track?code=${encodeURIComponent(shipment.trackingNumber)}`}
                className="group rounded-2xl border bg-card p-5 transition-colors hover:border-foreground/30"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-mono text-sm font-semibold">
                    <Package className="size-4 text-muted-foreground" />
                    {shipment.trackingNumber}
                  </span>
                  <Badge variant="secondary">
                    {statusLabel[shipment.status] ?? shipment.status}
                  </Badge>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                  {shipment.origin} → {shipment.destination}
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-foreground">
                  View timeline
                  <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
