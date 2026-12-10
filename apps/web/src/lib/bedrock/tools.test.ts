import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  bedrockToolDefinitions,
  estimateRichLogisticsShipping,
  executeBedrockTool,
} from "./tools.ts";

describe("bedrock tools", () => {
  test("registers all four RichMart and Rich Logistics tools", () => {
    const names = bedrockToolDefinitions.map((tool) => tool.toolSpec?.name);
    assert.deepEqual(names, [
      "search_products",
      "get_order_status",
      "track_shipment",
      "estimate_shipping",
    ]);
  });

  test("estimates domestic AU and international shipping rates accurately", () => {
    const domestic = estimateRichLogisticsShipping({
      weightKg: 2,
      destination: "Sydney, NSW",
      speed: "express",
    });
    assert.equal(domestic.zone, "Domestic (Australia)");
    assert.equal(domestic.currency, "AUD");
    assert.equal(domestic.estimatedPriceCents, 1495 + 2 * 350);

    const intl = estimateRichLogisticsShipping({
      weightKg: 1.2,
      destination: "Tokyo, Japan",
      speed: "overnight",
    });
    assert.equal(intl.zone, "International");
    assert.equal(intl.speed, "express");
    assert.ok(intl.note?.includes("domestic-only"));
  });

  test("executes estimate_shipping tool and rejects unknown tools", async () => {
    const ok = await executeBedrockTool("estimate_shipping", {
      weightKg: 1,
      destination: "Melbourne VIC",
      speed: "standard",
    });
    assert.equal(ok.status, "success");
    assert.equal(ok.data.carrier, "Rich Logistics");

    const unknown = await executeBedrockTool("drop_database", {});
    assert.equal(unknown.status, "error");
  });
});
