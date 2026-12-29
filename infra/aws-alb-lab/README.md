# Ephemeral AWS ALB + Amazon ElastiCache (Valkey) Failover Lab

This OpenTofu / Terraform lab provisions a short-lived production-style topology in **`ap-southeast-2` (Sydney)**:

- **1× AWS Application Load Balancer (ALB)** on HTTP `:80`
- **1× Target Group** checking `GET /api/health` every 10s (`healthy = 2`, `unhealthy = 2`)
- **2× `t3.micro` EC2 instances** (`richmart-node-1` and `richmart-node-2`) running the RichMart Docker container on `:3000`
- **1× Amazon ElastiCache (Valkey)** cluster (`cache.t4g.micro`, port `6379`) shared by both EC2 nodes via `REDIS_URL`
- **Least-Privilege Security Groups:** Internet → ALB (`:80`) → EC2 (`:3000`, ALB SG only) → ElastiCache (`:6379`, EC2 SG only)

> **Cost Guardrail:** Running this lab for 2–3 hours costs **~$0.15** in AWS Free Plan credits. Always run **`tofu destroy`** immediately after finishing your failover tests.

---

## 1. Provision the Lab

```bash
cd infra/aws-alb-lab
tofu init
tofu apply -var="database_url=postgresql://postgres:YOUR_PASSWORD@YOUR_RDS_ENDPOINT:5432/richmart"
```

Note the outputs: `alb_dns_name`, `elasticache_valkey_endpoint`, and `ec2_instance_ids`.
Wait ~3–5 minutes for both targets to pass `/api/health` in **EC2 → Target Groups → `richmart-web-tg`**.

---

## 2. Verify Round-Robin Load Balancing

```bash
ALB_DNS="$(tofu output -raw alb_dns_name)"
for i in {1..6}; do
  curl -sI "http://${ALB_DNS}/api/health" | grep -i x-served-by
done
```

Expected output alternates cleanly between `richmart-node-1` and `richmart-node-2`.

---

## 3. Verify Shared ElastiCache (Valkey) Cache & Rate Limiting

```bash
# Product search caching across both EC2 nodes (1st = MISS, 2nd = HIT even on the other node)
curl -sI "http://${ALB_DNS}/s/richmart/default/meta/search?q=usb" | grep -iE "x-cache|x-served-by"
curl -sI "http://${ALB_DNS}/s/richmart/default/meta/search?q=usb" | grep -iE "x-cache|x-served-by"
```

---

## 4. Verify Live Failover

1. Stop `richmart-node-1` using AWS CLI (or EC2 Console):
   ```bash
   NODE1_ID="$(tofu output -json ec2_instance_ids | jq -r '.[0]')"
   aws ec2 stop-instances --region ap-southeast-2 --instance-ids "$NODE1_ID"
   ```
2. Wait ~20 seconds (`2 × 10s` unhealthy threshold), then re-run:
   ```bash
   for i in {1..6}; do
     curl -sI "http://${ALB_DNS}/api/health" | grep -iE "HTTP/|x-served-by"
   done
   ```
3. Confirm **100% `200 OK`** responses served exclusively by **`richmart-node-2`** with zero failed requests.

---

## 5. Mandatory Teardown (Keep Ongoing Cost at $0)

Immediately after testing, destroy the **ALB + 2× EC2 + Amazon ElastiCache (Valkey)** cluster in one shot:

```bash
tofu destroy -var="database_url=placeholder"
```

### Post-Teardown AWS Console Verification Checklist
- [ ] **EC2 → Instances:** `0` running `richmart-node-*` instances
- [ ] **EC2 → Load Balancers:** `0` `richmart-alb` load balancers
- [ ] **ElastiCache → Valkey / Redis OSS caches:** `0` `richmart-valkey` clusters
- *(Optional)* Keep `infra/aws-sqs/` deployed — Amazon SQS costs **$0** when idle (1M free requests/month).
