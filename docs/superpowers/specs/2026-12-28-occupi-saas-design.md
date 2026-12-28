# Occupi: a multi-tenant SaaS for Indian hosts, built on LKHS

Status: draft for approval. This is a NEW, separate project (own repo); the LKHS repo is left untouched and keeps running Lime Kraft Home Stays. Name chosen by the owner: Occupi. On 2026-12-28 occupi.com, .app, .co, .io and .so were taken; free and not yet bought: occupihq.com, occupihq.app, occupi.homes, occupi.host, useoccupi.com, getoccupi.app. A trademark search is still to do.

## Intent and why

LKHS runs one boutique stay business in Indore. The owner wants to give the same system to other hosts (1-10 properties, India first) as a subscription product, and to grow it into the fastest-growing, most loved platform in that segment. Small hosts get a "big brand" feel: their own booking site, unified OTA bookings, finance and operations, without a big-brand price.

## Goals

- Any host can sign up, get an isolated workspace, and be running in about 10 minutes.
- Occupi starts as a fresh codebase seeded from LKHS's proven parts (pricing engine, inventory/booking logic, finance calculations, email-import code, admin UI patterns). Lime Kraft Home Stays can move onto Occupi later as a tenant, but LKHS keeps running on its own until then.
- One shared codebase and database; a host can never see another host's data.
- Booking.com, Agoda and Airbnb bookings flow in through the existing email ingestion, per host.
- A launch offer that is simple to understand and hard to refuse (see Offer).
- A best-in-class, mobile-first interface (built with the frontend design skill when we reach UI work).

## Non-goals (for now)

- No channel-manager API (Channex was considered and rejected for cost: about $130/month flat plus $0.50 per unit against roughly Rs 500-1000 revenue per property per month) and no direct OTA API partnerships. Guest and money details come from email only. Dates are blocked in both directions with iCal feeds (section 3b). No price push to OTAs.
- No marketplace or guest-side search across hosts.
- No non-India payments, taxes or languages at launch.
- No native mobile app; the web app stays installable (PWA already exists).

## Anti-goals

- A host seeing or affecting another host's data, ever.
- Silently double-booking because OTAs read iCal feeds slowly. The product must say plainly that OTAs can take hours to pick up changes and show each feed's last-synced time and errors.
- Per-host AI or email costs the business cannot see or cap.

## Constraints from the existing code

- Stack: Next.js 16 (read `node_modules/next/dist/docs/` first, per AGENTS.md), Prisma 7 on Postgres (Supabase), BullMQ worker, Razorpay, SMTP, Anthropic SDK.
- No tenant column exists anywhere in `prisma/schema.prisma`. `Property.slug` is globally unique; `Property.city/state` default to Indore; `MailboxIntegration` and `AnthropicIntegration` are single shared rows; `Channel` rows are global (fine to keep global).
- Auth is OTP by email/mobile with roles (SUPER_ADMIN ... OWNER, INVESTOR) in `src/lib/auth`; `src/proxy.ts` guards routes.
- The demo fallback (`ALLOW_DEMO_FALLBACK`) must never be on in production.

## Approaches considered

1. **One database, `organizationId` on every tenant table, enforced by Postgres row-level security (RLS).** Chosen. Scales to thousands of hosts, reuses all of LKHS, isolation holds even if app code has a bug.
2. Separate deployment per host. Rejected: updates, billing and support do not scale past ~20 hosts.
3. Schema per host. Rejected: slow, painful migrations at scale.

OTA connection: channel-manager API rejected by the owner for now; email ingestion kept.

## Design

### 1. Tenancy

- New `Organization` (the host's business): name, slug (used for `slug.occupi.app` and the public booking site), plan, status, branding (logo, colour), currency (INR), timezone, GSTIN (optional), createdAt.
- New `Membership` (user <-> organization, with a role). A user may belong to several organizations later; at launch most have one. Roles map onto the existing `RoleName`s, scoped per organization.
- Add `organizationId` (required, indexed) to every tenant-owned model: Property, Unit, InventoryNight, PricingRule, DynamicPricing, DailyRate, Reservation, ReservationGuest, ReservationPayment, ChannelProperty, ChannelRoom, ChannelSyncLog, Guest (guests are per host), Transaction, TransactionCategory (host-specific additions; defaults stay global), RecurringExpense, Budget, Message, Notification, EmailEvent, ProcessedEmailMessage, CleaningTask, MaintenanceTask, Stakeholder, StakeholderProperty, Promotion, Review, Wishlist, Amenity links as needed, AuditLog, PropertyAssignment, PushSubscription (via user), MailboxIntegration.
- Global (not tenant-owned): Channel, Amenity catalogue, reference data, OtpCode.
- Uniqueness becomes per tenant: `@@unique([organizationId, slug])` for properties, reservation `code`, and `(organizationId, source, externalReservationId)`. Public URLs are `/{org}/stays/{property}` or `org.occupi.app/stays/{property}`; custom domains later.
- Enforcement: every request resolves an organization (from session membership or the public host/subdomain), and the database connection sets `app.organization_id` for the transaction. RLS policies on every tenant table restrict rows to that value. The Prisma client gets a small wrapper that sets it per request/job, and a test suite proves cross-tenant reads and writes fail. The app's DB role is not a superuser, so it cannot bypass RLS; migrations and platform admin use a separate role.
- Because Occupi is a fresh database, tenancy is built in from the first migration (no backfill). Moving Lime Kraft over later is an import into a new Organization, checked by row counts.
- Platform super admin: a separate, clearly marked area (not the host admin) to see organizations, plans, usage, and support-impersonate with audit logging.

### 2. Onboarding (the first 10 minutes)

Sign up with mobile/email OTP (existing) -> name your business and pick your site address -> add first property (name, city, photos, price; city defaults no longer Indore) -> connect your booking inbox (guided, per OTA, see 3) -> your public booking site is live. A progress checklist stays on the dashboard until every step is done. A sample-data toggle lets people explore before adding real data.

### 3. OTA bookings via email (per host)

- Each organization has its own mailbox connection (the existing IMAP flow, now one row per organization). Guided setup explains how to forward Airbnb/Booking.com/Agoda notification emails to a mailbox the host controls, with a step-by-step per OTA (extends `src/lib/admin/channel-guides.ts`).
- The poller runs per organization; leases and failure counters already exist per row. Polling is staggered so many tenants do not all hit at the same minute.
- Parsing keeps using Claude Haiku, using one platform Anthropic key. Usage (emails parsed) is metered per organization and capped per plan, with a clear "limit reached, upgrade" state rather than silent failure. The per-organization `AnthropicIntegration` row is removed from host UI.
- Property matching, inquiry, confirmed, cancelled and modified flows are unchanged but scoped to the organization.
- Honest status UI: shows last check time, emails imported, and failures, and states that dates reach OTAs through iCal feeds, which they can read slowly (section 3b).
- Later, not now: a forwarding address per host (`slug@in.occupi.app`) so hosts need no IMAP password.

### 3b. Date blocking with iCal (both directions)

Email creates the real reservation (guest, money). iCal only moves dates.

- **Import:** each unit (an OTA listing is a unit; a single-unit property behaves as one) can have one import feed URL per OTA (Airbnb, Booking.com, Agoda). A cron-called endpoint (no queue or worker) fetches each due feed every 15-30 minutes (staggered across organizations) and creates or removes "external blocks" for that property, scoped to the organization. Each feed stores last-synced time, last error and consecutive failures; failures alert the host once, not on every poll.
- **No duplicates:** when an email reservation matches an external block (same property, same dates, same OTA), the block is replaced by the reservation. A block with no matching email stays and is shown as "Booked on <OTA>, details pending".
- **Export:** each unit gets a secret, unguessable export feed URL per OTA (revocable and regenerable). The feed for OTA X includes direct bookings, email reservations, manual blocks and blocks imported from every OTA except X, and leaves out reservations whose source is X (so an OTA never hears its own bookings back), so there are no echo loops.
- **Honesty:** the UI says OTAs can take hours to read feeds. The sync sits behind a small interface (`CalendarSync`) so a channel manager could replace it later without touching callers.
- **Safety:** export URLs expose dates only, never guest data; feeds are rate-limited; imported feed URLs are fetched with SSRF protections (HTTPS only, no private addresses, size and time limits).

### 4. Billing and plans

- Subscription billing with Razorpay Subscriptions (INR, UPI/cards/netbanking), GST invoice per charge. Plans are per organization, priced per property with a free tier. Limits enforced in one place: properties, email parses per month, team members, stakeholder portal.
- Direct-booking payments from guests go to the host's own Razorpay account (Route/linked account) so the platform never holds host money. Commission on direct bookings: 0%.
- Trial and downgrade rules are explicit; downgrading never deletes data, it only locks features.

### 5. Offer ("keep 100% of every direct booking")

- Free forever: 1 property, own booking site, calendar, bookings inbox import (capped parses).
- Founding 100 hosts: Pro features at a rupee price locked for life, a founder badge, and a free guided setup/migration.
- 0% commission on direct bookings, always.
- Indian essentials in the box: UPI/Razorpay checkout, GST invoices, WhatsApp-ready guest messages.
- Exact rupee prices are not decided here; they need the owner's cost and market numbers (see Left to decide).

### 6. Growth loops

Public site footer badge "Powered by Occupi" (removable on paid plans), host referral credits, shareable direct-booking link/QR, and a "your direct-booking savings vs OTA fees" widget that LKHS already has the seed of (`src/components/site/direct-savings.tsx`).

### 7. Interface direction

Mobile-first admin ("today" screen, calendar, inbox), calm and fast, built for non-technical staff (the current back office already leans this way). Distinct, polished visual identity for the brand and the host-branded public sites. I will load the frontend design skill and design the dashboard, onboarding and public booking site before any screen is built, and confirm the look with the owner first.

### 8. Security and reliability

RLS everywhere (above); encrypted per-tenant secrets (existing crypto helper); rate limits per organization; audit log of admin actions; backups and a per-tenant data export (also the exit path hosts expect); error and queue monitoring; remove demo fallback in production builds.

## Build order (each step shippable and tested)

1. Tenancy foundation: Organization/Membership, `organizationId`, RLS, request context, LKHS backfill, cross-tenant test suite.
2. Per-organization mailbox ingestion and platform AI metering, then iCal date blocking in both directions (needs Plan 2's property, reservation and inventory tables).
3. Sign-up, onboarding checklist, branded public sites and subdomains.
4. Plans, limits, Razorpay subscriptions, GST invoices, platform admin.
5. Growth features and the new interface polish (design skill drives the look from step 3 on).

## Left to decide (owner)

- Which domains to buy (suggested: occupihq.com plus occupihq.app) and a trademark search.
- Rupee prices for each plan and the Founding 100 lock-in price.
- Whether sign-up is open at launch or invite-only for the first hosts.

## Left to the builder

Column-level details of each migration, RLS policy naming, subdomain routing mechanics in Next.js 16 (check its docs), Razorpay Route onboarding specifics, and test fixtures.
