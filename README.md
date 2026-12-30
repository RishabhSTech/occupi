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

## Tenancy rules

- One database. Every tenant table has `organization_id`, RLS **enabled and forced**, and a policy keyed on `current_setting('app.organization_id', true)`.
- The app connects as `occupi_app` (no superuser, no BYPASSRLS) and works inside `withTenant(...)`. `adminDb` (owner) is for tests and platform tooling only, never request handlers.
- A query with no tenant context returns zero rows.

### Adding a tenant table

1. Add the model with a required `organizationId` (`@map("organization_id")`) and an index on it.
2. In the migration: `enable` and `force` row level security, add a `tenant_isolation` policy (`using` and `with check` on `organization_id = nullif(current_setting('app.organization_id', true), '')`), and grant the needed privileges to `occupi_app`.
3. Add the table to `EXPECTED_TENANT_TABLES` (and `EXPECTED_RLS_TABLES`) in `src/lib/db/rls-guard.test.ts`.
4. Add a cross-tenant read and write test for it.

## Business addresses

Each business's public site is at `<APP_ROOT_DOMAIN>/s/<slug>`. The dashboard is at `/admin`; `/s/<slug>/admin` picks the business (remembered in the `occupi_org` cookie) and membership is checked on the server. A `<slug>.` host still works where DNS and a certificate exist.

## Organizations on localhost

Open a business's site at `occupi.localhost:3000/s/<slug>`; `<slug>.occupi.localhost:3000` also works (browsers resolve `*.localhost` to your machine; no hosts-file edits). Sign in at `occupi.localhost:3000/signin`; in development the login code is printed in the server log. The session cookie is scoped to the root domain so one sign-in covers every business subdomain you belong to. Visiting a business you are not a member of returns a 403 page.
