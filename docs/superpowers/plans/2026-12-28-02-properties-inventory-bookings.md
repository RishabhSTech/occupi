# Occupi Plan 2: Properties, Inventory, Pricing and Bookings

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A host can add properties and units, see availability, price stays (rules, per-date rates, dynamic pricing), and create, confirm, cancel and block dates, with the database making double-booking and cross-tenant references impossible.

**Architecture:** Port LKHS's proven logic (`C:\Users\risha\Desktop\lkhs`, read-only) into Occupi's tenant-scoped model. Pure logic (dates, pricing engine) is copied almost verbatim with its tests; everything that touches the database runs inside `withTenant` and relies on forced RLS from Plan 1. Child tables reference parents through composite foreign keys that include `organization_id`, so a row can never point at another organization's parent. Inventory is one row per occupied unit-night with a unique `(unit_id, date)`.

**Tech Stack:** As Plan 1 (Next.js 16.3.1, Prisma 7, Postgres, Vitest). Read `node_modules/next/dist/docs/` before writing route handlers or pages.

**Spec:** `docs/superpowers/specs/2026-12-28-occupi-saas-design.md` (sections 1 Tenancy, 3b needs this plan's tables). **Builds on:** `docs/superpowers/plans/2026-12-28-01-foundation-tenancy-auth.md` (merged on `main`).

**LKHS files to port from (read-only):** `src/lib/dates.ts`, `src/lib/pricing/engine.ts` and `engine.test.ts`, `src/lib/pricing/quote.ts` and `quote.test.ts`, `src/lib/pricing/settings.ts`, `src/lib/booking/availability.ts`, `src/lib/booking/create-reservation.ts` and `create-reservation.test.ts`, and the models Unit, InventoryNight, PricingRule, DynamicPricing, DailyRate, Guest, Reservation, ReservationGuest in `prisma/schema.prisma`. Do not port notifications, payments, finance transactions, channel sync, messages, reviews or the guest website.

**Not in this plan:** finance (transactions, P&L; "Plan 2b"), email ingestion and iCal (Plan 3), onboarding and public sites (Plan 4), billing (Plan 5), interface polish (Plan 6). Admin pages here are functional placeholders.

## Global Constraints

- Every new tenant table has `organization_id`, RLS enabled AND forced, and a `tenant_isolation` policy as in Plan 1; update `EXPECTED_TENANT_TABLES` and `EXPECTED_RLS_TABLES` in `src/lib/db/rls-guard.test.ts`.
- Every foreign key from a tenant table to another tenant table is composite `(organization_id, parent_id)` referencing the parent's `unique(organization_id, id)`. A guard test fails if any such FK omits `organization_id`.
- Stay dates are calendar dates normalised to UTC midnight; a stay occupies nights from check-in up to the night before check-out, so back-to-back stays (checkout day = next check-in day) are allowed.
- Money is `Decimal(12,2)`, currency `INR`; price per night is never below 0.
- Default tax rate 0.12 (as LKHS) passed as a parameter; a per-organization tax setting is deferred.
- Roles: OWNER and MANAGER may do everything; STAFF may read and create/confirm/cancel reservations and manage blocks, not edit properties, units or pricing; OWNER_PORTAL is read-only. Enforced in services via `can(role, action)`, not by RLS.
- No demo data or fallback users. Reservation codes are public lookup keys later: generate with `crypto.randomInt`, 6 random characters, unique per organization.

## Review Focus

1. Stays across month, year and leap-day boundaries, and check-out on or before check-in, price and book correctly or are rejected with a clear error. Pinned in Tasks 1 and 7.
2. Two concurrent bookings that overlap by even one night: exactly one wins; two that only touch at a check-out/check-in day both succeed. Pinned in Task 7.
3. A row can never reference another organization's parent (unit, property, guest, reservation), even by guessing ids. Pinned in Tasks 2, 3 and 7.
4. Cancelling frees the nights for rebooking; cancelling twice, or cancelling a completed stay, does not corrupt inventory. Pinned in Task 7.
5. A property that is archived, has no units, or a unit that belongs to a different property cannot be booked. Pinned in Task 7.

## File Structure

```
prisma/schema.prisma                      (extend)
prisma/migrations/<ts>_inventory_pricing/migration.sql
prisma/migrations/<ts>_reservations/migration.sql
src/lib/dates.ts (+ .test.ts)             port of LKHS dates
src/lib/pricing/engine.ts (+ .test.ts)    pure pricing engine
src/lib/pricing/quote.ts (+ .test.ts)     DB-backed quoting, dynamic context
src/lib/pricing/settings.ts               dynamic pricing defaults + editor mapping
src/lib/auth/permissions.ts (+ .test.ts)  can(role, action), Actor, ForbiddenError
src/lib/property/properties.ts (+ .test.ts)
src/lib/booking/availability.ts (+ .test.ts)
src/lib/booking/blocks.ts (+ .test.ts)
src/lib/booking/reservations.ts (+ .test.ts)
src/lib/auth/api-guard.ts (+ .test.ts)    route-handler auth
src/app/api/properties/route.ts, src/app/api/properties/[id]/route.ts
src/app/api/reservations/route.ts, src/app/api/reservations/[id]/route.ts
src/app/api/blocks/route.ts
src/app/admin/properties/page.tsx, src/app/admin/calendar/page.tsx, src/app/admin/reservations/new/page.tsx
```

---

### Task 1: Dates and the pricing engine (pure logic)

**Files:**
- Create: `src/lib/dates.ts`, `src/lib/dates.test.ts`, `src/lib/pricing/engine.ts`, `src/lib/pricing/engine.test.ts`

**Interfaces:**
- Produces (`dates.ts`, same names and semantics as LKHS): `toUTCDate`, `parseISODate`, `toISODate`, `addDays`, `differenceInNights`, `eachNight(checkIn, checkOut): Date[]`, `eachDayInclusive`, `startOfMonthUTC`, `endOfMonthUTC`, `addMonths`, `isWeekendNight` (Friday and Saturday nights), `todayUTC`.
- Produces (`engine.ts`): `PricingRuleInput = { name: string; type: "WEEKEND"|"FRIDAY"|"SATURDAY"|"HOLIDAY"|"HIGH_DEMAND"|"LONG_STAY"|"LAST_MINUTE"|"CUSTOM_RANGE"; adjustmentType: "PERCENT"|"FIXED"; adjustmentValue: number; startDate: Date|null; endDate: Date|null; minNights: number|null; priority: number; isActive: boolean }` (plain numbers, so the engine has no Prisma dependency); `buildQuote(input: QuoteInput): Quote`, `findGapNights(occupied: Set<string>, from: Date, to: Date, maxNights: number): string[]`, `applyDynamic(...)`, plus the types `NightPrice`, `QuoteInput`, `Quote`, `DynamicPricingConfig`, `DynamicPricingContext` and label constants, all exactly as in LKHS `engine.ts` except `QuoteInput.rules: PricingRuleInput[]`.

- [ ] **Step 1: Write failing tests.** Port LKHS `engine.test.ts` unchanged except for the `PricingRuleInput` shape, and write `dates.test.ts` with: `eachNight("2028-02-28","2028-03-02")` is 3 nights including `2028-02-29`; `eachNight("2026-12-30","2027-01-02")` crosses the year; `eachNight(x, x)` and `eachNight(later, earlier)` return `[]`; `isWeekendNight` is true for Friday and Saturday only; `toUTCDate("2026-12-28T23:30:00+05:30")` gives the UTC calendar date (`2026-12-28`); `differenceInNights` ignores time of day. Add engine tests: a rule stack never produces a negative nightly price (large negative FIXED adjustment clamps to 0); a quote with `checkOut <= checkIn` has `nightCount 0` and `total` equal to cleaning fee plus tax only is NOT allowed, so `buildQuote` throws `Error("Check-out must be after check-in")`.
- [ ] **Step 2: Run `npx vitest run dates engine`.** Expected: FAIL (modules missing).
- [ ] **Step 3: Port the modules** from LKHS with the two changes above (no `PricingRule` Prisma import; clamp each night's price at 0; throw on non-positive night count).
- [ ] **Step 4: Run tests.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "port dates and pricing engine"`.

### Task 2: Property, unit, inventory and pricing tables

**Files:**
- Modify: `prisma/schema.prisma`, `src/lib/db/rls-guard.test.ts`
- Create: `prisma/migrations/<ts>_inventory_pricing/migration.sql`

**Interfaces:**
- Produces (Prisma models, snake_case columns and tables via `@map`/`@@map`, every one with `organizationId @map("organization_id")` and `@@unique([organizationId, id])` so children can reference it): extend `Property` with `status: PropertyStatus (DRAFT|ACTIVE|ARCHIVED, default DRAFT)`, `description String @default("")`, `city String`, `state String`, `addressLine String @default("")`, `maxGuests Int`, `bedrooms Int`, `bathrooms Int`, `beds Int`, `basePrice Decimal(12,2)`, `cleaningFee Decimal(12,2) @default(0)`, `updatedAt` (no Indore defaults); `Unit { id, organizationId, propertyId, name, maxGuests, bedrooms, bathrooms, beds }`; `InventoryNight { id, organizationId, unitId, date @db.Date, reservationId String?, blockReason String? , @@unique([unitId, date]) }` (reservation FK is added in Task 3); `PricingRule` (as LKHS, with `PricingRuleType` and `AdjustmentType` enums); `DailyRate { propertyId, date, price, @@unique([propertyId, date]) }`; `DynamicPricing` (as LKHS fields, `@@unique([organizationId, propertyId])`).
- Existing Plan 1 `property` rows: none exist outside tests; the migration may add NOT NULL columns without backfill only because the table is empty in every environment. Include a guard in the migration that raises an exception if `property` is non-empty.

- [ ] **Step 1: Write failing tests** in `rls-guard.test.ts`: extend the expected sets with `unit, inventory_night, pricing_rule, daily_rate, dynamic_pricing`; add `it("every foreign key between tenant tables includes organization_id")` that reads `pg_constraint` (contype 'f') for tenant tables whose referenced table is not `organization`/`app_user` and asserts the constrained columns contain `organization_id`. Add `src/lib/db/cross-tenant.test.ts`: seeding orgs A and B with `adminDb`, inserting an `inventory_night` in context A whose `unit_id` belongs to B throws (foreign key violation), and the same for `unit.property_id` and `daily_rate.property_id`.
- [ ] **Step 2: Run `npx vitest run rls-guard cross-tenant`.** Expected: FAIL.
- [ ] **Step 3: Extend the schema, generate the migration** with `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` (or from the last migration state), then append RLS enable/force + `tenant_isolation` policies and `occupi_app` grants for each new table. ASCII only in SQL.
- [ ] **Step 4: Run `npm run db:migrate && npx vitest run`.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "add units, inventory and pricing tables with composite tenant keys"`.

### Task 3: Guest and reservation tables

**Files:**
- Modify: `prisma/schema.prisma`, `src/lib/db/rls-guard.test.ts`, `src/lib/db/cross-tenant.test.ts`
- Create: `prisma/migrations/<ts>_reservations/migration.sql`

**Interfaces:**
- Produces: `Guest { id, organizationId, name, email?, phone?, notes?, createdAt, updatedAt, @@index([organizationId, email]), @@index([organizationId, phone]) }`; enums `ReservationStatus (PENDING|CONFIRMED|CANCELLED|COMPLETED|NO_SHOW)`, `BookingSource (DIRECT|AIRBNB|BOOKING_COM|AGODA|OTHER)`; `Reservation` with the LKHS fields (code, propertyId, unitId, guestId, checkIn/checkOut `@db.Date`, adults, children, status, source, currency `INR`, externalReservationId?, rawData Json?, nightlyRate, nights, subtotal, cleaningFee, taxes, discount, total, platformFee, hostTax, otherCharges, hasCustomFinancials, internalNotes?, timestamps) and `@@unique([organizationId, code])`, `@@unique([organizationId, source, externalReservationId])`; `ReservationGuest` (name, email?, phone?, isPrimary; no ID-document fields yet); `InventoryNight.reservationId` gains a composite FK `(organization_id, reservation_id)` to `reservation` with `ON DELETE SET NULL (reservation_id)`-equivalent behaviour (Postgres 15+ column-list `SET NULL`, otherwise cancel logic deletes nights explicitly and the FK is `ON DELETE RESTRICT`; builder picks and records which).

- [ ] **Step 1: Write failing tests:** extend expected table sets with `guest, reservation, reservation_guest`; cross-tenant test: a `reservation` in context A with `guest_id` from B, with `unit_id` from B, and an `inventory_night` pointing at B's reservation all throw; two reservations in one organization with the same `code` conflict, while the same `code` in two organizations is allowed.
- [ ] **Step 2: Run `npx vitest run rls-guard cross-tenant`.** Expected: FAIL.
- [ ] **Step 3: Extend schema, write migration** (RLS, policies, grants as in Task 2).
- [ ] **Step 4: Run `npm run db:migrate && npx vitest run`.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "add guests and reservations with tenant-scoped keys"`.

### Task 4: Permissions and the property service

**Files:**
- Create: `src/lib/auth/permissions.ts`, `src/lib/auth/permissions.test.ts`, `src/lib/property/properties.ts`, `src/lib/property/properties.test.ts`

**Interfaces:**
- Produces: `type Actor = { userId: string; organizationId: string; role: MembershipRole }`; `type Action = "property:read"|"property:write"|"pricing:write"|"reservation:read"|"reservation:write"|"block:write"`; `can(role: MembershipRole, action: Action): boolean`; `class ForbiddenError extends Error`; `assertCan(actor: Actor, action: Action): void`.
- Produces (`properties.ts`, all run in `withTenant({organizationId, userId})`): `createProperty(actor, input: { name; slug?; description?; city; state; addressLine?; maxGuests; bedrooms; bathrooms; beds; basePrice; cleaningFee? }): Promise<{ ok: true; property } | { ok: false; reason: "SLUG_INVALID"|"SLUG_TAKEN"|"INVALID_INPUT" }>` (slug from `validateSlug`, defaulting to the name; creates one default `Unit` named "Entire home" copying capacity; status `DRAFT`); `updateProperty(actor, propertyId, patch)`; `setPropertyStatus(actor, propertyId, status)`; `listProperties(actor)`; `getProperty(actor, propertyId)`; `addUnit(actor, propertyId, input)`.

- [ ] **Step 1: Write failing tests:** the permission matrix from Global Constraints for every role and action (table-driven); `createProperty` creates a property and one unit for an OWNER; the same slug twice in one organization returns `SLUG_TAKEN`, but in two organizations is fine; STAFF calling `createProperty` throws `ForbiddenError`; negative `basePrice`, zero `maxGuests` and blank name return `INVALID_INPUT`; `listProperties` returns only the actor's organization's rows; an actor of org A cannot `updateProperty` org B's property id (not found, indistinguishable from missing).
- [ ] **Step 2: Run `npx vitest run permissions properties`.** Expected: FAIL.
- [ ] **Step 3: Implement** with Zod input validation; map unique violations (`P2002`) to `SLUG_TAKEN`.
- [ ] **Step 4: Run tests.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "add permissions and property service"`.

### Task 5: Availability and manual blocks

**Files:**
- Create: `src/lib/booking/availability.ts`, `src/lib/booking/availability.test.ts`, `src/lib/booking/blocks.ts`, `src/lib/booking/blocks.test.ts`

**Interfaces:**
- Consumes: `eachNight`, `toUTCDate` (Task 1), `withTenant`, `Actor`/`assertCan` (Task 4).
- Produces: `findAvailableUnitId(tx: Prisma.TransactionClient, propertyId: string, checkIn: Date, checkOut: Date): Promise<string | null>` (takes `tx` so Task 7 can call it inside its transaction); `isPropertyAvailable(actor, propertyId, checkIn, checkOut): Promise<boolean>`; `getBlockedDates(actor, propertyId, from: Date, to: Date): Promise<string[]>` (ISO dates where every unit is occupied); `blockDates(actor, input: { propertyId; unitId?; from: Date; to: Date; reason: string }): Promise<{ ok: true; nights: number } | { ok: false; reason: "CONFLICT"|"NOT_FOUND"|"INVALID_RANGE" }>` (nights `from` inclusive to `to` exclusive, `reservationId` null, `blockReason` set); `unblockDates(actor, input: { propertyId; unitId?; from; to }): Promise<{ removed: number }>` which only removes nights with no reservation.

- [ ] **Step 1: Write failing tests:** a free range is available; a night taken on the only unit makes it unavailable; with two units, one taken leaves the property available; `getBlockedDates` lists only dates where all units are taken; `blockDates` then `isPropertyAvailable` is false; blocking an already-blocked or booked night returns `CONFLICT` and creates nothing (all or none); `unblockDates` never removes a reservation's nights; `from >= to` returns `INVALID_RANGE`; blocking another organization's property returns `NOT_FOUND`; STAFF may block, OWNER_PORTAL may not.
- [ ] **Step 2: Run `npx vitest run availability blocks`.** Expected: FAIL.
- [ ] **Step 3: Implement** (port LKHS `availability.ts`; blocks use `createMany` in one transaction and map the unique violation on `(unit_id, date)` to `CONFLICT`).
- [ ] **Step 4: Run tests.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "add availability and manual date blocks"`.

### Task 6: Pricing persistence and quoting

**Files:**
- Create: `src/lib/pricing/settings.ts`, `src/lib/pricing/quote.ts`, `src/lib/pricing/quote.test.ts`, `src/lib/pricing/manage.ts`, `src/lib/pricing/manage.test.ts`

**Interfaces:**
- Consumes: `buildQuote`, `findGapNights` (Task 1), tables from Task 2, `Actor` (Task 4).
- Produces: `DEFAULT_DYNAMIC_PRICING` and `DynamicPricingSettings` (as LKHS `settings.ts`); `quoteStay(tx: Prisma.TransactionClient, propertyId: string, checkIn: Date, checkOut: Date, opts?: { taxRate?: number; cleaningFee?: number }): Promise<Quote>` (loads rules, daily-rate overrides, dynamic context scoped to the organization; "portfolio demand" counts only the organization's other active properties); `quoteForActor(actor, propertyId, checkIn, checkOut): Promise<Quote>`; management functions requiring `pricing:write`: `upsertPricingRule`, `deletePricingRule`, `setDailyRate(actor, propertyId, date, price)`, `clearDailyRate`, `saveDynamicPricing(actor, propertyId, settings)`.

- [ ] **Step 1: Write failing tests:** port LKHS `quote.test.ts`; a weekend rule plus a per-date override prices a Friday-Saturday-Sunday stay as expected (override wins); dynamic pricing disabled means no dynamic labels, enabled with a booked neighbouring night discounts a gap night; demand signal ignores other organizations' properties even when they are fully booked; STAFF calling `setDailyRate` throws `ForbiddenError`; a stay with `checkOut <= checkIn` rejects with the engine's error.
- [ ] **Step 2: Run `npx vitest run quote manage`.** Expected: FAIL.
- [ ] **Step 3: Implement** by porting LKHS `quote.ts` against `tx`, filtering every query by the context's organization (RLS already does; still pass `organizationId` explicitly where a `groupBy` spans properties).
- [ ] **Step 4: Run tests.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "add quoting, dynamic pricing settings and pricing management"`.

### Task 7: Reservation lifecycle

**Files:**
- Create: `src/lib/booking/reservations.ts`, `src/lib/booking/reservations.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 4, 5, 6.
- Produces: `class InventoryConflictError`, `class GuestConflictError` (messages as LKHS); `createReservation(actor, input: { propertyId; unitId?; checkIn: Date; checkOut: Date; adults: number; children?: number; guest: { name; email?; phone? }; source?: BookingSource; externalReservationId?: string; status?: "PENDING"|"CONFIRMED"; financials?: { grossRevenue; platformFee; hostTax; otherCharges } }): Promise<Reservation>`; `confirmReservation(actor, reservationId): Promise<Reservation>` (PENDING to CONFIRMED); `cancelReservation(actor, reservationId): Promise<boolean>` (true when it changed something; deletes the reservation's inventory nights); `updateReservationDates(actor, reservationId, checkIn, checkOut): Promise<Reservation>`; `getReservation(actor, id)`; `listReservations(actor, filter: { propertyId?; from?; to?; status? })`.
- Behaviour: one transaction does guest upsert, quote (unless `financials`), reservation insert and `inventoryNight.createMany`; the unique `(unit_id, date)` violation maps to `InventoryConflictError`. Guest matching by email then phone within the organization; email and phone matching two different guests throws `GuestConflictError`. Code format `OC-<year><6 chars>` from `crypto.randomInt`, retry on `(organization_id, code)` collision. Only `ACTIVE` properties with at least one unit are bookable; a `unitId` must belong to the property. `(organization, source, externalReservationId)` makes email-ingested bookings idempotent: a duplicate returns the existing reservation instead of creating another.

- [ ] **Step 1: Write failing tests** (real database): creating a stay books each night and quotes it; `checkOut <= checkIn` throws; a stay crossing 2028-02-29 books 3 nights; **concurrency:** two `Promise.all` bookings overlapping by one night give exactly one success and one `InventoryConflictError`; back-to-back stays (A out 10th, B in 10th) both succeed; cancel frees nights so the same dates can be booked again; cancelling twice returns `false` the second time and a `COMPLETED` reservation cannot be cancelled; confirm moves PENDING to CONFIRMED and is idempotent; DRAFT/ARCHIVED property, property with no units, and a unit of another property each throw a clear error; an actor of another organization gets not-found for any reservation id; guest reused across bookings by email; email and phone of two different guests throws `GuestConflictError`; OWNER_PORTAL cannot create; a repeated `(source, externalReservationId)` returns the same reservation id; updating dates to a conflicting range leaves the original nights untouched (all or nothing).
- [ ] **Step 2: Run `npx vitest run reservations`.** Expected: FAIL.
- [ ] **Step 3: Implement** (port the transactional core of LKHS `create-reservation.ts`: lines for `createReservation`, `confirmReservation`, `cancelReservation`, `updateReservation`; drop notifications, payments, finance posting and channel sync).
- [ ] **Step 4: Run the whole suite.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "add reservation lifecycle with race-safe inventory locking"`.

### Task 8: API routes and route guard

**Files:**
- Create: `src/lib/auth/api-guard.ts`, `src/lib/auth/api-guard.test.ts`, route files listed in File Structure, `src/app/api/properties/properties-routes.test.ts`, `src/app/api/reservations/reservations-routes.test.ts`

**Interfaces:**
- Produces: `authenticateRequest(request: NextRequest): Promise<{ ok: true; actor: Actor } | { ok: false; response: NextResponse }>` (reads the session cookie and the host-derived `x-org-slug`, checks membership with `findMembership`; 401 when unauthenticated, 403 when not a member or no organization on the host); routes: `POST/GET /api/properties`, `GET/PATCH /api/properties/[id]`, `POST/GET /api/reservations`, `GET/PATCH /api/reservations/[id]` (PATCH body `{ action: "confirm"|"cancel" }` or `{ checkIn, checkOut }`), `POST/DELETE /api/blocks`. Errors map: `ForbiddenError` 403, `InventoryConflictError` 409, validation 400, not found 404. Bodies validated with Zod; dates as `YYYY-MM-DD`.

- [ ] **Step 1: Write failing tests:** `authenticateRequest` returns 401 without a cookie, 403 for a non-member and for a host with no organization, and the actor with the right role for a member; route tests call handlers directly with `NextRequest` carrying a real session cookie and `x-org-slug`: create property 201, STAFF create property 403, booking conflict 409, invalid dates 400, another organization's ids 404.
- [ ] **Step 2: Run `npx vitest run api-guard routes`.** Expected: FAIL.
- [ ] **Step 3: Implement** the guard and routes (check the Next 16 route handler docs for dynamic segment `params` being a Promise).
- [ ] **Step 4: Run the whole suite plus `npm run lint && npm run typecheck`.** Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "add property, reservation and block API routes"`.

### Task 9: Placeholder admin pages and manual check

**Files:**
- Create: `src/app/admin/properties/page.tsx`, `src/app/admin/calendar/page.tsx`, `src/app/admin/reservations/new/page.tsx`
- Modify: `src/app/admin/page.tsx` (links to the three pages)

**Interfaces:**
- Consumes: services from Tasks 4-7 through `requireMembership()` from Plan 1; pages are server components calling services directly, forms post to the Task 8 routes.

- [ ] **Step 1: Implement** plain, unstyled-beyond-Tailwind-basics pages: property list with an "Add property" form (name, city, state, capacity, price); a calendar page for one property and month listing each night as free, booked (with reservation code) or blocked, with block and unblock buttons; a new-booking form (property, dates, guest, adults) showing the quote before submitting. No visual design work; Plan 6 redesigns these.
- [ ] **Step 2: Run `npm run lint && npm run typecheck && npx vitest run && npm run build`.** Expected: all PASS.
- [ ] **Step 3: Manual check** with `npm run dev` and `*.occupi.localhost:3000`: add a property, book 3 nights, see them booked in the calendar, book an overlapping stay and see the conflict message, cancel the first and rebook, block a date and see the booking form refuse it. Clean up the test rows afterwards.
- [ ] **Step 4: Commit** `git commit -m "add placeholder admin pages for properties, calendar and bookings"`.

---

## Self-Review

- **Spec coverage:** Tenancy of property, inventory, pricing, guests, reservations (spec section 1): Tasks 2-3 with composite keys; LKHS parity for pricing engine, dynamic pricing, availability, reservation lifecycle: Tasks 1, 5-7; roles in services: Task 4; manual blocks and `externalReservationId` idempotency that Plan 3 (email, iCal) needs: Tasks 5 and 7; finance, notifications, payments: deliberately deferred (see header).
- **Step scan:** every code step names signatures and the exact behaviours tests pin; bodies are left to ports of named LKHS files.
- **Type consistency:** `Actor`, `ForbiddenError`, `PricingRuleInput`, `Quote`, `InventoryConflictError`, `findAvailableUnitId(tx, ...)` and `quoteStay(tx, ...)` are defined once and reused with the same names.
- **Review Focus:** items 1-5 each map to tests in Tasks 1, 2, 3, 7.
- **Proportion:** the plan is longer than the spec section because it fixes the schema decisions (composite keys, roles) the spec only implies.
