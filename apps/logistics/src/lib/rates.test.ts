import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { calculateShippingQuote } from "./rates.ts";

describe("rich logistics rate calculator", () => {
  test("quotes domestic Australia rates accurately", () => {
    const quote = calculateShippingQuote({
      weightKg: 2,
      destination: "Sydney, NSW",
      speed: "express",
    });
    assert.equal(quote.zone, "Domestic (Australia)");
    assert.equal(quote.estimatedPriceCents, 2195);
  });

  test("falls back from overnight to express for international destinations", () => {
    const quote = calculateShippingQuote({
      weightKg: 1,
      destination: "Singapore",
      speed: "overnight",
    });
    assert.equal(quote.zone, "International");
    assert.equal(quote.speed, "express");
    assert.ok(quote.note);
  });
});
