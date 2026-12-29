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

function getInstanceName() {
  return (
    process.env.INSTANCE_NAME?.trim() ||
    process.env.HOSTNAME?.trim() ||
    "richmart"
  );
}

function withServedBy(response: Response): Response {
  response.headers.set("X-Served-By", getInstanceName());
  return response;
}

export default async function proxy(
  request: NextRequest,
  event: NextFetchEvent,
) {
  if (request.nextUrl.pathname === "/api/health") {
    return withServedBy(NextResponse.next());
  }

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
    if (hasClerkConfig) {
      const clerkResponse = await clerk(request, event);
      return clerkResponse ? withServedBy(clerkResponse) : withServedBy(NextResponse.next());
    }
    const headers = withoutTenantHeaders(request.headers);
    return withServedBy(
      headers ? NextResponse.next({ request: { headers } }) : NextResponse.next(),
    );
  }
  if (route.type === "redirect") {
    const response = NextResponse.redirect(route.url, 308);
    response.headers.set("cache-control", "no-store");
    return withServedBy(response);
  }
  if (route.type === "not-found") {
    return withServedBy(new NextResponse("Not found", { status: 404 }));
  }

  const headers = withoutTenantHeaders(request.headers);
  const init = headers ? { request: { headers } } : undefined;
  if (route.type === "static") return withServedBy(NextResponse.next(init));

  const url = request.nextUrl.clone();
  url.pathname = route.pathname;
  return withServedBy(NextResponse.rewrite(url, init));
}

export const config = {
  matcher: ["/((?!_next/|_vercel/).*)"],
};
