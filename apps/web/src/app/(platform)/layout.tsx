import "@skateshop/ui/globals.css";
import type { Metadata } from "next";

import { ClerkProvider } from "@clerk/nextjs";
import { SkipNav } from "@skateshop/ui/components/skip-nav";
import { cn } from "@skateshop/ui/lib/utils";
import { SpeedInsights } from "@vercel/speed-insights/next";

import { ChatWidget } from "@/components/chat/chat-widget";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeShortcut } from "@/components/theme-shortcut";
import { fontMono, fontPlatform } from "@/lib/fonts";
import { getSiteUrl } from "@/lib/site";

export const instant = false;

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  title: { default: "RichMart", template: "%s · RichMart" },
  description:
    "RichMart storefront and Rich Logistics shipment tracking, powered by Next.js, Drizzle, and Amazon Bedrock.",
  openGraph: { siteName: "RichMart", type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const hasClerk = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() &&
      process.env.CLERK_SECRET_KEY?.trim(),
  );

  const content = (
    <ThemeProvider storageKey="platform-theme">
      <ThemeShortcut />
      {children}
      <ChatWidget />
    </ThemeProvider>
  );

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "font-sans antialiased",
        fontPlatform.variable,
        fontMono.variable,
      )}
    >
      <body>
        <SkipNav />
        {hasClerk ? (
          <ClerkProvider signInUrl="/sign-in" signUpUrl="/sign-up">
            {content}
          </ClerkProvider>
        ) : (
          content
        )}
        <SpeedInsights />
      </body>
    </html>
  );
}
