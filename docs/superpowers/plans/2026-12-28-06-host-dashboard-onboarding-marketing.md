# Host Dashboard, Onboarding, Marketing Site and Growth Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A host can sign up, get guided to a live booking site in minutes, and run the day from a designed, mobile-first back office; visitors meet a real marketing site with an honest offer; hosts get share-link/QR, a direct-booking savings widget and referrals.

**Architecture:** Presentation only on top of the finished domain layer. One design system (`src/components/ui` + `src/components/admin`) and one `AdminShell` layout wrap every `/admin` page, so no page styles itself from scratch. Each screen that needs data gets one small, tested server function (`src/lib/dashboard/*`) that returns plain, serialisable values; pages stay thin. Marketing pages are static server components. The one schema change is referrals.

**Tech Stack:** Next.js 16 App Router (server components, no new client state libraries), Tailwind 4, existing shadcn-style `ui` primitives, `lucide-react` icons (already used by the public site), `qrcode` (new, SVG output, server only), Vitest + React `renderToStaticMarkup` for render tests.

**Spec:** `docs/superpowers/specs/2026-12-28-occupi-saas-design.md` (sections 2, 5, 6, 7; build order step 5). Inspiration, not copying: Homeyhuts.com (see "Design direction"). Their text, logo and images are never used.

## Design direction (the look to approve before building)

- Feeling: calm, fast, trustworthy; a host on a phone between guests. Warm neutral surfaces (`stone` scale), white cards with a 1px border and soft shadow, one confident accent (Occupi green `#1f6f5c`, same as the default site brand) plus a single warm highlight (`#e8590c`) used only for the primary call to action on marketing pages.
- Type: Instrument Sans headings, Inter body (already loaded in `layout.tsx`); Newsreader italic only for one emphasised phrase in marketing headlines. Numbers use `tabular-nums`.
- Admin layout: left sidebar on desktop (Today, Calendar, Reservations, Properties, Booking site, Inbox and calendars, Share, Billing), fixed bottom tab bar on mobile (Today, Calendar, Reservations, More). Items a role cannot use are not rendered. Content max width 72rem, 24px page padding, 16px card gap.
- Components: `PageHeader`, `Card`, `Stat`, `Badge` (neutral, success, warning, danger, info), `EmptyState` (icon, sentence, one button), `Field` (label, input, hint, error), `Button` variants (primary, secondary, ghost, danger). Every control at least 44px tall on mobile. Visible focus ring. Colour is never the only signal (icon or label too).
- Borrowed ideas (Homeyhuts): hero with a trust line and a live-looking calendar demo; one-calendar story; "solo host vs manager" tiers; outcome stats; a dated offer banner; "without / with" comparison. Occupi's honesty rule: no invented user counts, ratings or revenue-growth claims. Anything numeric on marketing pages is either computed from real data (founding seats left) or plainly a calculator the visitor controls.

## Global Constraints

- Branch `plan-06-host-dashboard-and-marketing`; never commit on `main`. Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Node: `export PATH="/c/Users/risha/AppData/Roaming/nvm/v24.24.0:$PATH"`. Local DB on port 5433 (`npm run db:dev`). `next dev` auto-writes `AGENTS.md`/`CLAUDE.md`: delete them if they appear. Stop only the dev server you started.
- No domain changes to billing, limits, RLS or auth. Existing API routes keep their contracts. Every existing test stays green.
- `adminDb` only in the existing allow-list (`src/lib/platform/**` included). Tenant reads go through `withTenant`.
- Money shown as `formatINR` (`src/lib/format.ts`); dates as local IST day via `todayIST`. All UI strings in plain English, no jargon ("enquiry", not "lead").
- Accessibility floor for every screen: one `h1`, labelled inputs, keyboard reachable, `aria-current="page"` on the active nav item, contrast AA, no horizontal scroll at 360px.
- Marketing and prices: use `PRO_PRICE_PAISE`, `FOUNDING_PRICE_PAISE`, plan limits from `src/lib/billing/plans.ts`; never hard-code a rupee figure or limit in copy. Prices are still the owner's placeholders and the pricing page says "excl. GST".
- Dependencies: add only `qrcode` (+ `@types/qrcode`). No UI kit, no animation library.

## Review Focus

1. A role must never see or reach what it cannot use: STAFF and OWNER_PORTAL get no Billing, Properties-edit or Share links, and the pages themselves still refuse (not just hide).
2. "Today" must use the India calendar day: a stay checking in at 00:30 IST is today's arrival, not yesterday's.
3. Dashboard numbers come only from the caller's organization (RLS) and ignore sample data, cancelled and no-show reservations.
4. Slug availability and referral codes must not let a visitor enumerate organizations beyond a yes/no, and the check is rate limited.
5. Marketing and share pages must render with no database for static content, and must show no invented statistics.
6. Referral credit cannot be claimed twice for one referred organization, nor by an organization for itself.

---

### Task 1: Design system and admin shell

**Files:**
- Create: `src/components/ui/{card,badge,stat,page-header,empty-state,field}.tsx`, `src/components/admin/{admin-shell,nav-items}.tsx`, `src/app/admin/layout.tsx`
- Modify: `src/components/ui/button.tsx` (variants), `src/app/globals.css` (stone neutrals, focus ring, `--color-accent-warm`)
- Test: `src/components/admin/nav-items.test.ts`, `src/components/admin/admin-shell.test.tsx`

**Interfaces:**
- Produces: `navItemsFor(role: MembershipRole): { href: string; label: string; icon: string; mobile: boolean }[]`; `<AdminShell orgName role pathname>{children}</AdminShell>`; the six components above with `className` pass-through.

- [ ] **Step 1: Write failing tests.** `nav-items.test.ts`: OWNER and MANAGER get all eight items in the order of Design direction; STAFF gets Today, Calendar, Reservations, Inbox and calendars only; OWNER_PORTAL gets Today, Calendar, Reservations only; exactly four items per role have `mobile: true` or fewer (Today, Calendar, Reservations plus a "More" entry added by the shell). `admin-shell.test.tsx` (`renderToStaticMarkup`): the item whose href equals `pathname` has `aria-current="page"`; the org name is in the header; both the sidebar `nav` and the mobile `nav` carry `aria-label`s.
- [ ] **Step 2: Run** `npx vitest run src/components/admin` — Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** the components and `nav-items.ts`. `layout.tsx` calls `requireMembership()`, reads the pathname from the `x-pathname` header set in `src/proxy.ts` (add it there if absent), and renders `AdminShell`. Remove the per-page `<main className="mx-auto max-w-...">` wrappers as pages are restyled in Task 6.
- [ ] **Step 4: Run** `npx vitest run src/components/admin` — Expected: PASS. Then `npm run typecheck && npm run lint` — Expected: clean.
- [ ] **Step 5: Commit** `Add design system and admin shell`.

### Task 2: Today screen

**Files:**
- Create: `src/lib/dashboard/today.ts`, `src/lib/dashboard/today.test.ts`, `src/components/admin/{today-list,week-strip}.tsx`
- Modify: `src/app/admin/page.tsx`

**Interfaces:**
- Consumes: `getChecklist(actor)`, `listEnquiries(actor, {status:"NEW"})`, `todayIST(now)`, `can(role, action)`.
- Produces: `getToday(actor: Actor, now?: Date): Promise<{ date: string; arrivals: Stay[]; departures: Stay[]; inHouse: Stay[]; newEnquiries: number; weekOccupancy: { date: string; occupiedUnits: number; totalUnits: number }[] }>` where `Stay = { reservationId; code; guestName; propertyName; unitName; checkIn: string; checkOut: string; guests: number; source: BookingSource; status: ReservationStatus }`. Requires `reservation:read`.

- [ ] **Step 1: Write failing tests** in `today.test.ts` (real DB, `makeOrg`, `seedProperty`): with `now = 2031-03-10T19:00:00Z` (00:30 IST on the 11th) a reservation checking in on `2031-03-11` is an arrival and `date` is `"2031-03-11"`; a stay 3 nights through the 11th appears in `inHouse` but not `arrivals`; a stay checking out on the 11th is a departure and not in-house; CANCELLED, NO_SHOW and sample-property reservations are absent; `weekOccupancy` has 7 entries starting today and counts a unit once per night; another organization's reservations never appear; OWNER_PORTAL gets data, an actor without `reservation:read` cannot exist so test that `getToday` throws `ForbiddenError` for a hand-built role-less actor is not needed.
- [ ] **Step 2: Run** `npx vitest run src/lib/dashboard/today` — Expected: FAIL.
- [ ] **Step 3: Implement `getToday`** with one `withTenant` transaction: three `reservation.findMany` (by checkIn, checkOut, overlap with `status in PENDING|CONFIRMED`, joined to guest, property, unit, `isSample:false`) and one `inventoryNight.groupBy` for the 7 days. The page shows: greeting with org name and date; four `Stat` cards (arrivals, departures, in-house, new enquiries); two lists (arrivals, departures) with guest, property, nights, source badge; the week strip; the setup checklist as a collapsible card until complete, each step a link; empty states with one clear next action ("No arrivals today. Add a booking").
- [ ] **Step 4: Run** the test file — Expected: PASS; run `npm run typecheck`.
- [ ] **Step 5: Commit** `Add Today screen`.

### Task 3: Calendar and reservations screens

**Files:**
- Create: `src/lib/dashboard/calendar-grid.ts`, `src/lib/dashboard/calendar-grid.test.ts`, `src/components/admin/{calendar-timeline,reservation-card}.tsx`
- Modify: `src/app/admin/calendar/page.tsx`, `src/app/admin/reservations/new/page.tsx`, `src/app/admin/reservations/page.tsx` (create if missing: filterable list using `listReservations`)

**Interfaces:**
- Produces: `getCalendarGrid(actor, { from: string; days: number }): Promise<{ days: string[]; rows: { propertyId; propertyName; unitId; unitName; cells: Cell[] }[] }>` with `Cell = { date; state: "FREE"|"BOOKED"|"BLOCKED"; source?: BookingSource|"ICAL"; reservationId?; label?: string; price?: number }`; `days` limited to 1..62, `from` strict ISO date.

- [ ] **Step 1: Write failing tests:** a booked night shows `BOOKED` with the reservation id and guest first name only (no phone/email), an iCal block shows `BLOCKED` with `source:"ICAL"`, a manual block `BLOCKED`, a free night carries the effective nightly price, other organizations' units are absent, sample property absent, `days: 63` and malformed `from` throw a plain `Error`.
- [ ] **Step 2: Run** `npx vitest run src/lib/dashboard/calendar-grid` — Expected: FAIL.
- [ ] **Step 3: Implement** with `inventoryNight` + `dailyRate`/`basePrice` fallback (reuse `src/lib/pricing`). `CalendarTimeline` is a server component rendering a CSS-grid timeline (sticky first column, one row per unit, colour-coded cells: Direct green, Airbnb rose, Booking.com blue, Agoda indigo, other grey, blocked hatched) with a legend, a horizontally scrolling body, 14 days by default and prev/next/today links (`?from=`). Clicking a booked cell opens `/admin/reservations/[id]`; clicking a free cell opens the new-booking form with unit and date prefilled via query string. The reservation list page filters by status and property using query params.
- [ ] **Step 4: Run** the new tests and the existing booking/calendar suites — Expected: PASS.
- [ ] **Step 5: Commit** `Add calendar timeline and reservations list`.

### Task 4: Guided onboarding

**Files:**
- Create: `src/lib/tenancy/slug-check.ts`, `src/lib/tenancy/slug-check.test.ts`, `src/app/api/organizations/slug-check/route.ts`, `src/app/(auth)/start/wizard.tsx`, `src/components/admin/setup-checklist.tsx`
- Modify: `src/app/(auth)/start/page.tsx`, `src/app/(auth)/signin/page.tsx` (designed, OTP behaviour unchanged), `src/lib/onboarding/checklist.ts` (add `href` per step), `src/lib/onboarding/checklist.test.ts`

**Interfaces:**
- Produces: `checkSlug(raw: string): Promise<{ status: "AVAILABLE"|"TAKEN"|"RESERVED"|"INVALID"; slug: string }>` (normalises via the existing `validateSlug`/`isReservedSlug`); `GET /api/organizations/slug-check?slug=` (401 when signed out, 429 after 30 requests a minute per user using `src/lib/site/rate-limit.ts`, body `{status, slug}` only).

- [ ] **Step 1: Write failing tests:** `checkSlug` returns AVAILABLE for a free valid slug, TAKEN for an existing one (case-insensitive), RESERVED for `admin`, INVALID for `a`, `A B`, 60 chars; the route returns 401 signed out and 429 on the 31st request; the response never contains an organization id or name; checklist steps now carry the right `href` and the old step ids are unchanged.
- [ ] **Step 2: Run** `npx vitest run slug-check checklist` — Expected: FAIL.
- [ ] **Step 3: Implement** `checkSlug` with a single `organization.findUnique` through `adminDb`-free path: a `SECURITY DEFINER` SQL function `slug_taken(text) returns boolean` added in migration `<timestamp>_slug_check` (grant execute to `occupi_app`), called with `$queryRaw`. The wizard is a three-step client form (1 Business name and address with live availability and the resulting `name.occupi...` URL shown; 2 First property: name, city, price, which calls `POST /api/properties`, skippable; 3 "Your site is ready": link, share button, next steps from the checklist) with a progress bar; errors inline; keeps the existing `POST /api/organizations` contract and redirect.
- [ ] **Step 4: Run** the tests and `npm run db:migrate` is clean — Expected: PASS.
- [ ] **Step 5: Commit** `Add guided onboarding`.

### Task 5: Marketing site

**Files:**
- Create: `src/lib/platform/founding.ts`, `src/lib/platform/founding.test.ts`, `src/app/(marketing)/{layout,page}.tsx`, `src/app/(marketing)/pricing/page.tsx`, `src/components/marketing/{hero,calendar-demo,compare,features,plans,faq,offer-banner,footer,header}.tsx`
- Delete: `src/app/page.tsx` (the `(marketing)` group serves `/`)

**Interfaces:**
- Produces: `foundingSeatsLeft(): Promise<{ total: 100; taken: number; left: number }>` (counts `subscription.founding = true`, `adminDb`, inside `src/lib/platform/`); pages read it with a 60 second revalidate and fall back to "Limited places" text if the query fails.

- [ ] **Step 1: Write failing tests:** `founding.test.ts` — 0 founding orgs gives `left: 100`; marking 3 gives `left: 97`; never negative above 100 taken. A render test for `<Plans/>`: shows the Free card with `PLANS.FREE.limits`, the Pro card with `PRO_PRICE_PAISE / 100` and "excl. GST", no hard-coded numbers (change the constants in the test via the module and the output follows).
- [ ] **Step 2: Run** `npx vitest run founding marketing` — Expected: FAIL.
- [ ] **Step 3: Implement.** Home sections in order: header (logo, Pricing, Sign in, "Start free" primary); hero ("Run your stays like a big brand." Occupi's line), sub-line "Bookings from your email, dates blocked everywhere, your own booking site. Keep 100% of every direct booking." with CTA "Start free" and "See pricing"; `CalendarDemo` (a static, accessible, clearly-labelled illustration of one month with colour-coded sources, not a product screenshot claim); "How it works" in three steps (email creates the booking, iCal blocks the dates on every other channel, your site takes direct bookings); `Compare` (Without Occupi / With Occupi, qualitative only); features grid (Today screen, unified calendar, email-to-booking, branded site, GST invoices, team roles, owner portal); `DirectSavings` ported from LKHS as a visitor-controlled calculator showing its 15 percent assumption on screen; plans; Founding 100 band with real seats left; FAQ (what we do not do: no channel-manager API, no commission, no card on Free); footer with Sign in, Pricing, support email placeholder from env `NEXT_PUBLIC_SUPPORT_EMAIL`. `/pricing` repeats plans with a limits comparison table and FAQ. Offer banner shows no countdown and no invented discount. Metadata and `og` tags per page.
- [ ] **Step 4: Run** tests; `npm run build` — Expected: `/` and `/pricing` listed; no DB access during build for static parts.
- [ ] **Step 5: Commit** `Add marketing site`.

### Task 6: Restyle remaining admin pages

**Files:**
- Modify: `src/app/admin/{properties,site,integrations,billing}/**/page.tsx` and their client forms, `src/app/platform/page.tsx`, `src/app/forbidden.tsx`
- Test: `src/app/admin/admin-pages.test.tsx`

- [ ] **Step 1: Write failing tests** (render tests with the same session helpers as existing route tests): the billing page is not reachable for STAFF (page throws `forbidden`) while the nav hides it; the properties page shows a "locked" badge for a locked property and an Upgrade link for OWNER only; every restyled page has exactly one `h1`.
- [ ] **Step 2: Run** `npx vitest run admin-pages` — Expected: FAIL.
- [ ] **Step 3: Restyle** each page with `PageHeader`, `Card`, `Badge`, `EmptyState`, `Field`; forms keep their handlers; billing shows plan card, usage meters (`role="progressbar"` with `aria-valuenow`), locked notice, invoices table; platform page becomes a searchable table with the same actions. No behaviour or API changes.
- [ ] **Step 4: Run** the whole suite — Expected: PASS.
- [ ] **Step 5: Commit** `Restyle admin pages`.

### Task 7: Growth features: share link, QR, savings, referrals

**Files:**
- Create: `prisma/migrations/<timestamp>_referrals/migration.sql`, `src/lib/growth/{referrals,share,savings}.ts` and `.test.ts` each, `src/app/admin/share/{page,copy-button}.tsx`, `src/components/admin/savings-card.tsx`
- Modify: `prisma/schema.prisma`, `src/lib/tenancy/create-organization.ts`, `src/app/api/organizations/route.ts`, `src/app/(auth)/start/wizard.tsx`, `src/app/platform/page.tsx`, `src/lib/platform/actions.ts`

**Interfaces:**
- Schema: `Organization.referralCode String @unique` (8 chars, generated at creation, backfilled for existing rows in the migration), `Organization.referredById String?`, new table `referral_credit` (`id`, `referrer_id`, `referred_id` unique, `months`, `granted_by`, `created_at`; plain table, no RLS, written only from `src/lib/platform/`).
- Produces: `siteUrlFor(slug)`, `qrSvg(url): Promise<string>`; `savingsEstimate(actor, now?): Promise<{ directNights; directRevenue; estimatedOtaFeesAvoided; assumptionPercent: 15 }>`; `createOrganization` accepts optional `referralCode` (unknown code ignored, never an error); `grantReferralCredit(adminEmail, referredOrgId): Promise<{ months: 1; duplicate: boolean }>` extends the referrer's paid period by one month once per referred organization, audit-logged, refuses self-referral.

- [ ] **Step 1: Write failing tests:** QR output is an `<svg` string for the public URL and contains no other organization data; `savingsEstimate` counts only DIRECT, non-cancelled, non-sample reservations from the last 90 days and computes `directRevenue * 0.15` rounded to paise; creating an organization with a valid code stores `referredById`, with an invalid or own code stores null; `grantReferralCredit` twice grants once, rejects when `referredById` is null or equals the org, extends the referrer's `currentPeriodEnd` by one month, and non-platform-admins are refused.
- [ ] **Step 2: Run** `npx vitest run growth` — Expected: FAIL.
- [ ] **Step 3: Implement.** Share page: site URL with copy button, QR with download as SVG, a ready-made WhatsApp text, the host's referral link `/start?ref=CODE`, and the savings card (with the 15 percent assumption stated). Platform page lists "referred by" and a "Grant referral month" button that appears when the referred organization has a paid invoice.
- [ ] **Step 4: Run** the new tests, then `npm run db:migrate` and the full suite — Expected: PASS; update the RLS guard expected list only if a tenant table was added (none is).
- [ ] **Step 5: Commit** `Add share link, QR, savings and referrals`.

### Task 8: Verification pass

**Files:** no new files; fixes only.

- [ ] **Step 1: Run** `npm run lint && npm run typecheck && npx vitest run` — Expected: all clean/green.
- [ ] **Step 2: Run** `npm run build` — Expected: success, marketing routes static.
- [ ] **Step 3: Manual check** with a throwaway organization and the dev server: at 1280px and 375px open `/`, `/pricing`, `/start`, `/admin`, `/admin/calendar`, `/admin/share`, `/admin/billing` as OWNER and as STAFF (STAFF must not see Billing or Share); screenshot each; confirm no horizontal scroll at 375px, focus ring visible, and keyboard tab order sensible. Delete the throwaway data, any generated `AGENTS.md`/`CLAUDE.md`, and stop only the server you started.
- [ ] **Step 4: Commit** any fixes as `Polish dashboard and marketing`.
