# Occupi

Multi-tenant platform for Indian hosts (1-10 properties). Design: `docs/superpowers/specs/`. Plans: `docs/superpowers/plans/`.

## Running locally

Node 24+. Copy `.env.example` to `.env`, then start Postgres either way (same port and credentials):

```bash
docker compose up -d postgres     # preferred
npm run db:dev                    # no Docker: embedded Postgres, keep it running
```

```bash
npm install
npm run db:migrate    # creates the occupi_app role, applies migrations
npm test
npm run dev
```

## Photo upload (Cloudflare R2)

Without these settings hosts can still add photos by link.

1. In the Cloudflare dashboard, open R2 and create a bucket.
2. Under the bucket's settings, turn on public access with a custom domain. The `r2.dev` address works for trying it out, but Cloudflare rate-limits it.
3. Create an R2 API token with Object Read & Write on that bucket only.
4. Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` and `R2_PUBLIC_URL` (see `.env.example`).

Removing a photo deletes its file. Deleting a whole property or organization directly in the database leaves its files in the bucket.

## Tenancy rules

- One database. Every tenant table has `organization_id`, RLS **enabled and forced**, and a policy keyed on `current_setting('app.organization_id', true)`.
- The app connects as `occupi_app` (no superuser, no BYPASSRLS) and works inside `withTenant(...)`. `adminDb` (owner) is for tests and platform tooling only, never request handlers.
- A query with no tenant context returns zero rows.

### Adding a tenant table

1. Add the model with a required `organizationId` (`@map("organization_id")`) and an index on it.
2. In the migration: `enable` and `force` row level security, add a `tenant_isolation` policy (`using` and `with check` on `organization_id = nullif(current_setting('app.organization_id', true), '')`), and grant the needed privileges to `occupi_app`.
3. Add the table to `EXPECTED_TENANT_TABLES` (and `EXPECTED_RLS_TABLES`) in `src/lib/db/rls-guard.test.ts`.
4. Add a cross-tenant read and write test for it.

## Organizations on localhost

Each business lives at `<slug>.occupi.localhost:3000` (browsers resolve `*.localhost` to your machine; no hosts-file edits). Create an account at `occupi.localhost:3000/signin?new=1`: in development the emailed code is printed in the server log, then you choose a password. Later sign-ins use `occupi.localhost:3000/signin` with that password. A property goes live only once it is paid for: an address listed in `PLATFORM_ADMIN_EMAILS` records payments at `occupi.localhost:3000/platform`. The session cookie is scoped to the root domain so one sign-in covers every business subdomain you belong to. Visiting a business you are not a member of returns a 403 page.
