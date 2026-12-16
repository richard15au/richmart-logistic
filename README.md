# RichMart + Rich Logistics — Amazon Bedrock AI Chatbot

Full-stack e-commerce (**RichMart**) and parcel tracking (**Rich Logistics**) demo forked from [`sadmann7/skateshop`](https://github.com/sadmann7/skateshop) and integrated with an embedded **Amazon Bedrock** customer support & shopping assistant.

Built to stay strictly within the **AWS Free Plan** (no always-on OpenSearch Serverless, RDS, NAT Gateways, or ECS clusters).

## Architecture

- **Storefront & Platform (`apps/web`)**: Next.js App Router, TypeScript, Tailwind CSS, `@skateshop/ui`, Clerk auth, Stripe Connect.
- **Database (`packages/db`)**: PostgreSQL + Drizzle ORM (`skateshop` schema) with PGlite-backed unit tests (`node --test`).
  - Logistics tables: `shipments`, `tracking_events` (`packages/db/src/schema/shipments.ts`)
  - Chat persistence tables: `chat_sessions`, `chat_messages` (`packages/db/src/schema/chat.ts`)
- **Parcel Tracking UI**: `/track` (`apps/web/src/app/(platform)/track/page.tsx`) with seeded sample tracking numbers (`RL-10001`, `RL-10002`, `RL-10003`).
- **Modular Amazon Bedrock Layer (`apps/web/src/lib/bedrock/`)**:
  - `client.ts` — server-side `BedrockRuntimeClient` and env config (`us.amazon.nova-lite-v1:0`, `us-east-1` defaults).
  - `system-prompt.ts` — RichMart & Rich Logistics domain prompt.
  - `chat.ts` — `ConverseStreamCommand` streaming generator with multi-turn tool calling.
  - `tools.ts` — validated Drizzle tool executors: `search_products`, `get_order_status`, `track_shipment`, `estimate_shipping`.
  - `rag.ts` — policy Q&A over `apps/web/src/content/policies/*.md` using **Bedrock Knowledge Base** (`BEDROCK_KNOWLEDGE_BASE_ID`, e.g. S3 Vectors), **Amazon Titan Text Embeddings v2** (`amazon.titan-embed-text-v2:0`), or local lexical fallback, returning source citations.
  - `guardrails.ts` — optional **Amazon Bedrock Guardrail** (`BEDROCK_GUARDRAIL_ID`, `BEDROCK_GUARDRAIL_VERSION`) intervention handling and PII redaction for persisted chat messages.
- **Chat API & Widget**:
  - `apps/web/src/app/api/chat/route.ts` — `GET` history restore + `POST` SSE streaming with Zod validation and IP rate limiting.
  - `apps/web/src/components/chat/chat-widget.tsx` — floating storefront widget with streaming text, live tool activity indicators, source citation chips, and starter quick-actions.

## Quick Start

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

Copy [`apps/web/.env.example`](apps/web/.env.example) to `apps/web/.env.local` and fill in your Postgres (e.g. Neon or Supabase free tier) and AWS Bedrock credentials:

```env
DATABASE_URL=postgresql://...
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
BEDROCK_MODEL_ID=us.amazon.nova-lite-v1:0
BEDROCK_EMBEDDING_MODEL_ID=amazon.titan-embed-text-v2:0
BEDROCK_GUARDRAIL_ID=
BEDROCK_GUARDRAIL_VERSION=
BEDROCK_KNOWLEDGE_BASE_ID=
```

Never commit `.env.local` or AWS keys.

### 3. Run database migrations & seed Rich Logistics shipments

```bash
pnpm db:migrate
pnpm db:seed
pnpm -F @skateshop/db db:seed:richmart
```

This seeds sample Rich Logistics parcels (`RL-10001`, `RL-10002`, `RL-10003`) with realistic tracking timelines.

### 4. Start the dev server

```bash
pnpm dev
```

Visit `http://localhost:3000`, open the **Ask RichMart** floating chat widget, or visit `http://localhost:3000/track?code=RL-10001`.

## Least-Privilege AWS IAM Policy

Create a dedicated IAM User for local development with only the Bedrock permissions you use:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "BedrockModelInvoke",
      "Effect": "Allow",
      "Action": [
        "bedrock:InvokeModel",
        "bedrock:InvokeModelWithResponseStream"
      ],
      "Resource": [
        "arn:aws:bedrock:us-east-1::foundation-model/amazon.nova-lite-v1:0",
        "arn:aws:bedrock:us-east-1::foundation-model/amazon.titan-embed-text-v2:0",
        "arn:aws:bedrock:us-east-1:*:inference-profile/us.amazon.nova-lite-v1:0"
      ]
    },
    {
      "Sid": "BedrockOptionalGuardrailAndKB",
      "Effect": "Allow",
      "Action": [
        "bedrock:ApplyGuardrail",
        "bedrock:Retrieve"
      ],
      "Resource": "*"
    }
  ]
}
```

## Verification

```bash
pnpm lint
pnpm typecheck
pnpm test
```

`@skateshop/db` tests run against real Drizzle migrations on in-memory PGlite, so no external Postgres server is required to run the test suite.

## Full-AWS Deployment (Amplify + RDS + IAM Role)

- **Hosting:** Deploy `apps/web` (RichMart) and `apps/logistics` (Rich Logistics) as two monorepo apps in AWS Amplify (`pnpm install --frozen-lockfile`, `pnpm -F web build` / `pnpm -F logistics build`, output `.next`).
- **Database:** Amazon RDS PostgreSQL (`db.t4g.micro`, TLS automatically negotiated for `*.rds.amazonaws.com`).
- **Auth to Bedrock:** Attach the least-privilege `RichMartBedrockPolicy` inline policy to Amplify's execution IAM role and set `BEDROCK_REGION=us-east-1` (no static AWS access keys needed).
