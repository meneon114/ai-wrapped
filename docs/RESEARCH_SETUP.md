# AI Wrapped 2026: Independent Research & Deployment Setup ($0/month)

By default, **AI Wrapped 2026 runs 100% locally in preview mode** (`PUBLIC_RESEARCH_ENABLED` is unset, so zero research data leaves the browser). Follow these steps when you are ready to connect your Cloudflare D1 database and turn on live opt-in donations.

## 1. Pre-Launch Independent Research Checklist (Belmont & Menlo Reports)
1. Run the N = 30 prompt compliance pilot across free-tier ChatGPT, Claude, and Gemini (>= 95% valid JSON).
2. Pre-register your 3 RQs, exclusion rules (`attempt_seq_for_bot = 1`, `MEMORY_ONLY_INFERRED` stratification), and Schema v3.0 on OSF.
3. Keep consent strictly voluntary, unbundled, and 18+ only (`Donate anonymous stats (18+) & Download PNG` vs `Just download PNG`), with `#/withdraw` live before launch.

## 2. Provision EU Cloudflare D1 & Pages ($0/month)
Claim a free `.me` or `.tech` domain via the **GitHub Student Developer Pack** and point DNS to Cloudflare (orange cloud proxied) so `/api/*` runs on the exact same first-party origin (zero CORS preflights, zero adblocker attenuation, and free server-side edge landing counts via Cloudflare Zone Analytics `httpRequests1dGroups`).

```bash
# 1. Create the D1 database ONCE in EU jurisdiction (immutable at creation time!)
npx wrangler d1 create ai-wrapped-research --jurisdiction=eu

# 2. Paste the returned database_id into wrangler.toml, then apply the schema:
npx wrangler d1 execute ai-wrapped-research --remote --file=db/schema.sql
```

## 3. Configure Cloudflare Pages Build & Secrets
In **Cloudflare Pages -> Settings -> Build & deployments**:
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Build environment variables:**
  - `BASE_PATH=/`
  - `PUBLIC_RESEARCH_ENABLED=true`
  - `PUBLIC_RESEARCH_API_BASE=/api`
  - `PUBLIC_PI_NAME=<Your Name>`
  - `PUBLIC_CONTACT_EMAIL=<your-contact-email>`
  - `PUBLIC_ETHICS_BASIS=Independent Minimal-Risk Study (Belmont & Menlo Report Compliant)`
  - `PUBLIC_WITHDRAWAL_CUTOFF=February 15, 2027`
  - `PUBLIC_TURNSTILE_SITE_KEY=<optional Cloudflare Turnstile site key>`

In **Cloudflare Pages -> Settings -> Environment Variables (Functions secrets)**:
- `ADMIN_EXPORT_KEY`: 32+ byte random secret (for `GET /api/admin/export`)
- `RATE_LIMIT_PEPPER`: 32+ byte random secret (ephemeral RAM IP hashing)
- `TURNSTILE_SECRET_KEY`: optional Cloudflare Turnstile secret
- `ENABLE_FUNNEL_PING`: `1` (flip to `0` as an instant kill-switch if viral traffic approaches the 100k/day Workers Free cap; or enable the $5/mo Workers Paid burst plan)
- Bind the D1 database `ai-wrapped-research` as `DB` in **Settings -> Functions -> D1 database bindings**.
- Confirm Worker IP / invocation logs are **disabled** in Cloudflare Dashboard.

## 4. Weekly Encrypted Backups & Data Freeze Export
Cloudflare D1 Free Time Travel retains 7 days and Zone Analytics retains 30 days. Run a weekly offline export:

```bash
# Full D1 SQL dump (encrypt with age/GPG before storing offline)
npx wrangler d1 export ai-wrapped-research --remote --output=backup-$(date +%F).sql

# Paginated JSONL research export (keyset cursor via X-Next-Cursor header)
curl -H "Authorization: Bearer $ADMIN_EXPORT_KEY" \
  "https://yourdomain.me/api/admin/export?format=jsonl&limit=1000" > working_export.jsonl
```

## 5. Mandatory `k >= 5` Open-Science Public Release Gate
NEVER publish raw D1 working tables. Before uploading to OSF, run the disclosure-control pipeline:

```bash
# Self-test k>=5 and cross-table anti-join invariants
python scripts/build_public_release.py --self-test

# Generate anonymized public & within-subject panel Parquet files
python scripts/build_public_release.py --input working_export.jsonl --out-dir release/
```

Within **30 days of study close**, export `submission_qualitative` to encrypted offline storage and run `DELETE FROM submission_qualitative;` in D1. Destroy raw un-aggregated working tables within 12 months after paper publication.
