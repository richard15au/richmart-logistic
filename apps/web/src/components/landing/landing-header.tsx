import { Show } from "@clerk/nextjs";
import { Button } from "@skateshop/ui/components/button";
import { cn } from "@skateshop/ui/lib/utils";
import Link from "next/link";
import { Suspense } from "react";

import { LogoMark } from "@/components/logo-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { demoStoreSlug } from "@/lib/site";

import { MemberNav } from "./member-nav";
import { StoreLink } from "./store-link";

export const githubUrl = "https://github.com/richard15au/richmart-logistic";

export const navLinkClassName =
  "rounded-md px-2 py-1.5 text-sm text-soft-foreground transition-colors hover:text-foreground focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export const pillClassName =
  "h-10 rounded-full px-4.5 text-base focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

export const headerButtonClassName =
  "h-8 px-3 text-sm focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring";

export const lightPillClassName =
  "border-transparent bg-card shadow-edge hover:bg-muted dark:border-transparent dark:bg-card dark:hover:bg-muted";

export function LandingHeader() {
  const hasClerk = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() &&
      process.env.CLERK_SECRET_KEY?.trim(),
  );

  return (
    <header className="mx-auto flex h-16 w-full max-w-300 items-center gap-4 px-4 sm:px-6">
      <Link
        href="/"
        className="-ms-1 flex items-center gap-2 rounded-md px-1 py-1 text-[17px] font-medium tracking-[-0.03em] focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <LogoMark className="size-5.5" />
        <span className="max-[359px]:sr-only">RichMart</span>
      </Link>
      <nav aria-label="Main" className="ms-4 hidden items-center gap-1 sm:flex">
        <StoreLink slug={demoStoreSlug} className={navLinkClassName}>
          Shop All
        </StoreLink>
        <Link
          href={`/s/${demoStoreSlug}/collections/electronics-tech`}
          className={navLinkClassName}
        >
          Electronics
        </Link>
        <Link
          href={`/s/${demoStoreSlug}/collections/home-everyday`}
          className={navLinkClassName}
        >
          Home
        </Link>
        <Link
          href={`/s/${demoStoreSlug}/collections/travel-gear`}
          className={navLinkClassName}
        >
          Travel
        </Link>
      </nav>
      <div className="ms-auto flex items-center gap-2">
        <ThemeToggle />
        {hasClerk ? (
          <>
            <Show when="signed-out">
              <Button
                variant="outline"
                size="sm"
                className={cn(headerButtonClassName, lightPillClassName)}
                render={<Link href="/sign-in" />}
              >
                Sign in
              </Button>
              <Button
                size="sm"
                className={headerButtonClassName}
                render={<Link href="/sign-up" />}
              >
                Open a store
              </Button>
            </Show>
            <Show when="signed-in">
              <Button
                size="sm"
                className={headerButtonClassName}
                render={<Link href="/dashboard" />}
              >
                Dashboard
              </Button>
            </Show>
          </>
        ) : (
          <>
            <Suspense
              fallback={
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(headerButtonClassName, lightPillClassName)}
                  render={<Link href="/member/sign-in" />}
                >
                  Sign in
                </Button>
              }
            >
              <MemberNav />
            </Suspense>
            <Button
              size="sm"
              className={headerButtonClassName}
              render={<Link href="/track" />}
            >
              Track parcel
            </Button>
          </>
        )}
      </div>
    </header>
  );
}
