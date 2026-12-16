# RichMart & Rich Logistics — Full-Stack AWS E-Commerce, Logistics & Amazon Bedrock AI Platform

![AWS Amplify](https://img.shields.io/badge/AWS_Amplify-Gen_3-FF9900?style=flat-square&logo=awsamplify&logoColor=white)
![Amazon Bedrock](https://img.shields.io/badge/Amazon_Bedrock-Nova_Lite_%2B_Titan_v2-232F3E?style=flat-square&logo=amazonaws&logoColor=white)
![Amazon RDS](https://img.shields.io/badge/Amazon_RDS-PostgreSQL-527FFF?style=flat-square&logo=amazonrds&logoColor=white)
![Amazon Cognito](https://img.shields.io/badge/Amazon_Cognito-Member_Auth-DD344C?style=flat-square&logo=amazonaws&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-Test_Mode-635BFF?style=flat-square&logo=stripe&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)

A production-style, **100% AWS-hosted** monorepo combining two independently deployed Next.js applications (**RichMart** e-commerce storefront + **Rich Logistics** parcel tracking portal) backed by shared **Amazon RDS PostgreSQL**, shared **Amazon Cognito** member authentication, **Stripe Sandbox Checkout**, and **Rich** — a streaming **Amazon Bedrock** AI assistant with live database tool-calling and RAG policy citations.

Built in **`ap-southeast-2` (Sydney)** within the **AWS Free Plan** and designed as a realistic target for **Web & AI Security (OWASP Top 10 + OWASP LLM Top 10)** pentesting.

## Live Deployments (AWS Amplify — Sydney `ap-southeast-2`)

| App | Live URL | Purpose |
|---|---|---|
| **RichMart** (`apps/web`) | [https://richmart.amplify.app](https://richmart.amplify.app) | E-commerce platform, `/s/richmart` storefront, Stripe Test Checkout, Member Orders, and `/api/chat` Bedrock AI backend |
| **Rich Logistics** (`apps/logistics`) | [https://richlogistics.amplify.app](https://richlogistics.amplify.app) | Standalone carrier portal, live parcel tracking (`/track`), shipping rate calculator, and Member Shipments |

---

## AWS Cloud Architecture

```mermaid
flowchart TB
    User["Browser / Buyer / Pentester"]

    subgraph AWS["AWS Cloud (ap-southeast-2 · Sydney)"]
        subgraph Amplify["AWS Amplify Gen 3 Hosting"]
            RM["RichMart (apps/web)\nNext.js 16 · Storefront · /api/chat"]
            RL["Rich Logistics (apps/logistics)\nNext.js 16 · Parcel Tracker · Rates"]
        end

        Cognito["Amazon Cognito User Pool\nShared Member Auth + Email Verification"]
        RDS[("Amazon RDS PostgreSQL\nProducts · Orders · Shipments · Chat")]
        IAM["IAM Compute Role\n(Least-Privilege Bedrock Policy)"]

        subgraph Bedrock["Amazon Bedrock (ap-southeast-2)"]
            Nova["Amazon Nova Lite\napac.amazon.nova-lite-v1:0"]
            Titan["Titan Text Embeddings v2\namazon.titan-embed-text-v2:0"]
            Guard["Bedrock Guardrails\n(Optional Policy & PII Filter)"]
        end
    end

    Stripe["Stripe Sandbox\nHosted Test Checkout (4242)"]

    User -->|"HTTPS"| RM
    User -->|"HTTPS"| RL
    RL -->|"Cross-Origin SSE (CORS Allowlist)\nAsk Rich Chatbot"| RM

    RM <-->|"USER_PASSWORD_AUTH / GetUser"| Cognito
    RL <-->|"Shared Member Login"| Cognito

    RM <-->|"Drizzle ORM + TLS"| RDS
    RL <-->|"Drizzle ORM + TLS"| RDS

    RM -->|"Checkout Session + Verify Paid"| Stripe
    RM -->|"Assumes Role (No Static Keys)"| IAM
    IAM -->|"ConverseStream + Tools"| Nova
    IAM -->|"Policy RAG Embeddings"| Titan
    Nova -.->|"Optional Guardrail"| Guard
```

---

## End-to-End Workflows

### 1. Member Checkout & Live Logistics Sync

```mermaid
sequenceDiagram
    actor Buyer
    participant RM as RichMart (Amplify)
    participant Cog as Amazon Cognito
    participant Stripe as Stripe Sandbox
    participant RDS as Amazon RDS Postgres
    participant RL as Rich Logistics (Amplify)

    Buyer->>RM: Sign in (/member/sign-in)
    RM->>Cog: InitiateAuth (USER_PASSWORD_AUTH + HMAC SECRET_HASH)
    Cog-->>RM: AccessToken (stored in HttpOnly Secure cookie)

    Buyer->>RM: Click Checkout on /s/richmart/cart
    RM->>RDS: Load authoritative product & shipping prices
    RM->>Stripe: Create Checkout Session (customer_email = Cognito email)
    Stripe-->>Buyer: Hosted Stripe Sandbox payment page (card 4242)
    Buyer->>Stripe: Complete test payment

    Stripe-->>RM: Redirect to /api/checkout/stripe-return?session_id=...
    RM->>Stripe: Verify payment_status === "paid"
    RM->>RDS: Idempotently create Order + Rich Logistics Shipment (RL-xxxxx)
    RM-->>Buyer: Show Receipt (/order-confirmed)

    Buyer->>RL: Open My Shipments (/member/shipments)
    RL->>Cog: Verify HttpOnly session cookie (GetUser)
    RL->>RDS: Query shipments linked to verified member email
    RL-->>Buyer: Display live RL-xxxxx tracking cards & timeline
```

### 2. "Ask Rich" — Amazon Bedrock RAG + Tool-Calling Flow

```mermaid
sequenceDiagram
    actor User
    participant Widget as Ask Rich Widget (RichMart / Rich Logistics)
    participant API as POST /api/chat (RichMart)
    participant Titan as Bedrock Titan Embeddings v2
    participant Nova as Bedrock Nova Lite (ConverseStream)
    participant RDS as Amazon RDS Postgres

    User->>Widget: "Estimate express shipping for 2kg to Sydney"
    Widget->>API: POST /api/chat (SSE stream + IP rate limit)
    API->>Titan: Parallel embed policy docs + query (RAG)
    Titan-->>API: Top matching policy excerpts + source citations
    API->>Nova: ConverseStream (system prompt + RAG context + 4 tools)
    Nova-->>API: toolUse (search_products / track_shipment / estimate_shipping)
    API->>RDS: Execute Zod-validated Drizzle query
    RDS-->>API: Structured toolResult JSON
    API->>Nova: Continue ConverseStream with toolResult
    Nova-->>API: Streamed response (thinking & wrapper tags stripped)
    API-->>Widget: SSE deltas + tool indicators + [policy.md] citation chips
```

---

## Screenshots

### RichMart Storefront & Amazon Bedrock AI ("Ask Rich")

| RichMart Landing Page | Storefront & Live Bedrock Product Search |
|---|---|
| ![RichMart Landing Page](docs/screenshots/01-richmart-landing.jpg) | ![RichMart Storefront and Ask Rich AI](docs/screenshots/02-richmart-storefront-ai.jpg) |

### Amazon Cognito Member Accounts, Policy RAG & Stripe Sandbox Checkout

| Member Orders (Cognito) + Bedrock RAG Citations | Stripe Sandbox Checkout (`4242`) |
|---|---|
| ![Member Orders and RAG Citations](docs/screenshots/03-member-orders-rag.png) | ![Stripe Sandbox Checkout](docs/screenshots/04-stripe-sandbox-checkout.png) |

| Order Receipt & Rich Logistics Handoff | Rich Logistics — My Shipments (Synced Live) |
|---|---|
| ![Order Confirmed Receipt](docs/screenshots/05-order-confirmed.png) | ![Rich Logistics My Shipments](docs/screenshots/06-richlogistics-shipments.png) |

### AWS Cloud Infrastructure (`ap-southeast-2` Sydney)

| AWS Amplify Gen 3 (2 Independent Apps) | Amazon RDS PostgreSQL (`db.t4g.micro`) |
|---|---|
| ![AWS Amplify Apps](docs/screenshots/07-aws-amplify-apps.png) | ![Amazon RDS PostgreSQL](docs/screenshots/08-aws-rds-postgres.jpg) |

| Amazon Cognito User Pool (Shared Identity) |
|---|
| ![Amazon Cognito User Pool](docs/screenshots/09-aws-cognito.jpg) |

---

## Key Features & Security Controls

- **Zero Hardcoded AWS Keys in Production:** RichMart runs on an **AWS Amplify IAM Execution Role** with a least-privilege inline policy scoped only to `apac.amazon.nova-lite-v1:0`, `amazon.nova-lite-v1:0`, and `amazon.titan-embed-text-v2:0`.
- **Server-Verified Cognito Sessions:** Access tokens are stored in `HttpOnly`, `Secure`, `SameSite=Lax` cookies (never `localStorage`), verified server-side via `GetUserCommand`, and revoked on sign-out via `GlobalSignOutCommand`.
- **BOLA / IDOR-Resistant Member Views:** `/member/orders` and `/member/shipments` query strictly by the Cognito-verified email — never from client-supplied query parameters.
- **Tamper-Resistant Checkout:** Prices are always reloaded from Amazon RDS on the server before creating a Stripe Checkout Session and again during `/api/checkout/stripe-return` verification (with idempotency checks to prevent duplicate orders).
- **AI Safety & Guardrails Ready:** Supports **Amazon Bedrock Guardrails** (`BEDROCK_GUARDRAIL_ID` / `BEDROCK_GUARDRAIL_VERSION`), automatic payment-card PII redaction before saving chat logs to Postgres, strict CORS allowlisting on `/api/chat`, and IP-based rate limiting.

---

## Monorepo Structure

```text
.
├── apps/
│   ├── web/                # RichMart storefront, checkout, Cognito member orders, Bedrock /api/chat
│   └── logistics/          # Rich Logistics parcel tracking, rate calculator, Cognito member shipments
├── packages/
│   ├── db/                 # Drizzle ORM schema (PostgreSQL + PGlite test suite), migrations & seed scripts
│   ├── ui/                 # Shared Tailwind CSS + shadcn/ui component library
│   └── config/             # Shared TypeScript & lint configs
└── docs/screenshots/       # Portfolio screenshots embedded in this README
```

---

## Local Development Quick Start

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

Copy [`apps/web/.env.example`](apps/web/.env.example) to `apps/web/.env.local` and configure your PostgreSQL, AWS Bedrock, Cognito, and optional Stripe Test Mode variables:

```env
DATABASE_URL=postgresql://...
BEDROCK_REGION=ap-southeast-2
BEDROCK_MODEL_ID=apac.amazon.nova-lite-v1:0
BEDROCK_EMBEDDING_MODEL_ID=amazon.titan-embed-text-v2:0
COGNITO_REGION=ap-southeast-2
COGNITO_USER_POOL_ID=ap-southeast-2_...
COGNITO_CLIENT_ID=...
COGNITO_CLIENT_SECRET=...
STRIPE_SECRET_KEY=sk_test_...
```

> Never commit `.env.local`, AWS credentials, or database passwords.

### 3. Migrate & seed PostgreSQL

```bash
pnpm -F @skateshop/db db:migrate
pnpm -F @skateshop/db db:seed:richmart
```

### 4. Run locally & test

```bash
pnpm dev
pnpm lint
pnpm typecheck
pnpm -F @skateshop/db test
```

---

## Least-Privilege AWS IAM Policy (Amplify Execution Role — `ap-southeast-2`)

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "RichMartBedrockInvokeAPAC",
      "Effect": "Allow",
      "Action": [
        "bedrock:InvokeModel",
        "bedrock:InvokeModelWithResponseStream"
      ],
      "Resource": [
        "arn:aws:bedrock:ap-southeast-2:*:inference-profile/apac.amazon.nova-lite-v1:0",
        "arn:aws:bedrock:*::foundation-model/amazon.nova-lite-v1:0",
        "arn:aws:bedrock:ap-southeast-2::foundation-model/amazon.titan-embed-text-v2:0"
      ]
    },
    {
      "Sid": "RichMartBedrockGuardrails",
      "Effect": "Allow",
      "Action": ["bedrock:ApplyGuardrail"],
      "Resource": "*"
    }
  ]
}
```

---

## Credits

Storefront foundation forked from [`sadmann7/skateshop`](https://github.com/sadmann7/skateshop), extended into a dual-app AWS cloud commerce, logistics, and Amazon Bedrock AI platform.
