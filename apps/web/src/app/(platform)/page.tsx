import { Button, buttonVariants } from "@skateshop/ui/components/button";
import { MAIN_CONTENT_ID } from "@skateshop/ui/components/skip-nav";
import { cn } from "@skateshop/ui/lib/utils";
import {
  ArrowRight,
  ExternalLink,
  Laptop,
  Luggage,
  Package,
  RotateCcw,
  Sparkles,
  Sun,
  Truck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { LandingFooter } from "@/components/landing/landing-footer";
import {
  LandingHeader,
  lightPillClassName,
  pillClassName,
} from "@/components/landing/landing-header";
import { demoStoreSlug } from "@/lib/site";

const heroShowcase = [
  {
    slug: "noise-canceling-earbuds",
    name: "Aura Wireless ANC Earbuds",
    price: "A$89.00",
    image: "/images/richmart/noise-canceling-earbuds.jpg",
  },
  {
    slug: "carry-on-tech-backpack",
    name: "Weatherproof 28L Backpack",
    price: "A$119.00",
    image: "/images/richmart/carry-on-tech-backpack.jpg",
  },
  {
    slug: "ceramic-pour-over-kettle",
    name: "Pour-Over Kettle 900ml",
    price: "A$58.00",
    image: "/images/richmart/ceramic-pour-over-kettle.jpg",
  },
  {
    slug: "usb-c-gan-charger-65w",
    name: "65W GaN USB-C Charger",
    price: "A$39.00",
    image: "/images/richmart/usb-c-gan-charger-65w.jpg",
  },
] as const;

const categories = [
  {
    slug: "electronics-tech",
    title: "Electronics & Tech",
    subtitle: "GaN chargers, wireless audio, Qi2 pads & braided cables.",
    icon: Laptop,
    image: "/images/richmart/wireless-charging-pad.jpg",
  },
  {
    slug: "home-everyday",
    title: "Home & Everyday",
    subtitle: "Laptop stands, LED desk lamps, tumblers & pour-over kettles.",
    icon: Sun,
    image: "/images/richmart/smart-desk-lamp.jpg",
  },
  {
    slug: "travel-gear",
    title: "Travel & Logistics Gear",
    subtitle: "Commuter backpacks, packing cubes, tech pouches & scales.",
    icon: Luggage,
    image: "/images/richmart/packing-cubes-set.jpg",
  },
] as const;

const featuredProducts = [
  {
    slug: "braided-usb-c-cable-2m",
    name: "Braided USB-C Fast Charge Cable (2m)",
    category: "Electronics & Tech",
    price: "A$19.00",
    image: "/images/richmart/braided-usb-c-cable-2m.jpg",
  },
  {
    slug: "digital-luggage-scale",
    name: "Rich Logistics Digital Parcel Scale",
    category: "Travel & Logistics Gear",
    price: "A$24.00",
    image: "/images/richmart/digital-luggage-scale.jpg",
  },
  {
    slug: "insulated-commuter-tumbler",
    name: "Insulated Commuter Tumbler 600ml",
    category: "Home & Everyday",
    price: "A$29.00",
    image: "/images/richmart/insulated-commuter-tumbler.jpg",
  },
  {
    slug: "tech-organizer-pouch",
    name: "Compact Tech & Cable Organizer Pouch",
    category: "Travel & Logistics Gear",
    price: "A$32.00",
    image: "/images/richmart/tech-organizer-pouch.jpg",
  },
  {
    slug: "wireless-charging-pad",
    name: "MagSnap 15W Wireless Charging Pad",
    category: "Electronics & Tech",
    price: "A$34.00",
    image: "/images/richmart/wireless-charging-pad.jpg",
  },
  {
    slug: "usb-c-gan-charger-65w",
    name: "RichMart 65W GaN USB-C Charger",
    category: "Electronics & Tech",
    price: "A$39.00",
    image: "/images/richmart/usb-c-gan-charger-65w.jpg",
  },
  {
    slug: "ergonomic-laptop-stand",
    name: "Aluminum Ergonomic Laptop Stand",
    category: "Home & Everyday",
    price: "A$49.00",
    image: "/images/richmart/ergonomic-laptop-stand.jpg",
  },
  {
    slug: "carry-on-tech-backpack",
    name: "Weatherproof 28L Commuter Backpack",
    category: "Travel & Logistics Gear",
    price: "A$119.00",
    image: "/images/richmart/carry-on-tech-backpack.jpg",
  },
] as const;

const perks = [
  {
    icon: Truck,
    title: "Fast Rich Logistics Delivery",
    detail:
      "Standard, Express & Overnight shipping across Australia with live parcel tracking.",
  },
  {
    icon: RotateCcw,
    title: "30-Day Easy Returns",
    detail:
      "Free domestic size or variant exchanges and 3–5 business day refunds.",
  },
  {
    icon: Sparkles,
    title: "Ask Rich Anytime",
    detail:
      "Tap Ask Rich in the corner to find gifts under $50, check policies, or track orders.",
  },
] as const;

export default function HomePage() {
  const logisticsUrl =
    process.env.NEXT_PUBLIC_LOGISTICS_URL?.trim().replace(/\/$/, "") || "";

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <LandingHeader />

      <main id={MAIN_CONTENT_ID} className="flex-1">
        <section className="mx-auto grid max-w-300 items-center gap-10 px-4 pt-12 pb-16 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-6">
            <p className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <Truck className="size-3.5 text-foreground" />
              Dispatched daily with Rich Logistics
            </p>
            <h1 className="mt-5 text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl lg:leading-[1.05]">
              Everyday tech, home &amp; travel essentials.
            </h1>
            <p className="mt-4 max-w-xl text-base text-muted-foreground sm:text-lg">
              Thoughtfully designed gear for your desk, commute, and next trip —
              backed by real-time Rich Logistics delivery tracking and instant
              help from Rich.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href={`/s/${demoStoreSlug}`}
                className={cn(buttonVariants({ size: "lg" }), pillClassName)}
              >
                Shop All Products
                <ArrowRight className="size-4" />
              </Link>
              {logisticsUrl ? (
                <Button
                  variant="outline"
                  size="lg"
                  className={cn(pillClassName, lightPillClassName)}
                  render={
                    <a
                      href={`${logisticsUrl}/track`}
                      target="_blank"
                      rel="noreferrer"
                    />
                  }
                >
                  <Package className="size-4" />
                  Track an Order
                  <ExternalLink className="size-3.5" />
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="lg"
                  className={cn(pillClassName, lightPillClassName)}
                  render={<Link href="/track" />}
                >
                  <Package className="size-4" />
                  Track an Order
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-6">
            {heroShowcase.map((item) => (
              <Link
                key={item.slug}
                href={`/s/${demoStoreSlug}/${item.slug}`}
                className="group overflow-hidden rounded-2xl border bg-card transition-colors hover:border-foreground/30"
              >
                <div className="relative aspect-square overflow-hidden bg-muted">
                  <Image
                    src={item.image}
                    alt={item.name}
                    fill
                    sizes="(max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-3">
                  <p className="truncate text-sm font-medium">{item.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {item.price}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="border-y bg-muted/30">
          <div className="mx-auto max-w-300 px-4 py-14 sm:px-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight">
                  Shop by Category
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Curated collections built for work, home, and travel.
                </p>
              </div>
              <Link
                href={`/s/${demoStoreSlug}`}
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                View all →
              </Link>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {categories.map((cat) => {
                const Icon = cat.icon;
                return (
                  <Link
                    key={cat.slug}
                    href={`/s/${demoStoreSlug}/collections/${cat.slug}`}
                    className="group flex items-center gap-4 rounded-2xl border bg-card p-4 transition-colors hover:border-foreground/30"
                  >
                    <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-muted">
                      <Image
                        src={cat.image}
                        alt={cat.title}
                        fill
                        sizes="80px"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-semibold">
                        <Icon className="size-4 text-muted-foreground" />
                        {cat.title}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {cat.subtitle}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-300 px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                Featured Products
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Best-sellers in stock and ready to ship from our Melbourne,
                Sydney, and Perth hubs.
              </p>
            </div>
            <Link
              href={`/s/${demoStoreSlug}`}
              className="inline-flex items-center gap-1 text-sm font-medium text-foreground hover:underline"
            >
              Browse all 12 products
              <ArrowRight className="size-3.5" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {featuredProducts.map((product) => (
              <Link
                key={product.slug}
                href={`/s/${demoStoreSlug}/${product.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border bg-card transition-colors hover:border-foreground/30"
              >
                <div className="relative aspect-square overflow-hidden bg-muted">
                  <Image
                    src={product.image}
                    alt={product.name}
                    fill
                    sizes="(max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {product.category}
                    </p>
                    <h3 className="mt-1 text-sm font-medium leading-snug">
                      {product.name}
                    </h3>
                  </div>
                  <p className="mt-3 text-sm font-semibold">{product.price}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="border-t bg-muted/30">
          <div className="mx-auto max-w-300 px-4 py-14 sm:px-6">
            <div className="grid gap-6 md:grid-cols-3">
              {perks.map((perk) => {
                const Icon = perk.icon;
                return (
                  <div
                    key={perk.title}
                    className="rounded-2xl border bg-card p-6"
                  >
                    <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
                      <Icon className="size-5" />
                    </span>
                    <h3 className="mt-4 text-base font-semibold">
                      {perk.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      {perk.detail}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
