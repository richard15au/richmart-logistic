import type { SearchSuggestion } from "@/components/store-search";

import { formatPrice } from "@/lib/format";
import { getTextLanguage } from "@/lib/locales";
import { getCachedJson, setCachedJson } from "@/lib/redis";
import {
  getStorefront,
  normalizeSearch,
  productPath,
  searchStore,
} from "@/lib/storefront";

const maxSuggestions = 6;
const searchCacheTtlSec = 120;

export async function GET(
  request: Request,
  { params }: RouteContext<"/s/[slug]/[locale]/meta/search">,
) {
  const { slug, locale } = await params;
  const storefront = await getStorefront(slug, locale);
  if (!storefront) return new Response(null, { status: 404 });

  const query = normalizeSearch(
    new URL(request.url).searchParams.get("q") ?? undefined,
  );
  if (!query) {
    return Response.json([], {
      headers: { "Cache-Control": "no-store", "X-Cache": "MISS" },
    });
  }

  const cacheKey = `richmart:search:${storefront.store.slug}:${storefront.locale}:${query}`;
  const cached = await getCachedJson<SearchSuggestion[]>(cacheKey);
  if (cached) {
    return Response.json(cached, {
      headers: { "Cache-Control": "no-store", "X-Cache": "HIT" },
    });
  }

  const products = await searchStore(
    storefront.store,
    storefront.locale,
    query,
    maxSuggestions,
  );

  const data: SearchSuggestion[] = products.map((product) => ({
    id: product.id,
    name: product.name,
    textLanguage: getTextLanguage(product.locale, storefront.locale),
    href: storefront.href(productPath(product.slug)),
    price: formatPrice(
      product.price,
      storefront.store.currency,
      storefront.locale,
    ),
    hasMultiplePrices: product.hasMultiplePrices,
    imageUrl: product.image?.url ?? null,
  }));

  await setCachedJson(cacheKey, data, searchCacheTtlSec);

  return Response.json(data, {
    headers: { "Cache-Control": "no-store", "X-Cache": "MISS" },
  });
}
