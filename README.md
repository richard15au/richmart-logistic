# RichMart & Rich Logistics — Full-Stack AWS E-Commerce, Logistics & Amazon Bedrock AI Platform

[![Live Demo — RichMart](https://img.shields.io/badge/Live_Demo-RichMart-111827?style=flat-square&logo=vercel&logoColor=white)](https://richmart.amplify.app)
[![Live Demo — Rich Logistics](https://img.shields.io/badge/Live_Demo-Rich_Logistics-0F766E?style=flat-square&logo=amazonaws&logoColor=white)](https://richlogistics.amplify.app)
![AWS Amplify](https://img.shields.io/badge/AWS_Amplify-Gen_3-FF9900?style=flat-square&logo=awsamplify&logoColor=white)
![Amazon Bedrock](https://img.shields.io/badge/Amazon_Bedrock-Nova_Lite_%2B_Titan_v2-232F3E?style=flat-square&logo=amazonaws&logoColor=white)
![Amazon RDS](https://img.shields.io/badge/Amazon_RDS-PostgreSQL-527FFF?style=flat-square&logo=amazonrds&logoColor=white)
![Amazon Cognito](https://img.shields.io/badge/Amazon_Cognito-Member_Auth-DD344C?style=flat-square&logo=amazonaws&logoColor=white)
![Amazon SQS](https://img.shields.io/badge/Amazon_SQS-Orders_%2B_DLQ-FF4F8B?style=flat-square&logo=amazonsqs&logoColor=white)
![Amazon ElastiCache](https://img.shields.io/badge/Amazon_ElastiCache-Valkey-C925D1?style=flat-square&logo=amazonaws&logoColor=white)
![OpenTofu](https://img.shields.io/badge/OpenTofu-AWS_ALB_Lab-FFDA18?style=flat-square&logo=opentofu&logoColor=black)
![Stripe](https://img.shields.io/badge/Stripe-Sandbox-635BFF?style=flat-square&logo=stripe&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)

A production-style, **100% AWS-hosted** monorepo combining two independently deployed Next.js 16 applications — **RichMart** (e-commerce storefront) and **Rich Logistics** (parcel tracking & rate calculator portal) — backed by shared **Amazon RDS PostgreSQL**, shared **Amazon Cognito** member accounts, **Stripe Sandbox Checkout**, and **Rich**, a streaming **Amazon Bedrock** AI assistant with live database tool-calling and RAG policy citations.

---

## Live Deployments (`ap-southeast-2` Sydney)

- **RichMart Storefront & AI Assistant:** [https://richmart.amplify.app](https://richmart.amplify.app) (Store: [/s/richmart](https://richmart.amplify.app/s/richmart))
- **Rich Logistics Carrier Portal:** [https://richlogistics.amplify.app](https://richlogistics.amplify.app) (Tracker: [/track?code=RL-10001](https://richlogistics.amplify.app/track?code=RL-10001))

---

## Cloud Architecture

![RichMart & Rich Logistics AWS Cloud Architecture](docs/architecture.jpg)

### End-to-End Request & AI Flow

1. **Member Authentication (Amazon Cognito):** Buyers create one account with email verification and sign in on either RichMart or Rich Logistics. Sessions are stored in `HttpOnly`, `Secure`, `SameSite=Lax` cookies, verified server-side via `GetUser`, and revoked on sign-out via `GlobalSignOut`.
2. **Tamper-Resistant Checkout & Live Logistics Sync:** At checkout, RichMart reloads authoritative product and shipping prices directly from **Amazon RDS PostgreSQL**, creates a **Stripe Sandbox** Checkout Session (`4242` test card), and verifies `payment_status === "paid"` on return before idempotently creating the order and linked **Rich Logistics** parcel (`RL-xxxxx`). The shipment immediately appears in **My Orders** and **Rich Logistics → My Shipments**.
3. **Ask Rich — Amazon Bedrock RAG & Tool Calling:** The floating **Ask Rich** widget streams answers over SSE from `/api/chat` (shared with Rich Logistics via a strict CORS allowlist). Rich embeds bundled policy documents in parallel using **Amazon Titan Text Embeddings v2**, then invokes **Amazon Nova Lite** (`ConverseStream`) via a least-privilege **AWS IAM Role** with Zod-validated database tools (`search_products`, `get_order_status`, `track_shipment`, `estimate_shipping`), source citation chips, PII card redaction, and optional **Amazon Bedrock Guardrails**.
4. **Async Order Events (Amazon SQS + DLQ):** On confirmed checkout, RichMart publishes an `order.placed` event to **`richmart-orders-queue`** (backed by a 3-retry **Dead-Letter Queue `richmart-orders-dlq`**) using its least-privilege IAM role, consumed idempotently by `apps/web/scripts/sqs-worker.ts`.
5. **Ephemeral AWS ALB + Amazon ElastiCache (Valkey) Failover Lab (`infra/aws-alb-lab/`):** OpenTofu provisions an **AWS Application Load Balancer (`:80`)**, **2× `t3.micro` EC2 targets (`:3000`)** pulling `ghcr.io/richard15au/richmart-web:latest`, and a private **Amazon ElastiCache (Valkey)** cluster (`:6379`) behind chained Security Groups (`ALB → EC2 → Valkey`) to verify live round-robin (`X-Served-By`), shared rate-limiting/caching (`ioredis`), and zero-error failover when `richmart-node-1` is stopped — then cleanly destroyed via `tofu destroy` to keep ongoing cost at **$0**.

---

## Live App Screenshots

| RichMart Landing Page | Storefront & Live Bedrock AI Search |
|---|---|
| ![RichMart Landing Page](docs/screenshots/01-richmart-landing.jpg) | ![RichMart Storefront and Ask Rich AI](docs/screenshots/02-richmart-storefront-ai.jpg) |

| Member Orders (Cognito) + Policy RAG Citations | Stripe Sandbox Checkout (`4242`) |
|---|---|
| ![Member Orders and RAG Citations](docs/screenshots/03-member-orders-rag.png) | ![Stripe Sandbox Checkout](docs/screenshots/04-stripe-sandbox-checkout.png) |

| Order Confirmation & Rich Logistics Handoff | Rich Logistics — My Shipments (Live Sync) |
|---|---|
| ![Order Confirmed Receipt](docs/screenshots/05-order-confirmed.png) | ![Rich Logistics My Shipments](docs/screenshots/06-richlogistics-shipments.png) |

---

## Live Cloud Deployment Proof (AWS Sydney `ap-southeast-2`)

| AWS Amplify Gen 3 (2 Live Apps) | Amazon RDS PostgreSQL (`db.t4g.micro`) |
|---|---|
| ![AWS Amplify Apps](docs/screenshots/07-aws-amplify-apps.png) | ![Amazon RDS PostgreSQL](docs/screenshots/08-aws-rds-postgres.jpg) |

| Amazon Cognito User Pool (Shared Identity) | Amazon SQS (`order.placed` Live Event + DLQ) |
|---|---|
| ![Amazon Cognito User Pool](docs/screenshots/09-aws-cognito.jpg) | ![Amazon SQS Order Event](docs/screenshots/10-aws-sqs-order-event.png) |

| AWS ALB Target Group (Live Failover Proof) | Amazon ElastiCache (Valkey `cache.t4g.micro`) |
|---|---|
| ![AWS ALB Target Group Failover](docs/screenshots/11-aws-alb-target-group.png) | ![Amazon ElastiCache Valkey](docs/screenshots/12-aws-elasticache-valkey.png) |

---

## Infrastructure & Tech Stack

| Layer | Technology | Role |
|---|---|---|
| **Web Apps** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS | Independent RichMart (`apps/web`) and Rich Logistics (`apps/logistics`) portals in a pnpm + Turborepo monorepo |
| **Hosting & CDN** | AWS Amplify Gen 3 + CloudFront (`ap-southeast-2`) | Automated Git-triggered production builds & standalone SSR hosting |
| **Database** | Amazon RDS PostgreSQL + Drizzle ORM + PGlite | Shared products, orders, shipments, tracking events, and chat history with TLS & zero-server unit tests |
| **AI & RAG** | Amazon Bedrock (Nova Lite, Titan Embeddings v2, Guardrails) | Streaming AI assistant, live DB tool-calling, policy RAG citations, and optional safety guardrails |
| **Identity & Access** | Amazon Cognito + AWS IAM Execution Role | Shared customer member auth + least-privilege Bedrock & SQS IAM permissions (zero static AWS keys) |
| **Async Messaging** | Amazon SQS + Dead-Letter Queue (`infra/aws-sqs/`) | Serverless `order.placed` queue with 3-retry DLQ redrive policy ($0 idle) |
| **Caching & Failover Lab** | AWS ALB + 2× EC2 (`t3.micro`) + Amazon ElastiCache (Valkey) + OpenTofu | Ephemeral IaC lab (`infra/aws-alb-lab/`) verifying round-robin, shared `ioredis` caching/rate-limiting, and live node failover |
| **Payments** | Stripe Sandbox Checkout | Server-priced test payments with idempotent post-payment verification |
| **CI/CD & Containers** | GitHub Actions + GHCR + Standalone `Dockerfile` | Automated linting, typechecking, tests, and prebuilt Docker image publishing |

---

## Local Quick Start

```bash
# 1. Install dependencies
pnpm install

# 2. Copy apps/web/.env.example -> apps/web/.env.local and set your RDS, Bedrock, Cognito & Stripe Test keys

# 3. Apply database migrations & seed RichMart products + sample Rich Logistics parcels
pnpm -F @skateshop/db db:migrate
pnpm -F @skateshop/db db:seed:richmart

# 4. Start the local dev servers
pnpm dev
```

---

## Credits

Storefront foundation forked from [`sadmann7/skateshop`](https://github.com/sadmann7/skateshop), extended into a dual-app AWS cloud commerce, logistics, and Amazon Bedrock AI platform.
