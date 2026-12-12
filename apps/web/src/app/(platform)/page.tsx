import { Button, buttonVariants } from "@skateshop/ui/components/button";
import { MAIN_CONTENT_ID } from "@skateshop/ui/components/skip-nav";
import { cn } from "@skateshop/ui/lib/utils";
import {
  ArrowRight,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from "lucide-react";
import Link from "next/link";

import { LandingFooter } from "@/components/landing/landing-footer";
import {
  LandingHeader,
  lightPillClassName,
  pillClassName,
} from "@/components/landing/landing-header";
import { StoreLink } from "@/components/landing/store-link";
import { demoStoreSlug, landingSupportingLine } from "@/lib/site";

const sampleShipments = [
  {
    code: "RL-10001",
    route: "Melbourne VIC → Sydney NSW",
    status: "In transit",
  },
  {
    code: "RL-10002",
    route: "Sydney NSW → Brisbane QLD",
    status: "Delivered",
  },
  {
    code: "RL-10003",
    route: "Perth WA → Adelaide SA",
    status: "Out for delivery",
  },
] as const;

const capabilities = [
  {
    icon: ShoppingBag,
    title: "RichMart Storefront",
    detail:
      "Browse everyday tech, home essentials, and travel gear with real-time pricing, collections, and cart support.",
    cta: "Browse catalog",
    href: `/s/${demoStoreSlug}`,
  },
  {
    icon: Truck,
    title: "Rich Logistics Tracking",
    detail:
      "End-to-end parcel visibility from fulfillment center to front door, backed by PostgreSQL and Drizzle ORM.",
    cta: "Track RL-10001",
    href: "/track?code=RL-10001",
  },
  {
    icon: Sparkles,
    title: "Amazon Bedrock Assistant",
    detail:
      "Streaming Nova Lite chat with live database tool calling, Titan v2 policy RAG with citations, and optional Guardrails.",
    cta: "Open Ask RichMart below",
    href: "#assistant",
  },
] as const;

const stack = [
  {
    name: "Next.js App Router",
    detail: "Storefront, tracking portal, and streaming SSE API in one app",
  },
  {
    name: "Supabase & Drizzle",
    detail: "Products, orders, Rich Logistics shipments, and chat history",
  },
  {
    name: "Amazon Bedrock",
    detail: "Nova Lite ConverseStream, tool calling, and Titan Embeddings v2",
  },
  {
    name: "Guardrails & RAG",
    detail: "Grounded policy citations and Free-Plan-safe architecture",
  },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <LandingHeader />

      <main id={MAIN_CONTENT_ID} className="flex-1">
        <section className="mx-auto max-w-300 px-4 pt-16 pb-14 sm:px-6 sm:pt-24 sm:pb-20">
          <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <Sparkles className="size-3.5 text-foreground" />
            RichMart Commerce + Rich Logistics + Amazon Bedrock
          </div>

          <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl sm:leading-[1.05]">
            Shop everyday essentials. Track every parcel in real time.
          </h1>

          <p className="mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
            {landingSupportingLine}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <StoreLink
              slug={demoStoreSlug}
              className={cn(buttonVariants({ size: "lg" }), pillClassName)}
            >
              Shop RichMart
              <ArrowRight className="size-4" />
            </StoreLink>
            <Button
              variant="outline"
              size="lg"
              className={cn(pillClassName, lightPillClassName)}
              render={<Link href="/track" />}
            >
              <Package className="size-4" />
              Track a parcel
            </Button>
          </div>
        </section>

        <section className="border-y bg-muted/30">
          <div className="mx-auto max-w-300 px-4 py-10 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  <Search className="size-3.5" />
                  Live Rich Logistics Samples
                </p>
                <h2 className="mt-1 text-lg font-medium">
                  Inspect a seeded shipment timeline
                </h2>
              </div>
              <Link
                href="/track"
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                Open full tracker →
              </Link>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {sampleShipments.map((shipment) => (
                <Link
                  key={shipment.code}
                  href={`/track?code=${shipment.code}`}
                  className="group rounded-xl border bg-card p-4 transition-colors hover:border-foreground/30"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold">
                      {shipment.code}
                    </span>
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                      {shipment.status}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {shipment.route}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-300 px-4 py-16 sm:px-6 sm:py-20">
          <div className="grid gap-6 md:grid-cols-3">
            {capabilities.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex flex-col justify-between rounded-2xl border bg-card p-6"
                >
                  <div>
                    <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
                      <Icon className="size-5" />
                    </span>
                    <h2 className="mt-4 text-lg font-semibold">{item.title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {item.detail}
                    </p>
                  </div>
                  <div className="mt-6">
                    {item.href.startsWith("#") ? (
                      <span className="text-sm font-medium text-muted-foreground">
                        {item.cta}
                      </span>
                    ) : (
                      <Link
                        href={item.href}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:underline"
                      >
                        {item.cta}
                        <ArrowRight className="size-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section
          id="assistant"
          className="mx-auto max-w-300 px-4 pb-20 sm:px-6"
        >
          <div className="rounded-2xl border bg-card p-6 sm:p-8">
            <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              <ShieldCheck className="size-4" />
              Built for AWS Free Plan Safety
            </div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">
              Try the Ask RichMart assistant in the bottom-right corner
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Ask it to search RichMart products under $50, track parcel{" "}
              <code className="font-mono text-foreground">RL-10001</code>,
              estimate Rich Logistics shipping to Sydney, or explain our 30-day
              return policy with source citations.
            </p>

            <dl className="mt-8 grid gap-6 border-t pt-6 sm:grid-cols-2 lg:grid-cols-4">
              {stack.map((entry) => (
                <div key={entry.name}>
                  <dt className="text-sm font-semibold">{entry.name}</dt>
                  <dd className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {entry.detail}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
