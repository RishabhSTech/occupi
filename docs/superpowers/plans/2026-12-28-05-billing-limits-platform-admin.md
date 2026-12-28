# Plans, Limits, Razorpay Billing, GST Invoices and Platform Admin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hosts can upgrade from Free to Pro with Razorpay Subscriptions, receive GST invoices, and every plan limit (properties, AI-parsed emails, team members, owner portal, footer badge) is enforced in one place; the platform owner can see and manage all organizations.

**Architecture:** One module, `src/lib/billing/entitlements.ts`, answers "what may this organization do right now" from its subscription row; every feature asks it (never reads `org.plan` directly). Razorpay is behind a small `BillingGateway` interface (real REST implementation + in-memory fake for tests), so nothing in the suite needs a Razorpay account. Subscription state changes arrive only through a signature-verified, idempotent webhook. Downgrading never deletes data: extra properties become *locked* (hidden from the public site, cannot be activated) while calendars, iCal and existing bookings keep working. Platform admin is a separate `/platform` area for emails in `PLATFORM_ADMIN_EMAILS`, using `adminDb` from one allow-listed folder and writing an audit log.

**Tech Stack:** Next.js 16, Prisma 7, Postgres RLS, Zod 4, Vitest, Razorpay REST API (`fetch`, no SDK), `node:crypto` HMAC.

**Spec:** `docs/superpowers/specs/2026-12-28-occupi-saas-design.md` (sections 4, 5, 8; build order step 4).

## Global Constraints

- Branch `plan-05-billing-limits-platform-admin`; never commit on `main`. Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Node: `export PATH="/c/Users/risha/AppData/Roaming/nvm/v24.24.0:$PATH"`. Local DB on port 5433 (`npm run db:dev`).
- Migrations: `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, append RLS + grants (ASCII only), `npm run db:migrate`, `npx prisma generate`. Every new tenant table: `organization_id`, forced RLS `tenant_isolation`, composite FK `(organization_id, parent_id)`, entry in `rls-guard` expected list and `cross-tenant.test.ts`.
- Secrets (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) come from env only, are never logged, returned or committed; `.env.example` lists names without values.
- Currency INR; money is stored as integer **paise**. Dates `YYYY-MM-DD` UTC (`src/lib/dates.ts`).
- **Rupee prices are not decided by the owner.** They live in one config file (`PRO_PRICE_PAISE`, `FOUNDING_PRICE_PAISE` in `src/lib/billing/plans.ts`) with clearly marked placeholders (Pro 99900 paise = Rs 999/month, Founding 79900) so the owner changes one line. Prices exclude GST; GST is 18 percent.
- Plan limits (placeholders, one table in `plans.ts`): FREE = 1 property, 100 AI emails/month, 2 team members, no owner portal, badge shown. PRO = 10 properties, 1500 AI emails/month, 10 team members, owner portal, badge removable.
- Downgrade rule (explicit): data is never deleted. Over-limit properties (all but the oldest `limit` by `createdAt`) are *locked*: hidden from the public site, cannot be set ACTIVE, still shown in admin with a "locked" label; their calendar, iCal export/import, reservations and inbox matching keep working so no double-booking appears.
- Trial rule: no card-free trial; Free is the trial. Founding 100 is a flag set by the platform owner that fixes the price at `FOUNDING_PRICE_PAISE` for life and shows a badge.
- Direct-booking guest payments (Razorpay Route to the host's own account) are **not** in this plan; they need real linked-account onboarding and are scheduled separately. Commission stays 0 percent.
- `adminDb` is allowed only in the existing allow-list plus the new folder `src/lib/platform/**` (update the guard test in Task 6).
- Webhooks and the platform area never trust client-supplied organization ids except where the platform admin path explicitly takes one.

## Review Focus

1. A forged, replayed or reordered webhook (bad signature, same event twice, `cancelled` arriving before `activated`) never grants Pro for free, never double-issues an invoice and never corrupts state.
2. Limits cannot be bypassed by concurrent requests (two property creates at the limit) or by editing the plan field; downgrade with too many properties locks instead of deleting, and nothing leaks locked properties to the public site.
3. One organization can never see another's subscription, invoices or usage; a non-platform-admin (including an organization OWNER) gets 403 on `/api/platform/*`.
4. GST maths: CGST+SGST (same state) vs IGST (different state) sum exactly to 18 percent with paise rounding, invoice numbers are gapless and unique per financial year even under concurrent payments.
5. Razorpay being down or returning errors shows a clear host message and changes no local state.
6. Suspending an organization from platform admin takes its public site down (404) and blocks its API with 403, and is audit-logged.

---

## File Structure

- `src/lib/billing/plans.ts`: plan catalogue, limits, prices, GST rate, `PlanId`.
- `src/lib/billing/entitlements.ts`: `getEntitlements`, `assertWithinLimit`, `lockedPropertyIds`, `LimitError`.
- `src/lib/billing/subscription.ts`: subscribe, cancel, state transitions applied from webhooks.
- `src/lib/billing/gateway.ts` / `razorpay.ts` / `fake-gateway.ts`: `BillingGateway` interface, REST implementation, test fake.
- `src/lib/billing/webhook.ts`: signature check, event routing, idempotency.
- `src/lib/billing/invoice.ts`: numbering, GST split, listing, HTML render.
- `src/lib/platform/*`: platform admin services (organizations list, suspend, founding, audit log).
- Routes: `src/app/api/billing/{route,subscribe,cancel,webhook}`, `src/app/api/platform/organizations[/id]`.
- Admin pages: `src/app/admin/billing/page.tsx`, `src/app/platform/page.tsx`.

---

### Task 1: Plan catalogue, subscription table and entitlements

**Files:** Create `src/lib/billing/plans.ts`, `src/lib/billing/entitlements.ts`, tests `plans.test.ts`, `entitlements.test.ts`. Modify `prisma/schema.prisma` (new `Subscription`, `BillingEvent`, `Invoice`, `AuditLog` models; `Organization` gets `gstin String @default("")`, `billingState String @default("")`), migration `20261230140000_billing` with RLS/grants, `rls-guard.test.ts`, `cross-tenant.test.ts`.

**Interfaces:**
- Produces: `type PlanId = "FREE" | "PRO"`; `PLANS: Record<PlanId, {name; limits: {properties; aiEmailsPerMonth; teamMembers; ownerPortal; removeBadge}; pricePaise}>`; `getEntitlements(organizationId): Promise<{plan: PlanId; status: "FREE"|"ACTIVE"|"PAST_DUE"|"CANCELED"; limits; founding: boolean; periodEnd: Date|null}>`; `class LimitError extends Error { limit: keyof Limits }`.
- Models (all tenant tables with composite FKs, unique `(organizationId)` on `Subscription`): `Subscription {plan, status, razorpaySubscriptionId?, currentPeriodEnd?, founding, canceledAt?}`; `BillingEvent {eventId, type}` unique `(organizationId, eventId)`; `Invoice {number, financialYear, baseAmountPaise, cgstPaise, sgstPaise, igstPaise, totalPaise, razorpayPaymentId, buyerName, buyerGstin, buyerState, issuedAt}` unique `(number)` and `(organizationId, razorpayPaymentId)`; `AuditLog {actor, action, detail Json, createdAt}`.

- [ ] **Step 1: Write failing tests.** `plans.test.ts`: FREE and PRO limit values equal the Global Constraints table; prices are integer paise; `getEntitlements` for an organization with no subscription row returns FREE/`FREE`; with an ACTIVE PRO row returns PRO limits; with CANCELED or a past `currentPeriodEnd` plus status PAST_DUE older than 7 days returns FREE limits (grace of 7 days for PAST_DUE, still PRO inside it). Cross-tenant test: an A subscription row pointing at B's organization is rejected.
- [ ] **Step 2: Run, expect FAIL** (module missing).
- [ ] **Step 3: Implement** schema, migration, `plans.ts`, `getEntitlements` (reads via `withTenant`; `Organization.plan` is no longer read for decisions, only kept for display and set by the webhook).
- [ ] **Step 4: Run tests, expect PASS; commit "Add plans and entitlements".**

### Task 2: Enforce every limit in one place

**Files:** Modify `src/lib/property/properties.ts`, `src/lib/property/properties.ts` (`setPropertyStatus`), `src/lib/mailbox/connection.ts`, `src/lib/mailbox/extract.ts` (or its metering call), `src/lib/mailbox/limits.ts`, `src/lib/site/public.ts`, `src/lib/auth/permissions.ts` if role checks need the plan; Create `src/lib/tenancy/members.ts` (`addMember(actor, {email, role})`, OWNER only) and tests `src/lib/billing/limits-enforcement.test.ts`, `src/lib/tenancy/members.test.ts`. Modify `src/lib/auth/api-guard.ts` `errorResponse` so `LimitError` becomes 402 `{error:"LIMIT_REACHED", limit}`.

**Interfaces:**
- Consumes: `getEntitlements`, `LimitError` (Task 1).
- Produces: `assertWithinLimit(tx, organizationId, "properties"|"teamMembers", incoming = 1)` (counts inside the caller's transaction after taking `pg_advisory_xact_lock(hashtext(organizationId))` so concurrent creates cannot both pass); `lockedPropertyIds(organizationId): Promise<Set<string>>`.

- [ ] **Step 1: Failing tests.** FREE org: second `createProperty` throws `LimitError("properties")`; two concurrent creates at the limit leave exactly one new row; PRO org allows up to 10 and rejects the 11th; `addMember` rejects the 3rd member on FREE and any `OWNER_PORTAL` member on FREE; the mailbox status `limit` equals the plan's AI limit and ingestion stops counting past it with the existing "limit reached" state; downgrade case: PRO org with 3 properties whose subscription becomes CANCELED keeps all 3 rows, `lockedPropertyIds` returns the 2 newest, `setPropertyStatus(..., "ACTIVE")` on a locked one throws `LimitError`, `listPublicProperties` omits locked ones and `getPublicProperty` returns null for them, `showBadge` is false on PRO and true on FREE; route test: limit error is HTTP 402.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** by routing each call site through `getEntitlements`/`assertWithinLimit`; delete the `FREE_PLAN_AI_EMAILS_PER_MONTH` constant use (keep `periodOf`); `showBadge` derives from `limits.removeBadge === false`.
- [ ] **Step 4: Run whole suite, expect PASS; commit "Enforce plan limits".**

### Task 3: Billing gateway, subscribe and cancel

**Files:** Create `src/lib/billing/gateway.ts`, `razorpay.ts`, `fake-gateway.ts`, `subscription.ts`, tests `razorpay.test.ts` (mocked `fetch`), `subscription.test.ts`; routes `src/app/api/billing/route.ts` (GET summary), `subscribe/route.ts`, `cancel/route.ts` with `billing-routes.test.ts`; `.env.example` gains the three Razorpay names.

**Interfaces:**
- `interface BillingGateway { createSubscription(input: {organizationId; plan: "PRO"; amountPaise: number; email: string}): Promise<{id: string; checkoutUrl: string}>; cancelSubscription(id: string): Promise<void> }`; `getGateway(): BillingGateway` returns the Razorpay one when keys exist, otherwise throws `BillingUnavailableError` (host sees "Billing is not available yet").
- `startUpgrade(actor): Promise<{checkoutUrl}>` (OWNER only; refuses when already ACTIVE; price = founding ? founding : pro), `cancelSubscription(actor)` (OWNER only; cancels at period end, status stays ACTIVE until the webhook says otherwise), `getBillingSummary(actor)` (plan, status, limits, usage counts, founding, next renewal, last 12 invoices).

- [ ] **Step 1: Failing tests.** Razorpay client sends Basic auth, amounts in paise, `notes.organization_id`, never logs the secret, maps a 4xx/5xx or network error to `BillingUnavailableError` with no local state change; `startUpgrade` stores a PENDING-less record only after the gateway succeeds (a gateway failure leaves no row); STAFF/MANAGER get 403 on subscribe and cancel; STAFF can GET the summary; summary never contains another organization's invoices; routes 401/403/402-free.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** the Razorpay REST calls (`POST /v1/subscriptions` with a plan id created once per price and cached in `Subscription`-independent env `RAZORPAY_PRO_PLAN_ID`, `RAZORPAY_FOUNDING_PLAN_ID`) and the services.
- [ ] **Step 4: Run tests, expect PASS; commit "Add Razorpay subscription start and cancel".**

### Task 4: Signed, idempotent webhook

**Files:** Create `src/lib/billing/webhook.ts`, `src/app/api/billing/webhook/route.ts`, tests `webhook.test.ts`, route test.

**Interfaces:**
- `verifySignature(rawBody: string, signature: string | null, secret: string): boolean` (HMAC SHA-256 hex, timing-safe); `handleWebhook(rawBody: string): Promise<"APPLIED"|"DUPLICATE"|"IGNORED">`; the organization comes only from `payload.subscription.entity.notes.organization_id`.
- Event mapping: `subscription.activated`/`subscription.charged` to ACTIVE PRO with `currentPeriodEnd`; `payment.failed` or `subscription.pending`/`halted` to PAST_DUE; `subscription.cancelled`/`completed` to CANCELED (and `Organization.plan` back to FREE). `subscription.charged` also issues the invoice (Task 5 function, called here).

- [ ] **Step 1: Failing tests.** Wrong or missing signature gives 400 and changes nothing; same `x-razorpay-event-id` twice applies once (second returns DUPLICATE, one invoice only); unknown organization id or malformed payload is IGNORED with 200 (Razorpay must not retry forever) and no row; out-of-order: `cancelled` then a late `activated` for the same subscription id does not reactivate; a webhook for org A's subscription id carrying org B's id in notes is ignored (subscription id must match the stored row); body over 64 KB gives 413; the secret is read from env at call time.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** Store the Razorpay subscription id at subscribe time; compare it on every event; record `BillingEvent` in the same transaction as the state change so replay is atomic.
- [ ] **Step 4: Run tests, expect PASS; commit "Add billing webhook".**

### Task 5: GST invoices

**Files:** Create `src/lib/billing/invoice.ts`, `invoice.test.ts`, `src/app/api/billing/invoices/[id]/route.ts` (HTML), a SQL function `next_invoice_number(fy text)` in a new migration `20261230150000_invoice_numbers` (counter table `invoice_counter(fy, last)` without RLS, executable by `occupi_app`, no direct table grant).

**Interfaces:**
- `splitGst(baseAmountPaise: number, supplierState: string, buyerState: string): {cgstPaise; sgstPaise; igstPaise; totalPaise}`; `financialYearOf(date: Date): string` (`"2026-27"`, April start, IST); `issueInvoice(tx, organizationId, {razorpayPaymentId, baseAmountPaise, issuedAt}): Promise<{id; number}>` with number `OCC/2026-27/000001`; `renderInvoiceHtml(invoice, supplier)`; supplier details from env (`SUPPLIER_NAME`, `SUPPLIER_GSTIN`, `SUPPLIER_STATE`, `SUPPLIER_ADDRESS`).

- [ ] **Step 1: Failing tests.** Same state: cgst = sgst = 9 percent each, igst 0; different state: igst 18 percent; odd paise amounts (e.g. 99901) always satisfy `base + cgst + sgst + igst = total` with the half-paise going to CGST; empty buyer state is treated as different state (IGST); April 1 IST starts a new financial year and numbering restarts at 000001; 20 concurrent `issueInvoice` calls yield 20 unique gapless numbers; the same `razorpayPaymentId` twice returns the existing invoice; HTML escapes buyer name (script tag test), contains supplier GSTIN, numbers, tax lines; the route returns the invoice only to a member of the owning organization (404 for others).
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** (atomic `insert ... on conflict (fy) do update set last = invoice_counter.last + 1 returning last`).
- [ ] **Step 4: Run tests, expect PASS; commit "Add GST invoices".**

### Task 6: Platform admin and audit log

**Files:** Create `src/lib/platform/guard.ts` (`isPlatformAdmin(email)` from `PLATFORM_ADMIN_EMAILS`, comma list, case-insensitive), `src/lib/platform/organizations.ts` (`listOrganizations`, `setOrganizationStatus`, `setFounding`), `src/lib/platform/audit.ts`, routes `src/app/api/platform/organizations/route.ts` and `[id]/route.ts`, page `src/app/platform/page.tsx`, tests for each. Modify the `adminDb` guard test allow-list to add `src/lib/platform/`.

**Interfaces:**
- `listOrganizations(): Promise<{id; slug; name; plan; status; founding; properties; members; emailsThisMonth; createdAt}[]>` (counts only, never guest data); `setOrganizationStatus(adminEmail, organizationId, "ACTIVE"|"SUSPENDED", reason)`; `setFounding(adminEmail, organizationId, boolean)`; every call writes an `AuditLog` row for that organization.

- [ ] **Step 1: Failing tests.** An organization OWNER and an anonymous caller get 403/401 on every `/api/platform/*` route; an email in the allow-list passes (case-insensitive, whitespace trimmed); empty `PLATFORM_ADMIN_EMAILS` means nobody is admin; suspending sets status SUSPENDED, the organization's public site resolves to 404, `authenticateRequest` returns 403 for its members, un-suspending restores; each change creates an audit row with actor email and reason; list output contains no email addresses of guests or reservation fields (shape test); invalid status value gives 400.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement**, including suspended-org check in `authenticateRequest` (one query per request, cached per request) if not already present.
- [ ] **Step 4: Run tests, expect PASS; commit "Add platform admin".**

### Task 7: Host billing page, wiring and final checks

**Files:** Create `src/app/admin/billing/page.tsx` plus small client buttons (`upgrade-button.tsx`, `cancel-button.tsx`), a "Billing" link and a limit-reached message on the admin pages that create properties/members; modify `src/app/admin/page.tsx`.

- [ ] **Step 1:** Page shows plan, usage versus limits, renewal date, locked-property notice, invoice list with links, Upgrade (OWNER only; opens `checkoutUrl`), Cancel; a 402 from any admin form shows "Your plan allows N. Upgrade to add more." (plain HTML; designed UI is Plan 6).
- [ ] **Step 2: Verify.** `npm run lint`, `npm run typecheck`, `npx vitest run` (all green), `npm run build`. Manual check with a seeded org and the fake gateway: upgrade flow returns a checkout URL, a signed test webhook flips the org to PRO and creates one invoice, the HTML invoice renders, second identical webhook changes nothing, cancel webhook downgrades and locks extras, suspended org site returns 404. Delete throwaway files and any `AGENTS.md`/`CLAUDE.md` generated by `next dev`; stop only the dev server you started.
- [ ] **Step 3: Commit "Add billing page".**

---

## Revision 1 (owner decision during Task 2): no Razorpay for now

The owner said: remove Razorpay; the team confirms payment after onboarding the client, and the platform admin moves the organization to paid. This **supersedes** the Razorpay parts of Global Constraints and Tasks 3, 4, 5, 6 and 7.

- **Dropped:** `BillingGateway`, `razorpay.ts`, fake gateway, subscribe/cancel routes, the webhook route, `BillingEvent` use, Razorpay env names and plan ids. Nothing in the app calls an external payment service.
- **Task 3 (replaces gateway/subscribe/cancel): Offline payment and plan changes by the platform admin.** `recordPayment(adminEmail, organizationId, {baseAmountPaise, reference, paidOn, months})` (idempotent per `(organizationId, reference)`): sets the subscription PRO and ACTIVE, extends `currentPeriodEnd` by `months` from the later of now and the current end, issues the GST invoice (Task 4), writes an audit row. `setPlan(adminEmail, organizationId, "FREE")` ends paid time now (status CANCELED, period end now) without deleting data. `setFounding` as planned.
- **Task 4 (was webhook, now GST invoices):** as old Task 5, with `razorpayPaymentId` renamed `paymentReference` (bank or UPI reference typed by the admin). A migration drops `Subscription.razorpaySubscriptionId` and renames the invoice column.
- **Task 5 (was platform admin):** unchanged scope (list, suspend, founding, audit) plus the Task 3 actions as routes `POST /api/platform/organizations/[id]/payments` and `PATCH /api/platform/organizations/[id]` (`plan`, `status`, `founding`), and `/platform` page forms.
- **Task 6 (was host billing page):** host sees plan, usage versus limits, renewal date, locked-property notice, invoices; a **Request upgrade** button (OWNER only) emails the platform admins and writes an audit row; no checkout.
- **Entitlement expiry rule (changes Task 1):** nothing ends a paid period automatically any more, so `getEntitlements` ends it: PRO while `now <= periodEnd + 7 days` for ACTIVE and PAST_DUE; PRO with no `periodEnd` means an admin grant with no expiry; CANCELED is PRO only until `periodEnd`. Past the grace the organization is FREE (extras locked, nothing deleted).
- **Review Focus changes:** item 1 becomes "an admin recording the same payment reference twice never extends the period or issues a second invoice"; item 5 is dropped.
