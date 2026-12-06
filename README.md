# Kleroge

Kleroge is a cross-border property marketplace built with Next.js, NestJS and PostgreSQL. This source release supports the marketplace and an opt-in transaction sandbox. The sandbox uses fictional funds and sample agreements.

## Included flows

| Area | Behaviour |
| --- | --- |
| Accounts | Buyer and seller signup, password visibility, profile, rotating refresh tokens and server-checked access token revocation |
| Identity review | Passport, national identity card or voter card, plus proof of address. Admin review is manual. Existing selfie records remain readable by authorised reviewers. New submissions use documents only. |
| Seller listings | Save a draft, upload photos and ownership evidence, preview, correct details, submit, or withdraw a pending listing to make corrections. Approval publishes the listing. |
| Buyer discovery | Browse approved listings, search by city or title, filter by country, type, currency and price, open the gallery and save properties. |
| Sandbox transactions | Buyer starts a deal and simulates funding. Seller supplies a PDF. Both parties record consent against the agreement hash. Admin can verify the agreement, freeze or unfreeze the deal, record internal notes, and simulate release after verification. Participants can download the sample agreement and its sandbox signature record. |
| Hosting configuration | Explicit migrations, verified PostgreSQL TLS, database pooling, private S3 storage, liveness and readiness endpoints. |

## Local development

Use Node.js 22.13 or newer and a PostgreSQL server. Run both apps from their own directories.

```bash
cd backend
npm ci
cp .env.example .env
# Configure DB_HOST, DB_PORT, DB_USERNAME, DB_PASSWORD, DB_NAME and unique JWT secrets.
npm run migration:run
npm run start:dev
```

```bash
cd frontend
npm ci
cp .env.local.example .env.local
npm run dev
```

The frontend defaults to port 3001 and the API to port 3000. Use `ENABLE_DEAL_SANDBOX=true` **on staging or locally** for the complete simulated transaction flow. Provision admin access through a controlled database operation on a verified account. Public signup can create buyer and seller accounts only. Sign out of existing sessions after changing a test account's role.

## Hosted staging

1. Use a dedicated database and private AWS S3 bucket, or a verified S3-compatible endpoint that supports encrypted writes. Set `DATABASE_URL`, `DB_SSL=true`, the database CA if required, `S3_BUCKET`, `S3_REGION`, `CORS_ORIGIN` and separate random access and refresh secrets in the hosting environment. The URL must omit query parameters. The API uses the standard AWS credential provider chain. Limit the service identity to the required bucket and object prefix.
2. Build the backend and apply migrations once before bringing up application replicas. Use `npm run migration:run:prod` with the direct database connection. Use the provider's supported connection pooler for the API if needed. Set `DB_POOL_MAX` so the connection budget covers all replicas and operational tooling.
3. Point `NEXT_PUBLIC_API_URL` at the HTTPS API, including its prefix, before building the frontend. Configure HTTPS at both public hosts. Probe `/api/v1/health/live` and `/api/v1/health/ready`.
4. For a migration from the original local installation, take a database backup and copy the objects from the old upload root to equivalent S3 keys before switching. Preserve the relative `kyc/` paths and convert Windows separators to forward slashes for S3. Verify a representative mix of legacy listings, private photos and KYC documents using authorised accounts. Run migrations against a restored copy first.
5. If using Supabase for Postgres, keep the database private to NestJS. Disable the Data API for this database or explicitly deny public client roles access to the application tables. Use database credentials only on the server.

## Verified on this release

- The Next.js and NestJS production builds completed.
- The compiled migration command applied the schema to a fresh local PostgreSQL instance.
- The API smoke test covered document-only KYC, access control, listing corrections, public discovery, saving properties, sandbox signatures and signed-copy download, freeze and release, and session revocation.
- Chromium verified landing-page search, listing details, password visibility on login and signup, and the mobile homepage width.
- Production dependency audits reported zero known advisories at the time of verification.

## Scope of launch verification

The application keeps the sandbox disabled by default. Real-money escrow requires an approved custody provider, supported-market rules, a settlement and reconciliation process, signed provider webhooks, and production payment testing. The sample signature record attaches consent metadata to a PDF for the sandbox. Real conveyancing and legal e-signing require a jurisdiction-specific workflow.

Before a public launch, verify managed storage permissions, backups and recovery, incident alerts, admin MFA, malware scanning and retention for uploads, and a production browser session strategy. The existing client uses browser storage for bearer tokens. Configure distributed rate controls for multiple replicas and load-test the deployed stack with realistic catalogue size, mixed read/write traffic and uploads. Release country availability one reviewed market at a time.

The request test completed 10,000 successful responses with 100 requests in flight and a p95 of 65 ms. It uses a seeded local database and exercises only public discovery. It measures requests in flight and should not be used as an estimate of simultaneous active users. On infrastructure you control, run:

```bash
KLEROGE_TEST_API=http://127.0.0.1:3000/api/v1 KL_TEST_REQUESTS=10000 KL_TEST_CONCURRENCY=100 node testing/discovery-load.mjs
```

The API intentionally rate-limits clients. A short isolated benchmark from one source address needs a test-only rate budget. Keep production limits enabled.
