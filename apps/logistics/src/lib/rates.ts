export type ShippingSpeed = "standard" | "express" | "overnight";

export interface ShippingQuote {
  carrier: string;
  zone: "Domestic (Australia)" | "International";
  speed: ShippingSpeed;
  weightKg: number;
  destination: string;
  estimatedPriceCents: number;
  estimatedPrice: string;
  estimatedDelivery: string;
  note?: string;
}

const domesticKeywords = [
  "australia",
  "sydney",
  "melbourne",
  "brisbane",
  "perth",
  "adelaide",
  "canberra",
  "hobart",
  "darwin",
  "nsw",
  "vic",
  "qld",
  "wa",
  "sa",
  "tas",
  "act",
  "nt",
  "au",
];

function formatAud(cents: number) {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(cents / 100);
}

/** Calculates a Rich Logistics parcel quote for domestic AU or international delivery. */
export function calculateShippingQuote(input: {
  weightKg: number;
  destination: string;
  speed: ShippingSpeed;
}): ShippingQuote {
  const isDomestic = domesticKeywords.some((kw) =>
    new RegExp(`\\b${kw}\\b`, "i").test(input.destination),
  );
  const billableKg = Math.max(0.5, Math.ceil(input.weightKg * 2) / 2);

  if (isDomestic) {
    const rate = {
      standard: { base: 895, perKg: 220, eta: "3–5 business days" },
      express: { base: 1495, perKg: 350, eta: "1–2 business days" },
      overnight: { base: 2495, perKg: 500, eta: "Next business day" },
    }[input.speed];
    const cents = Math.round(rate.base + billableKg * rate.perKg);
    return {
      carrier: "Rich Logistics",
      zone: "Domestic (Australia)",
      speed: input.speed,
      weightKg: input.weightKg,
      destination: input.destination,
      estimatedPriceCents: cents,
      estimatedPrice: formatAud(cents),
      estimatedDelivery: rate.eta,
    };
  }

  const speed: ShippingSpeed =
    input.speed === "overnight" ? "express" : input.speed;
  const rate =
    speed === "express"
      ? { base: 4295, perKg: 1350, eta: "3–5 business days" }
      : { base: 2495, perKg: 850, eta: "7–12 business days" };
  const cents = Math.round(rate.base + billableKg * rate.perKg);

  return {
    carrier: "Rich Logistics International",
    zone: "International",
    speed,
    weightKg: input.weightKg,
    destination: input.destination,
    estimatedPriceCents: cents,
    estimatedPrice: formatAud(cents),
    estimatedDelivery: rate.eta,
    note:
      input.speed === "overnight"
        ? "Overnight is domestic-only; quoted International Express instead."
        : undefined,
  };
}
