import Link from "next/link";

import { LogoMark } from "@/components/logo-mark";
import { demoStoreSlug } from "@/lib/site";

import { navLinkClassName } from "./landing-header";
import { StoreLink } from "./store-link";

export function LandingFooter() {
  const logisticsUrl =
    process.env.NEXT_PUBLIC_LOGISTICS_URL?.trim().replace(/\/$/, "") || "";

  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-300 flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LogoMark className="size-5" />
          RichMart — Everyday Tech, Home &amp; Travel Essentials.
        </p>
        <nav
          aria-label="Footer"
          className="-ms-2 flex flex-wrap gap-1 sm:ms-0 sm:-me-2"
        >
          <StoreLink slug={demoStoreSlug} className={navLinkClassName}>
            Shop RichMart
          </StoreLink>
          {logisticsUrl ? (
            <a
              href={`${logisticsUrl}/track`}
              target="_blank"
              rel="noreferrer"
              className={navLinkClassName}
            >
              Rich Logistics
            </a>
          ) : (
            <Link href="/track" className={navLinkClassName}>
              Track parcel
            </Link>
          )}
        </nav>
      </div>
    </footer>
  );
}
