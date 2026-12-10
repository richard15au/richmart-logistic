import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  cosineSimilarity,
  loadPolicyChunks,
  retrievePolicyContext,
} from "./rag.ts";

describe("bedrock policy RAG", () => {
  test("loads and chunks all three RichMart and Rich Logistics policy docs", async () => {
    const chunks = await loadPolicyChunks();
    const sources = new Set(chunks.map((chunk) => chunk.source));
    assert.ok(sources.has("richmart-returns.md"));
    assert.ok(sources.has("rich-logistics-shipping.md"));
    assert.ok(sources.has("prohibited-items.md"));
    assert.ok(chunks.length >= 10);
  });

  test("retrieves return policy chunks with citations for return questions", async () => {
    const result = await retrievePolicyContext(
      "What is the return policy and refund window?",
      { useRemoteEmbeddings: false },
    );
    assert.equal(result.mode, "lexical");
    assert.ok(result.citations.length > 0);
    assert.ok(
      result.citations.some(
        (citation) => citation.source === "richmart-returns.md",
      ),
    );
    assert.ok(result.promptContext.includes("[Source: richmart-returns.md"));
  });

  test("retrieves prohibited items policy for lithium battery questions", async () => {
    const result = await retrievePolicyContext(
      "Can Rich Logistics ship lithium batteries?",
      { useRemoteEmbeddings: false },
    );
    assert.ok(
      result.citations.some(
        (citation) => citation.source === "prohibited-items.md",
      ),
    );
  });

  test("computes cosine similarity accurately", () => {
    assert.equal(Math.round(cosineSimilarity([1, 0], [1, 0]) * 100), 100);
    assert.equal(Math.round(cosineSimilarity([1, 0], [0, 1]) * 100), 0);
  });
});
