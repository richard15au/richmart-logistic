import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  BedrockAgentRuntimeClient,
  RetrieveCommand,
} from "@aws-sdk/client-bedrock-agent-runtime";
import { InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";

import {
  getBedrockClient,
  getBedrockEmbeddingModelId,
  getBedrockRegion,
  isBedrockConfigured,
} from "./client.ts";

export interface PolicyChunk {
  source: string;
  title: string;
  section: string;
  content: string;
}

export interface PolicyCitation {
  source: string;
  title: string;
  section: string;
  excerpt: string;
}

export interface PolicyRetrievalResult {
  chunks: PolicyChunk[];
  citations: PolicyCitation[];
  promptContext: string;
  mode: "knowledge_base" | "titan_embeddings" | "lexical";
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const policiesDir = path.resolve(currentDir, "../../content/policies");

const stopWords = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "what",
  "how",
  "can",
  "you",
  "are",
  "your",
  "from",
  "about",
  "does",
  "have",
]);

const globalForRag = globalThis as {
  policyChunks?: PolicyChunk[];
  policyEmbeddings?: Map<string, number[]>;
  agentClient?: BedrockAgentRuntimeClient;
};

/** Splits a Markdown policy document into heading-level chunks. */
export function chunkPolicyMarkdown(
  source: string,
  markdown: string,
): PolicyChunk[] {
  const lines = markdown.trim().split("\n");
  const titleLine = lines.find((line) => line.startsWith("# "));
  const title = titleLine ? titleLine.slice(2).trim() : source;

  const sections = markdown.split(/\n(?=## )/);
  const chunks: PolicyChunk[] = [];

  for (const rawSection of sections) {
    const trimmed = rawSection.trim();
    if (!trimmed.startsWith("## ")) continue;
    const [headingLine, ...bodyLines] = trimmed.split("\n");
    const section = headingLine?.slice(3).trim() || title;
    const content = bodyLines.join("\n").trim();
    if (!content) continue;
    chunks.push({ source, title, section, content });
  }

  return chunks;
}

/** Loads and caches all Markdown policy chunks from disk. */
export async function loadPolicyChunks(): Promise<PolicyChunk[]> {
  if (globalForRag.policyChunks) return globalForRag.policyChunks;

  const files = (await readdir(policiesDir))
    .filter((file) => file.endsWith(".md"))
    .sort();

  const allChunks: PolicyChunk[] = [];
  for (const file of files) {
    const raw = await readFile(path.join(policiesDir, file), "utf8");
    allChunks.push(...chunkPolicyMarkdown(file, raw));
  }

  globalForRag.policyChunks = allChunks;
  return allChunks;
}

/** Computes cosine similarity between two equal-length embedding vectors. */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replaceAll(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !stopWords.has(token));
}

/** Scores a policy chunk against a query using normalized lexical overlap. */
export function scoreLexicalMatch(query: string, chunk: PolicyChunk): number {
  const queryTokens = [...new Set(tokenize(query))];
  if (queryTokens.length === 0) return 0;

  const haystack = `${chunk.title} ${chunk.section} ${chunk.content}`.toLowerCase();
  const headingHaystack = `${chunk.title} ${chunk.section}`.toLowerCase();

  let hits = 0;
  for (const token of queryTokens) {
    if (headingHaystack.includes(token)) {
      hits += 1.5;
    } else if (haystack.includes(token)) {
      hits += 1;
    }
  }

  return hits / queryTokens.length;
}

async function embedWithTitan(text: string): Promise<number[]> {
  const client = getBedrockClient();
  const command = new InvokeModelCommand({
    modelId: getBedrockEmbeddingModelId(),
    contentType: "application/json",
    accept: "application/json",
    body: JSON.stringify({
      inputText: text.slice(0, 4000),
      dimensions: 512,
      normalize: true,
    }),
  });

  const response = await client.send(command);
  const decoded = new TextDecoder().decode(response.body);
  const parsed = JSON.parse(decoded) as { embedding?: number[] };
  return Array.isArray(parsed.embedding) ? parsed.embedding : [];
}

async function retrieveFromBedrockKnowledgeBase(
  knowledgeBaseId: string,
  query: string,
  topK: number,
): Promise<PolicyChunk[]> {
  globalForRag.agentClient ??= new BedrockAgentRuntimeClient({
    region: getBedrockRegion(),
  });

  const response = await globalForRag.agentClient.send(
    new RetrieveCommand({
      knowledgeBaseId,
      retrievalQuery: { text: query },
      retrievalConfiguration: {
        vectorSearchConfiguration: { numberOfResults: topK },
      },
    }),
  );

  const chunks: PolicyChunk[] = [];
  for (const item of response.retrievalResults ?? []) {
    const content = item.content?.text?.trim();
    if (!content) continue;
    const uri = item.location?.s3Location?.uri ?? "knowledge-base";
    const source = uri.split("/").at(-1) || "knowledge-base";
    chunks.push({
      source,
      title: source.replace(/\.md$/i, ""),
      section: "Knowledge Base",
      content,
    });
  }

  return chunks;
}

function buildRetrievalResult(
  chunks: PolicyChunk[],
  mode: PolicyRetrievalResult["mode"],
): PolicyRetrievalResult {
  if (chunks.length === 0) {
    return { chunks: [], citations: [], promptContext: "", mode };
  }

  const citations: PolicyCitation[] = chunks.map((chunk) => ({
    source: chunk.source,
    title: chunk.title,
    section: chunk.section,
    excerpt:
      chunk.content.length > 160
        ? `${chunk.content.slice(0, 157)}...`
        : chunk.content,
  }));

  const contextLines = chunks.map(
    (chunk) =>
      `[Source: ${chunk.source} — ${chunk.section}]\n${chunk.content}`,
  );

  const promptContext = `Relevant RichMart & Rich Logistics policy excerpts (cite the source filename in brackets like [richmart-returns.md] when answering from these):\n\n${contextLines.join("\n\n")}`;

  return { chunks, citations, promptContext, mode };
}

/** Retrieves top relevant policy chunks using Bedrock KB, Titan embeddings, or lexical fallback. */
export async function retrievePolicyContext(
  query: string,
  options: { topK?: number; useRemoteEmbeddings?: boolean } = {},
): Promise<PolicyRetrievalResult> {
  const topK = options.topK ?? 3;
  const knowledgeBaseId = process.env.BEDROCK_KNOWLEDGE_BASE_ID?.trim();
  const allowRemote =
    (options.useRemoteEmbeddings ?? true) && isBedrockConfigured();

  if (knowledgeBaseId && allowRemote) {
    try {
      const kbChunks = await retrieveFromBedrockKnowledgeBase(
        knowledgeBaseId,
        query,
        topK,
      );
      if (kbChunks.length > 0) {
        return buildRetrievalResult(kbChunks, "knowledge_base");
      }
    } catch {
      // Fall back to local policy retrieval if the Knowledge Base call fails.
    }
  }

  const allChunks = await loadPolicyChunks();

  if (allowRemote) {
    try {
      globalForRag.policyEmbeddings ??= new Map<string, number[]>();
      const queryEmbedding = await embedWithTitan(query);

      if (queryEmbedding.length > 0) {
        const scored: { chunk: PolicyChunk; score: number }[] = [];
        for (const chunk of allChunks) {
          const key = `${chunk.source}::${chunk.section}`;
          let chunkEmbedding = globalForRag.policyEmbeddings.get(key);
          if (!chunkEmbedding) {
            chunkEmbedding = await embedWithTitan(
              `${chunk.title}\n${chunk.section}\n${chunk.content}`,
            );
            globalForRag.policyEmbeddings.set(key, chunkEmbedding);
          }
          const score = cosineSimilarity(queryEmbedding, chunkEmbedding);
          if (score >= 0.35) {
            scored.push({ chunk, score });
          }
        }

        const top = scored
          .sort((a, b) => b.score - a.score)
          .slice(0, topK)
          .map((entry) => entry.chunk);

        return buildRetrievalResult(top, "titan_embeddings");
      }
    } catch {
      // Fall back to lexical matching if Titan embeddings fail.
    }
  }

  const lexicalTop = allChunks
    .map((chunk) => ({ chunk, score: scoreLexicalMatch(query, chunk) }))
    .filter((entry) => entry.score >= 0.35)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((entry) => entry.chunk);

  return buildRetrievalResult(lexicalTop, "lexical");
}
