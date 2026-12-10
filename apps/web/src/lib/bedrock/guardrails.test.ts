import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  isGuardrailIntervention,
  sanitizeTextForStorage,
} from "./guardrails.ts";

describe("bedrock guardrails helpers", () => {
  test("detects guardrail_intervened stop reason", () => {
    assert.equal(isGuardrailIntervention("guardrail_intervened"), true);
    assert.equal(isGuardrailIntervention("end_turn"), false);
    assert.equal(isGuardrailIntervention(undefined), false);
  });

  test("redacts raw payment card sequences without altering tracking numbers", () => {
    const cleaned = sanitizeTextForStorage(
      "Track RL-10001 paid with card 4111 1111 1111 1111",
    );
    assert.ok(cleaned.includes("RL-10001"));
    assert.ok(!cleaned.includes("4111 1111"));
    assert.ok(cleaned.includes("[REDACTED-NUMBER]"));
  });
});
