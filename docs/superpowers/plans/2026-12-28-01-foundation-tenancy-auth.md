# Occupi Plan 1: Foundation, Tenancy and Auth

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new Next.js app where a host can sign up with an email code, gets an isolated organization, and can never read another organization's data because Postgres row-level security (RLS) forbids it.

**Architecture:** One Postgres database; every tenant table carries `organization_id` and has RLS enabled and forced. The app connects as a non-superuser role (`occupi_app`) and runs each request inside a transaction that sets `app.organization_id` and `app.user_id`; migrations run as a separate owner role. Auth is email-OTP with a signed session cookie that carries the user and active organization. Organizations resolve from the subdomain.

**Tech Stack:** Next.js 16.3.1 (App Router; read `node_modules/next/dist/docs/` before writing any Next code, its APIs differ from older versions), React 19.2.8, TypeScript, Prisma 7.9.1 with `@prisma/adapter-pg`, Postgres 16, Zod 4, jose 6, Vitest 3, Tailwind 4. Versions match the LKHS repo at `C:\Users\risha\Desktop\lkhs` (read-only reference: `package.json`, `prisma.config.ts`, `src/lib/db-config.ts`, `src/lib/db.ts`, `src/lib/auth/*`, `src/lib/rate-limit.ts`, `vitest.config.ts`). Do not modify LKHS.

**Spec:** `docs/superpowers/specs/2026-12-28-occupi-saas-design.md` (sections 1 Tenancy, 2 Onboarding first steps, 8 Security).

**Later plans (not in this plan):** 2 properties, inventory, pricing, booking and finance port; 3 per-organization email ingestion, AI metering and iCal date blocking in both directions (spec section 3b); 4 onboarding checklist, branded public sites, subdomain/custom-domain routing for guests; 5 plans, limits, Razorpay billing, platform admin; 6 growth features and interface polish (uses the frontend design skill).

## Global Constraints

- RLS enabled AND forced on every table that has an `organization_id` column; the app database role must not be a superuser and must not have `BYPASSRLS`.
- A query run with no tenant context returns zero rows; it never returns all rows.
- Tenant context uses transaction-local settings (`set_config(..., true)`) so nothing leaks across pooled connections.
- Default currency `INR`, default timezone `Asia/Kolkata`; India first, no other countries in this plan.
- No demo fallback or auto-sign-in path anywhere, in any environment.
- Login codes are stored hashed, never in plaintext; no secret is committed (`.env` is git-ignored).
- OTA integration is email-only (no channel-manager or OTA API); nothing in this plan touches OTAs.
- Mobile-first, plain, fast UI; screens here are functional placeholders only, the visual design comes in Plan 6 (frontend design skill).
- Next.js 16 conventions: read the bundled docs in `node_modules/next/dist/docs/` for the exact request-interception file (`src/proxy.ts` in LKHS) and cookie/header APIs before writing them.

## Review Focus

1. A pooled connection that served tenant A must return zero rows for a following no-context query (context must not leak). Pinned in Task 3.
2. Org slug input: uppercase, spaces, unicode, leading/trailing hyphens, reserved words (`www`, `app`, `api`, `admin`) and duplicates must be normalised or rejected with a clear error. Pinned in Task 4 and Task 6.
3. Login code abuse: reuse of a used code, an expired code, a wrong code more than 5 times, and more than 5 code requests per hour per email. Pinned in Task 5.
4. A signed-in user opening another organization's subdomain gets a redirect/403, never that organization's data. Pinned in Task 7.
5. Unknown host, bare root domain, `localhost`, and an IP address as `Host` must resolve to "no organization", not an error page or the first organization. Pinned in Task 4.

## File Structure

```
package.json  tsconfig.json  next.config.ts  eslint.config.mjs  postcss.config.mjs
vitest.config.ts  vitest.global-setup.ts  docker-compose.yml  .env.example  .gitignore
.github/workflows/ci.yml
prisma.config.ts
prisma/schema.prisma
prisma/migrations/<ts>_init_tenancy/migration.sql      (tables, roles, RLS policies)
src/lib/db/config.ts        pool/TLS config from env
src/lib/db/client.ts        `db` (app role) and `adminDb` (owner role, migrations/tests/platform only)
src/lib/db/tenant.ts        withTenant(), withUser(), types
src/lib/db/rls-guard.test.ts  introspection test: every organization_id table has forced RLS
src/lib/tenancy/slug.ts     normaliseSlug(), isReservedSlug()
src/lib/tenancy/host.ts     orgSlugFromHost()
src/lib/tenancy/create-organization.ts
src/lib/auth/otp.ts         requestOtp(), verifyOtp()
src/lib/auth/session.ts     createSession(), readSession(), cookie helpers
src/lib/auth/guards.ts      requireSession(), requireMembership()
src/lib/email/send.ts       EmailSender interface, SMTP + log implementations
src/proxy.ts                host -> org header, auth redirects
src/app/api/auth/otp/request/route.ts
src/app/api/auth/otp/verify/route.ts
src/app/api/organizations/route.ts
src/app/(auth)/signin/page.tsx
src/app/(auth)/start/page.tsx          create-your-business form
src/app/admin/page.tsx                 placeholder dashboard
README.md
```

---

### Task 1: Scaffold, test database and CI

**Files:**
- Create: all config files listed above, `docker-compose.yml`, `.env.example`, `.gitignore`, `.github/workflows/ci.yml`, `src/lib/smoke.test.ts`
- Modify: none

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `lint`, `typecheck`, `test`, `db:migrate` (`prisma migrate deploy`), `db:reset:test`; env vars `DATABASE_URL` (role `occupi_app`), `MIGRATE_DATABASE_URL` (owner role), `AUTH_SECRET`, `APP_ROOT_DOMAIN` (e.g. `occupi.localhost:3000`), SMTP vars optional. `vitest.global-setup.ts` runs migrations against the test database once per run.

- [ ] **Step 1: Write the failing smoke test** in `src/lib/smoke.test.ts`: `it("reaches the test database as the app role", ...)` that opens a `pg` connection using `DATABASE_URL`, asserts `select current_user` equals `occupi_app` and `select rolsuper, rolbypassrls from pg_roles where rolname = current_user` is `false, false`.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL (project does not exist yet).
- [ ] **Step 3: Scaffold.** `git init` is already done. Create the Next.js 16.3.1 TypeScript + Tailwind 4 + ESLint app in place with the versions in the header; add `docker-compose.yml` with `postgres:16` on host port 5433 (database `occupi_test`, owner user `occupi_owner`), `vitest.config.ts` (node environment, path alias `@/*`, `globalSetup`), and `.env.example`. Copy the TLS/pool approach from LKHS `src/lib/db-config.ts`.
- [ ] **Step 4: Create the roles in the first migration stub** (`prisma/migrations/<ts>_init_tenancy/migration.sql`): `create role occupi_app login password ... nosuperuser nobypassrls;` with privileges granted in Task 2. For now it only creates the role so the smoke test can pass.
- [ ] **Step 5: Run `docker compose up -d postgres` then `npm test`.** Expected: PASS.
- [ ] **Step 6: CI.** `.github/workflows/ci.yml` runs on push/PR: postgres service, `npm ci`, `npm run db:migrate`, `npm run lint`, `npm run typecheck`, `npm test`.
- [ ] **Step 7: Commit** `git add -A && git commit -m "scaffold occupi app with test database and CI"`.

### Task 2: Core tenant schema and RLS policies

**Files:**
- Create: `prisma/schema.prisma`, `prisma/migrations/<ts>_init_tenancy/migration.sql` (extend Task 1's), `src/lib/db/rls-guard.test.ts`, `src/lib/db/client.ts`, `src/lib/db/config.ts`
- Test: `src/lib/db/rls-guard.test.ts`

**Interfaces:**
- Produces (Prisma models, snake_case columns via `@map`): `Organization { id, slug @unique, name, currency @default("INR"), timezone @default("Asia/Kolkata"), plan @default("FREE"), status @default("ACTIVE"), createdAt }`; `User { id, email? @unique, phone? @unique, name, createdAt }` (global, no RLS); `Membership { id, organizationId, userId, role: OWNER|MANAGER|STAFF|OWNER_PORTAL, @@unique([organizationId, userId]) }`; `OtpCode { id, identifier, codeHash, expiresAt, attempts, consumedAt?, createdAt }` (global, no RLS); `Property { id, organizationId, slug, name, @@unique([organizationId, slug]) }` (the canary tenant table; Plan 2 expands it).
- Produces: `db` (PrismaClient connected as `occupi_app`) and `adminDb` (as owner) exported from `src/lib/db/client.ts`.

- [ ] **Step 1: Write the failing introspection test** `rls-guard.test.ts`: `it("every table with an organization_id column has RLS enabled and forced", ...)` querying `information_schema.columns` for `organization_id`, then `pg_class.relrowsecurity` and `relforcerowsecurity` for each; assert both true and at least one policy exists in `pg_policies`. Also `it("lists the tenant tables", ...)` asserting the set equals `{membership, property}` so adding a table forces a conscious decision.
- [ ] **Step 2: Run it.** Expected: FAIL (no tables).
- [ ] **Step 3: Write the Prisma schema** per the Interfaces block and generate the migration SQL, then hand-add the RLS section in the same migration file:
  - `alter table property enable row level security; alter table property force row level security;` same for `membership` and `organization`.
  - `property` policy `tenant_isolation` using and with check `organization_id = nullif(current_setting('app.organization_id', true), '')`.
  - `membership` policy: using `organization_id = nullif(current_setting('app.organization_id', true), '') or user_id = nullif(current_setting('app.user_id', true), '')`; insert check `user_id = nullif(current_setting('app.user_id', true), '') or organization_id = nullif(current_setting('app.organization_id', true), '')`.
  - `organization` policies: select/update using `id = nullif(current_setting('app.organization_id', true), '') or id in (select organization_id from membership where user_id = nullif(current_setting('app.user_id', true), ''))`; insert with check `true` (anyone with a user context may create a business).
  - Grant `occupi_app` select/insert/update/delete on tenant tables, select/insert/update on `user` and `otp_code`; no grants on `_prisma_migrations`.
- [ ] **Step 4: Implement `db` and `adminDb`** in `client.ts` using `@prisma/adapter-pg` with `DATABASE_URL` and `MIGRATE_DATABASE_URL`. Add a short "Adding a tenant table" checklist to `README.md` (column, enable+force RLS, policy, grants, add to the test's expected set).
- [ ] **Step 5: Run `npm run db:migrate && npm test`.** Expected: PASS.
- [ ] **Step 6: Commit** `git commit -am "add tenant schema with forced row-level security"`.

### Task 3: Tenant context (`withTenant`)

**Files:**
- Create: `src/lib/db/tenant.ts`, `src/lib/db/tenant.test.ts`

**Interfaces:**
- Consumes: `db` from Task 2.
- Produces: `type TenantContext = { organizationId?: string; userId?: string }`; `withTenant<T>(ctx: TenantContext, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T>` which opens an interactive transaction, runs `select set_config('app.organization_id', $1, true), set_config('app.user_id', $2, true)` (empty string for undefined), then calls `fn`.

- [ ] **Step 1: Write failing tests** in `tenant.test.ts` (seed two organizations and a property each with `adminDb`, clean up after):
  - `it("returns only the active organization's properties")`: `withTenant({organizationId: A}, tx => tx.property.findMany())` returns exactly A's rows.
  - `it("returns zero rows with no tenant context")`: `db.property.findMany()` outside `withTenant` returns `[]`.
  - `it("rejects inserting a row for another organization")`: inserting a property with `organizationId: B` inside context A throws (RLS `with check`).
  - `it("does not leak context across pooled connections")`: with the pool size forced to 1, run a `withTenant` call for A, then `db.property.findMany()` returns `[]`.
  - `it("scopes membership by user")`: with only `userId` set, a user sees their own memberships across organizations and nobody else's.
- [ ] **Step 2: Run `npm test -- tenant`.** Expected: FAIL (`withTenant` undefined).
- [ ] **Step 3: Implement `withTenant`** in `src/lib/db/tenant.ts` as specified; use `db.$transaction(async tx => { await tx.$executeRaw...; return fn(tx); })`.
- [ ] **Step 4: Run tests.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "add withTenant transaction-scoped tenant context"`.

### Task 4: Slugs and host resolution

**Files:**
- Create: `src/lib/tenancy/slug.ts`, `src/lib/tenancy/host.ts`, `src/lib/tenancy/slug.test.ts`, `src/lib/tenancy/host.test.ts`

**Interfaces:**
- Produces: `normaliseSlug(input: string): string` (lowercase, trim, spaces and underscores to `-`, strip non `[a-z0-9-]`, collapse and trim hyphens, max 40 chars; may return `""`); `isReservedSlug(slug: string): boolean` (reserved: `www app api admin auth static assets mail support help status blog docs occupi`); `validateSlug(input: string): { ok: true; slug: string } | { ok: false; reason: "EMPTY" | "TOO_SHORT" | "RESERVED" }` (min length 3); `orgSlugFromHost(host: string | null, rootDomain: string): string | null`.

- [ ] **Step 1: Write failing tests.** `slug.test.ts`: `"  Lime Kraft Stays "` becomes `lime-kraft-stays`; `"--Café__Ghar--"` becomes `caf-ghar`; `"WWW"` and `"admin"` return `RESERVED`; `"ab"` returns `TOO_SHORT`; `"!!!"` returns `EMPTY`. `host.test.ts` with `rootDomain = "occupi.localhost:3000"`: `"lime.occupi.localhost:3000"` returns `"lime"`; `"occupi.localhost:3000"`, `"localhost:3000"`, `"127.0.0.1:3000"`, `null`, `"evil.com"`, `"a.b.occupi.localhost:3000"` all return `null`; host matching is case-insensitive; a reserved first label (`www.occupi...`) returns `null`.
- [ ] **Step 2: Run `npm test -- tenancy`.** Expected: FAIL.
- [ ] **Step 3: Implement** both modules as specified (pure functions, no I/O).
- [ ] **Step 4: Run tests.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "add slug normalisation and host to organization resolution"`.

### Task 5: Email OTP and sessions

**Files:**
- Create: `src/lib/email/send.ts`, `src/lib/auth/otp.ts`, `src/lib/auth/session.ts`, `src/lib/auth/otp.test.ts`, `src/lib/auth/session.test.ts`, `src/app/api/auth/otp/request/route.ts`, `src/app/api/auth/otp/verify/route.ts`

**Interfaces:**
- Consumes: `adminDb`/`db` for the global `OtpCode` and `User` tables.
- Produces: `interface EmailSender { send(to: string, subject: string, text: string): Promise<void> }` with `getEmailSender()` (SMTP when `SMTP_HOST` is set, otherwise a logger that never prints in production); `requestOtp(email: string, now?: Date): Promise<{ ok: true } | { ok: false; reason: "RATE_LIMITED" | "INVALID_EMAIL" }>` (6-digit code, SHA-256 hash stored, 10-minute expiry, max 5 requests per email per hour); `verifyOtp(email: string, code: string, now?: Date): Promise<{ ok: true; userId: string; isNewUser: boolean } | { ok: false; reason: "INVALID" | "EXPIRED" | "TOO_MANY_ATTEMPTS" }>` (max 5 wrong attempts per code, code single-use, user created on first success); `createSession(claims: { userId: string; activeOrganizationId?: string }): Promise<string>` (HS256 JWT via jose, 30 days, signed with `AUTH_SECRET`); `readSession(token: string | undefined): Promise<SessionClaims | null>`; cookie name `occupi_session`, httpOnly, sameSite lax, secure in production.
- Scope cut: mobile-number OTP is deferred until an SMS provider is chosen.

- [ ] **Step 1: Write failing tests.** `otp.test.ts` (inject `now`, use a capturing `EmailSender`): a requested code verifies once and a second verify with the same code returns `INVALID`; a verify at `now + 11 min` returns `EXPIRED`; the sixth wrong attempt returns `TOO_MANY_ATTEMPTS` even with the right code; a sixth request within an hour returns `RATE_LIMITED`; the stored row's `codeHash` never equals the plaintext code; emails are lower-cased and trimmed so `A@X.com` and `a@x.com` are one user; `"not-an-email"` returns `INVALID_EMAIL`. `session.test.ts`: a created token round-trips; a token signed with another secret returns `null`; a tampered or expired token returns `null`.
- [ ] **Step 2: Run `npm test -- auth`.** Expected: FAIL.
- [ ] **Step 3: Implement** the modules and the two route handlers (Zod-validated JSON bodies; verify sets the cookie and returns `{ isNewUser }`). Port ideas, not code, from LKHS `src/lib/auth/otp.ts` and `session.ts`; the hashing and attempt counting above are the differences.
- [ ] **Step 4: Run tests.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "add email OTP login and signed sessions"`.

### Task 6: Create an organization (sign-up)

**Files:**
- Create: `src/lib/tenancy/create-organization.ts`, `src/lib/tenancy/create-organization.test.ts`, `src/app/api/organizations/route.ts`

**Interfaces:**
- Consumes: `withTenant`, `validateSlug`, session claims.
- Produces: `createOrganization(input: { userId: string; name: string; slug: string }): Promise<{ ok: true; organizationId: string; slug: string } | { ok: false; reason: "SLUG_INVALID" | "SLUG_TAKEN" | "NAME_EMPTY" }>` which, in one `withTenant({ userId })` transaction, inserts the `Organization` (defaults `INR`, `Asia/Kolkata`, plan `FREE`) and an `OWNER` `Membership`; `POST /api/organizations` requires a session, returns 201 with `{ slug }` and issues a new session whose `activeOrganizationId` is the new organization.

- [ ] **Step 1: Write failing tests:** creating `"Lime Kraft"` / `"lime-kraft"` returns ok with an `OWNER` membership and `INR`/`Asia/Kolkata` defaults; the same slug again returns `SLUG_TAKEN` and leaves no orphan organization; `"Admin"` returns `SLUG_INVALID`; a blank name returns `NAME_EMPTY`; two concurrent creations of one slug yield exactly one success; organization B's user cannot read organization A's row afterwards (RLS).
- [ ] **Step 2: Run `npm test -- create-organization`.** Expected: FAIL.
- [ ] **Step 3: Implement** as specified; rely on the unique index on `slug` to resolve the concurrent case and map the violation to `SLUG_TAKEN`.
- [ ] **Step 4: Run tests.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "add organization creation with owner membership"`.

### Task 7: Request context, guards, proxy and placeholder pages

**Files:**
- Create: `src/lib/auth/guards.ts`, `src/lib/auth/guards.test.ts`, `src/proxy.ts`, `src/app/(auth)/signin/page.tsx`, `src/app/(auth)/start/page.tsx`, `src/app/admin/page.tsx`
- Modify: `README.md` (how to run locally, `*.occupi.localhost`)

**Interfaces:**
- Consumes: `orgSlugFromHost`, `readSession`, `withTenant`.
- Produces: `requireSession(): Promise<SessionClaims>` (redirects to `/signin`); `requireMembership(orgSlug: string): Promise<{ userId: string; organizationId: string; role: MembershipRole }>` which looks up the organization by slug and the user's membership inside `withTenant({ userId })` and returns "forbidden" (HTTP 403 page) when there is none; `src/proxy.ts` resolves the organization slug from `Host` using `APP_ROOT_DOMAIN`, forwards it as a request header `x-org-slug`, redirects unauthenticated `/admin` requests to `/signin`, and ignores client-supplied `x-org-slug`.

- [ ] **Step 1: Write failing tests** in `guards.test.ts`: a member gets their role; a signed-in user of organization A calling `requireMembership("b-slug")` is rejected; an unknown slug is rejected the same way as a non-member (no distinguishing message); a request carrying a forged `x-org-slug` header is overwritten by the host-derived value (test the proxy helper that computes headers as a pure function `buildOrgHeaders(host, rootDomain, incoming)`).
- [ ] **Step 2: Run `npm test -- guards`.** Expected: FAIL.
- [ ] **Step 3: Implement** guards, the proxy (confirm the exact file name and exports in the bundled Next 16 docs first), and the placeholder pages: `/signin` (email, then code), `/start` (business name and address, calling `POST /api/organizations`), `/admin` (shows the organization name and the signed-in user, nothing else). Functional only, no styling work.
- [ ] **Step 4: Run all checks:** `npm run lint && npm run typecheck && npm test`. Expected: all PASS.
- [ ] **Step 5: Manual check:** `npm run dev`; sign in with the logged code, create `"Demo Stays"`, visit `demo-stays.occupi.localhost:3000/admin` and see the name; create a second user and organization in a private window and confirm the first organization's `/admin` returns 403 for them.
- [ ] **Step 6: Commit** `git commit -am "add request guards, proxy and placeholder screens"`.

---

## Self-Review

- **Spec coverage:** Tenancy (Organization, Membership, RLS, request context, slugs per tenant): Tasks 2-4, 6-7. Onboarding first steps (sign up, name your business, site address): Tasks 5-7; the checklist, first property and mailbox connection are Plans 2-4. Security (RLS, hashed codes, no demo fallback): Global Constraints and Tasks 2, 5. Platform admin, billing, OTA ingestion, public sites: later plans, listed in the header.
- **Step scan:** every code step names a signature, file and the spec's values; no step defers a decision to "handle edge cases".
- **Type consistency:** `TenantContext`, `withTenant`, `SessionClaims`, `validateSlug` and `createOrganization` are defined in the task that produces them and used with the same names later.
- **Review Focus:** items 1-5 each have a test in Tasks 3-7.
- **Proportion:** this plan is longer than the spec section it implements because it also fixes the scaffold and the security tests; code bodies are left to the implementer.
