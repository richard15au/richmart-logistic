import "@skateshop/ui/globals.css";
import type { Metadata } from "next";

import { ExternalLink, Truck } from "lucide-react";
import Link from "next/link";

import { RichChatWidget } from "@/components/rich-chat-widget";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = {
  title: { default: "Rich Logistics", template: "%s · Rich Logistics" },
  description:
    "Track Rich Logistics parcels in real time and estimate domestic or international shipping rates.",
};

const richMartUrl =
  process.env.NEXT_PUBLIC_RICHMART_URL?.trim() ||
  "https://richmart.amplify.app/s/richmart";

function getRichMartOrigin(url: string) {
  try {
    return new URL(url).origin;
  } catch {
    return "https://richmart.amplify.app";
  }
}

export default function LogisticsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className="dark font-sans antialiased"
    >
      <body className="flex min-h-dvh flex-col bg-background text-foreground">
        <header className="border-b bg-card/60 backdrop-blur-sm">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-base font-semibold tracking-tight"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Truck className="size-4" />
              </span>
              Rich Logistics
            </Link>
            <nav
              aria-label="Primary"
              className="flex items-center gap-4 text-sm text-muted-foreground"
            >
              <Link
                href="/track"
                className="transition-colors hover:text-foreground"
              >
                Track parcel
              </Link>
              <Link
                href="/#calculator"
                className="hidden transition-colors hover:text-foreground sm:inline"
              >
                Rate calculator
              </Link>
              <Link
                href="/member/shipments"
                className="transition-colors hover:text-foreground"
              >
                My Shipments
              </Link>
              <ThemeToggle />
              <a
                href={richMartUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                Shop RichMart
                <ExternalLink className="size-3" />
              </a>
            </nav>
          </div>
        </header>

        <div className="flex-1">{children}</div>

        <footer className="border-t py-6">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-muted-foreground sm:px-6">
            <p>Rich Logistics — Parcel Tracking &amp; Fulfillment Network</p>
            <p>Shared live database with RichMart Commerce</p>
          </div>
        </footer>
        <RichChatWidget apiBaseUrl={getRichMartOrigin(richMartUrl)} />
      </body>
    </html>
  );
}
