import { clerkMiddleware } from "@clerk/nextjs/server";
import {
  type NextFetchEvent,
  type NextRequest,
  NextResponse,
} from "next/server";

import { getStoreSlugForDomain } from "@/lib/domain-routes";
import { resolveStoreRoute, withoutTenantHeaders } from "@/lib/store-routing";
import {
  getDeploymentHostnames,
  getRootDomain,
  isStorePathRedirectEnabled,
} from "@/lib/tenancy";

const hasClerkConfig = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() &&
    process.env.CLERK_SECRET_KEY?.trim(),
);

const clerk = clerkMiddleware((_auth, request) => {
  const headers = withoutTenantHeaders(request.headers);
  return headers ? NextResponse.next({ request: { headers } }) : undefined;
});

export default async function proxy(
  request: NextRequest,
  event: NextFetchEvent,
) {
  const rawHost =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    "";
  const host = rawHost.split(",")[0]?.trim() ?? "";

  const route = await resolveStoreRoute({
    host,
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    rootDomain: getRootDomain(),
    deploymentHostnames: getDeploymentHostnames(),
    isStorePathRedirected: isStorePathRedirectEnabled(),
    // The dashboard's style editor frames `/s/<store>` and reads its document,
    // so requests the platform makes to itself stay on its origin.
    isFromPlatform: request.headers.get("sec-fetch-site") === "same-origin",
    getStoreSlugForDomain,
  });

  if (route.type === "platform") {
    if (hasClerkConfig) return clerk(request, event);
    const headers = withoutTenantHeaders(request.headers);
    return headers ? NextResponse.next({ request: { headers } }) : NextResponse.next();
  }
  if (route.type === "redirect") {
    const response = NextResponse.redirect(route.url, 308);
    response.headers.set("cache-control", "no-store");
    return response;
  }
  if (route.type === "not-found") {
    return new NextResponse("Not found", { status: 404 });
  }

  const headers = withoutTenantHeaders(request.headers);
  const init = headers ? { request: { headers } } : undefined;
  if (route.type === "static") return NextResponse.next(init);

  const url = request.nextUrl.clone();
  url.pathname = route.pathname;
  return NextResponse.rewrite(url, init);
}

export const config = {
  matcher: ["/((?!_next/|_vercel/).*)"],
};
