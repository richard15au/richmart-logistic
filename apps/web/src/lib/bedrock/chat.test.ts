import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { createThinkingFilter, toBedrockMessages } from "./chat.ts";
import { getBedrockModelId, getBedrockRegion } from "./client.ts";

describe("bedrock chat helpers", () => {
  test("strips Nova Lite thinking blocks even when split across chunks", () => {
    const filter = createThinkingFilter();
    const chunks = [
      "<think",
      "ing>The user asked to track RL-10001.</thin",
      "king>\n\nYour parcel **RL-10001** is in transit.",
    ];
    let result = "";
    for (const chunk of chunks) {
      result += filter.push(chunk);
    }
    result += filter.flush();
    assert.equal(result, "Your parcel **RL-10001** is in transit.");
  });

  test("strips Nova Lite response wrapper tags across chunks", () => {
    const filter = createThinkingFilter();
    const chunks = [
      "<thinking>Tool failed.</thinking>\n<res",
      "ponse>Here are our products under $50.</resp",
      "onse>",
    ];
    let result = "";
    for (const chunk of chunks) {
      result += filter.push(chunk);
    }
    result += filter.flush();
    assert.equal(result, "Here are our products under $50.");
  });
  test("drops leading assistant turns and merges consecutive same-role turns", () => {
    const messages = toBedrockMessages([
      { role: "assistant", content: "Welcome!" },
      { role: "user", content: "Hi" },
      { role: "user", content: "Track RL-10001" },
      { role: "assistant", content: "Checking RL-10001." },
      { role: "user", content: "   " },
    ]);

    assert.equal(messages.length, 2);
    assert.equal(messages[0]?.role, "user");
    assert.equal(messages[0]?.content?.length, 2);
    assert.equal(messages[1]?.role, "assistant");
    assert.equal(messages[1]?.content?.[0]?.text, "Checking RL-10001.");
  });

  test("falls back to Free-Plan-friendly Nova Lite and us-east-1 defaults", () => {
    const prevRegion = process.env.AWS_REGION;
    const prevModel = process.env.BEDROCK_MODEL_ID;
    delete process.env.AWS_REGION;
    delete process.env.BEDROCK_MODEL_ID;

    try {
      assert.equal(getBedrockRegion(), "us-east-1");
      assert.equal(getBedrockModelId(), "us.amazon.nova-lite-v1:0");
    } finally {
      if (prevRegion !== undefined) process.env.AWS_REGION = prevRegion;
      if (prevModel !== undefined) process.env.BEDROCK_MODEL_ID = prevModel;
    }
  });
});
