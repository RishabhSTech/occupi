# Onboarding, Public Sites and Enquiries Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every host gets a live, branded public site at `<slug>.<root domain>` (properties, photos, live availability, price quote, enquiry form), plus a first-10-minutes onboarding checklist and sample data on the admin dashboard.

**Architecture:** Anonymous visitors never get a database role of their own. The proxy resolves the organization from the Host header only (already built); a narrow server module (`src/lib/site/*`) looks the organization up by slug through one extra RLS policy, then runs every other read inside `withTenant({organizationId})` and returns only whitelisted fields of ACTIVE, non-sample properties. Guests cannot pay yet (Plan 5), so a guest submits an **enquiry**: it holds no dates, creates no reservation, and emails the owners. Sign-up (OTP + `/start`) already exists and is reused.

**Tech Stack:** Next.js 16 (`proxy.ts`, rewrites), Prisma 7, Postgres RLS, Zod 4, Vitest. Plain semantic HTML with the host's brand colour; the designed UI is Plan 6.

**Spec:** `docs/superpowers/specs/2026-12-28-occupi-saas-design.md` (sections 2, 6, 7, 8; build order step 3).

## Global Constraints

- Branch `plan-04-signup-onboarding-sites`; never commit on `main`. Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Node: `export PATH="/c/Users/risha/AppData/Roaming/nvm/v24.24.0:$PATH"`. Local DB on port 5433 (`npm run db:dev`).
- Migrations: `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, append RLS + grants (ASCII only), `npm run db:migrate`, `npx prisma generate`. Every new tenant table: `organization_id`, forced RLS policy `tenant_isolation`, composite FK `(organization_id, parent_id)`, entry in the `rls-guard` expected list and `cross-tenant.test.ts`.
- Organization comes from the Host header only (`x-org-slug`, set by `proxy.ts`); never from a query string, body or client header.
- Public code never reads `guest`, `reservation`, `processed_email`, `mailbox_connection`, `calendar_feed`, `export_token` or any secret column. It is enforced by a test that lists the tables `src/lib/site/**` may query.
- `adminDb` stays limited to its existing allow-list (guard test).
- Currency INR, timezone Asia/Kolkata, dates are `YYYY-MM-DD` UTC calendar dates (`src/lib/dates.ts`).
- Free plan shows a "Powered by Occupi" footer link; paid plans may hide it (plan field is a string, values `FREE` and anything else).
- Rupee prices, domains, trademark, open-vs-invite signup are NOT decided here (spec "Left to decide"). Signup stays open as today.

## Review Focus

1. Site of org A on host `a.<root>` never shows org B's properties, photos, availability or prices, including with a forged `x-org-slug` or `Host` header variant (`A.<root>`, `a.<root>.evil.test`, `b.a.<root>`).
2. DRAFT, ARCHIVED and sample properties, and every property of a suspended organization, are invisible and return 404 (same body as an unknown slug).
3. No guest, reservation, payout or internal note ever appears in public JSON/HTML; availability exposes only blocked dates.
4. The enquiry form cannot be used to spam owners, inject email headers or HTML, or create calendar holds; a hostile body (huge text, 400-night span, past dates) is rejected cheaply.
5. Quote and availability endpoints cannot be used to enumerate other organizations or run unbounded work (date span capped by `MAX_STAY_NIGHTS`, range capped, rate limited).
6. Onboarding checklist reflects real state (not a stored flag that drifts) and sample data never counts as "first property done" nor reaches the public site or iCal exports.

---

### Task 1: Organization branding

**Files:**
- Modify: `prisma/schema.prisma` (Organization: `tagline String @default("")`, `brandColor String @default("#1f6f5c") @map("brand_color")`, `contactPhone String @default("")`, `contactEmail String @default("")`, `whatsapp String @default("")`), new migration `20261230100000_org_branding`
- Create: `src/lib/tenancy/branding.ts`, `src/lib/tenancy/branding.test.ts`

**Interfaces:**
- Consumes: `Actor`, `assertCan(actor, "property:write")`, `withTenant`.
- Produces: `updateBranding(actor: Actor, input: BrandingInput): Promise<Branding>` and `getBranding(actor): Promise<Branding>`; `type Branding = { name: string; tagline: string; brandColor: string; contactPhone: string; contactEmail: string; whatsapp: string }`.

- [ ] **Step 1: Failing tests** (`branding.test.ts`): `updateBranding` as OWNER saves and `getBranding` returns it; STAFF gets `ForbiddenError`; `brandColor` must match `/^#[0-9a-f]{6}$/i` else plain `Error` ("Choose a colour like #1f6f5c"); `tagline` max 120, `name` 1-80 trimmed (empty name rejected); `whatsapp`/`contactPhone` accept digits, spaces, `+`, `-` only, max 20; `contactEmail` must be an email or empty; org B's branding never changes when A updates.
- [ ] **Step 2:** Run `npx vitest run tenancy/branding`; expect FAIL (module missing).
- [ ] **Step 3:** Add schema columns and migration (no RLS change: `organization` already has policies; extend its update policy only if a test shows owners cannot update; keep it owner/manager only via the service). Implement the two functions with Zod; the update runs `tx.organization.update({where:{id: actor.organizationId}})`.
- [ ] **Step 4:** `npm run db:migrate && npx prisma generate`, run the test; expect PASS, then full suite, lint, typecheck.
- [ ] **Step 5: Commit** `Add organization branding`.

### Task 2: Public site lookup (the only anonymous read path)

**Files:**
- Modify: `prisma/schema.prisma` (`Property.isSample Boolean @default(false) @map("is_sample")`), new migration `20261230110000_public_site_lookup` adding RLS policy `public_slug_lookup` on `organization` FOR SELECT USING `slug = nullif(current_setting('app.public_slug', true), '')` (same pattern as `export_token` `token_lookup`)
- Create: `src/lib/site/public.ts`, `src/lib/site/public.test.ts`
- Modify: `src/lib/db/tenant.ts` is NOT changed; the lookup sets `app.public_slug` itself with `set_config` inside its own transaction.

**Interfaces:**
- Produces:
  - `resolvePublicOrg(slug: string): Promise<{ organizationId: string; branding: Branding & { showBadge: boolean } } | null>` (null for unknown slug, reserved slug, or organization status other than `ACTIVE`)
  - `listPublicProperties(organizationId: string): Promise<PublicPropertyCard[]>`
  - `getPublicProperty(organizationId: string, propertySlug: string): Promise<PublicProperty | null>`
  - `type PublicPropertyCard = { slug; name; city; state; maxGuests; bedrooms; bathrooms; fromPrice: number; photos: string[] }`; `PublicProperty` adds `description`, `beds`, `cleaningFee`.
  - Only `status ACTIVE` and `isSample false` properties are returned.

- [ ] **Step 1: Failing tests:** two orgs each with an ACTIVE property, a DRAFT, an ARCHIVED and a sample property. `resolvePublicOrg("a-slug")` returns A only; unknown slug, reserved slug (`admin`), uppercase/whitespace variants and a `SUSPENDED` org return null; `listPublicProperties(A)` returns exactly A's ACTIVE non-sample property; property fields are exactly the whitelist (assert `Object.keys` equality, so adding a column cannot leak); `getPublicProperty(A, <B's property slug>)` is null; with no `app.public_slug` set the db role still cannot read organizations (assert via `db` raw query returning 0 rows).
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement. `resolvePublicOrg` normalises the slug with `normaliseSlug`, rejects `isReservedSlug`, runs `db.$transaction` with `set_config('app.public_slug', slug, true)` then `organization.findUnique`. Everything else uses `withTenant({organizationId})`, `select` with an explicit field list. Add the table-allowlist test described in Global Constraints (`src/lib/site/allowed-tables.test.ts`: grep `src/lib/site/**/*.ts` non-test files for `tx\.(\w+)\.` and `db\.(\w+)\.` and assert the set is a subset of `organization, property, unit, inventoryNight, pricingRule, dailyRate, dynamicPricing, propertyPhoto, enquiry`).
- [ ] **Step 4:** Migrate, run tests, full suite, lint, typecheck; update `rls-guard` expectation if it lists policies.
- [ ] **Step 5: Commit** `Add public site lookup`.

### Task 3: Property photos (URLs, ordered)

**Files:**
- Modify: `prisma/schema.prisma` (model `PropertyPhoto`: `id`, `organizationId`, `propertyId`, `url`, `alt String @default("")`, `position Int`, `createdAt`; unique `(organizationId, propertyId, position)` deferrable not needed, so reorder rewrites positions in one transaction; composite FK to property ON DELETE CASCADE), migration `20261230120000_property_photos` with RLS + grants
- Create: `src/lib/property/photos.ts`, `src/lib/property/photos.test.ts`
- Modify: `src/lib/site/public.ts` to include `photos` (ordered urls), `rls-guard.test.ts`, `cross-tenant.test.ts`

**Interfaces:**
- Produces: `addPhoto(actor, propertyId, {url, alt?}): Promise<{id: string}>`, `removePhoto(actor, photoId): Promise<void>`, `reorderPhotos(actor, propertyId, orderedIds: string[]): Promise<void>`, `listPhotos(actor, propertyId)`. Max 12 per property. URL must be `https:` and at most 500 chars (use `assertSafeUrl` for syntax only; the server never fetches it). Uploads (storage) are deferred; this is URL-only.

- [ ] **Step 1: Failing tests:** add/list order; 13th photo rejected; `http://`, `javascript:` and `data:` URLs rejected; reorder with a missing or foreign id throws and changes nothing; STAFF forbidden; org B cannot add to or see A's photos (cross-tenant); deleting a property removes photos; public property output lists photos in position order.
- [ ] **Step 2:** Run; expect FAIL. **Step 3:** Implement with migration. **Step 4:** Run tests + full suite, lint, typecheck. **Step 5: Commit** `Add property photos`.

### Task 4: Public availability and quote

**Files:**
- Create: `src/lib/site/availability.ts`, `src/lib/site/availability.test.ts`, `src/lib/site/rate-limit.ts`, `src/lib/site/rate-limit.test.ts`, `src/app/api/public/availability/route.ts`, `src/app/api/public/quote/route.ts`, `src/app/api/public/public-routes.test.ts`

**Interfaces:**
- Consumes: `resolvePublicOrg`, `getPublicProperty`, `getBlockedDates`/`findAvailableUnitId` internals (`quoteStay(tx, propertyId, checkIn, checkOut)` from `src/lib/pricing/quote.ts`).
- Produces: `publicBlockedDates(organizationId, propertySlug, from, to): Promise<string[] | null>` (range at most 400 days, null for unknown property); `publicQuote(organizationId, propertySlug, checkIn, checkOut, guests): Promise<{available: boolean; nights: number; total: number; breakdown: ...} | null>` (reuses `quoteStay`, returns only totals and the per-night prices, never rule names or internal config); `createRateLimiter({limit, windowMs}): (key: string, now?: number) => boolean`.
- Routes: `GET /api/public/availability?property=<slug>&from=&to=` and `GET /api/public/quote?property=&checkIn=&checkOut=&guests=`. Organization from `x-org-slug` header via `resolvePublicOrg`; 404 `{"error":"NOT_FOUND"}` (identical body) for unknown org/property/draft; 400 for bad dates; 429 over 60 requests/minute per IP+org (`x-forwarded-for` first hop, fallback "unknown").

- [ ] **Step 1: Failing tests:** blocked dates of A's property exclude B's blocks; reservations and feed blocks both appear only as dates; quote total equals `quoteStay` result for the same dates; stay over `MAX_STAY_NIGHTS`, check-out not after check-in, past check-in (before today in Asia/Kolkata), range over 400 days, guests above `maxGuests` or below 1 all rejected as 400; `available:false` when dates are taken (no reason given); forged header `x-org-slug: b` sent to a host without slug (route test builds request with explicit header and no proxy) still resolves only through `resolvePublicOrg` of the header the proxy set, and the test asserts an unknown slug is 404; response JSON keys exactly equal the whitelist; rate limiter allows 60 then blocks, window resets.
- [ ] **Step 2:** Run; expect FAIL. **Step 3:** Implement. **Step 4:** Run tests + suite, lint, typecheck. **Step 5: Commit** `Add public availability and quote`.

### Task 5: Enquiries

**Files:**
- Modify: `prisma/schema.prisma` (enum `EnquiryStatus {NEW HANDLED}`; model `Enquiry`: `id`, `organizationId`, `propertyId`, `guestName`, `guestPhone`, `guestEmail`, `checkIn`, `checkOut`, `guests`, `message`, `status`, `createdAt`; composite FK to property; index `(organizationId, status, createdAt)`), migration `20261230130000_enquiries` with RLS + grants
- Create: `src/lib/site/enquiry.ts`, `src/lib/site/enquiry.test.ts`, `src/app/api/public/enquiry/route.ts`, `src/app/api/enquiries/route.ts`, `src/app/api/enquiries/[id]/route.ts`, `src/app/api/enquiries/enquiries-routes.test.ts`
- Modify: `rls-guard.test.ts`, `cross-tenant.test.ts`

**Interfaces:**
- Consumes: `alertOwners(orgId, subject, body, sender?)`, `createRateLimiter`.
- Produces: `submitEnquiry(organizationId, input, deps?: {sender?, now?}): Promise<{ok: true} | {ok: false, reason: "NOT_FOUND" | "INVALID" | "RATE_LIMITED" | "DUPLICATE"}>`; `listEnquiries(actor, {status?})`, `markEnquiryHandled(actor, id)`. Input: `{propertySlug, name, phone, email?, checkIn, checkOut, guests, message?, website?}` where `website` is a honeypot (non-empty means silently return `{ok:true}` and store nothing).
- Rules: name 1-80, phone 7-20 chars of digits/space/+/-, email optional valid, message max 1000, CR/LF stripped from name/subject text, dates validated like Task 4, same phone+property+dates within 24h is DUPLICATE (stored once, still ok to the visitor), max 5 enquiries per phone per day and 20 per organization per hour (RATE_LIMITED). Owner email is plain text only (no HTML), subject `New enquiry: <property>` built from stored data with newlines removed.

- [ ] **Step 1: Failing tests:** valid enquiry stored and one owner email captured (`capturingSender`) containing name, phone, dates and no HTML tags; honeypot stores nothing and sends nothing; name `"Eve\r\nBcc: x@y.z"` stores sanitized text and the subject has no newline; unknown/DRAFT/other-org property slug is NOT_FOUND; 400-night and past dates INVALID; duplicate stored once; sixth same-phone enquiry RATE_LIMITED; creates NO reservation and NO inventory night (counts unchanged); staff can list and mark handled, `OWNER_PORTAL` cannot; org B cannot list or mark A's enquiries.
- [ ] **Step 2:** Run; expect FAIL. **Step 3:** Implement; public route reads org from `x-org-slug`, body limited to 8 KB (reject larger with 413), always 200 `{ok:true}` for DUPLICATE/honeypot. **Step 4:** Run tests + suite, lint, typecheck. **Step 5: Commit** `Add guest enquiries`.

### Task 6: Onboarding checklist and sample data

**Files:**
- Create: `src/lib/onboarding/checklist.ts`, `src/lib/onboarding/checklist.test.ts`, `src/lib/onboarding/sample.ts`, `src/lib/onboarding/sample.test.ts`, `src/app/api/onboarding/sample/route.ts`, `src/app/api/onboarding/route.ts`
- Modify: `src/app/admin/page.tsx` (render checklist), `src/lib/ical/export.ts` and `src/lib/mailbox/match-property.ts` (skip `isSample` properties)

**Interfaces:**
- Produces: `getChecklist(actor): Promise<{ steps: {id: "business" | "property" | "photo" | "price" | "live" | "inbox" | "calendar"; done: boolean}[]; doneCount: number; total: number }>` computed from real rows: `business` (always true once the org exists), `property` (a non-sample property exists), `photo` (one has a photo), `price` (basePrice > 0), `live` (one ACTIVE non-sample), `inbox` (mailbox connected), `calendar` (a calendar feed exists). `createSampleProperty(actor)` creates "Sample Villa" (isSample true, ACTIVE internally, one unit, base price 5000, one example photo URL) once per organization; `removeSampleData(actor)` deletes it.
- Routes: `GET /api/onboarding`, `POST` and `DELETE /api/onboarding/sample` (OWNER/MANAGER only).

- [ ] **Step 1: Failing tests:** new org has `doneCount 1`; sample property does NOT complete `property`, `live` or `calendar`; adding a real property with price and photo then activating it flips `property`, `photo`, `price`, `live`; connecting mailbox and adding a feed flip `inbox` and `calendar`; deleting the property flips them back (derived, not stored); creating the sample twice leaves one; `removeSampleData` removes only the sample; sample property never appears in `listPublicProperties`, never in export feeds, and `matchPropertyByHint` ignores it; STAFF cannot create sample data.
- [ ] **Step 2:** Run; expect FAIL. **Step 3:** Implement and wire the dashboard as a plain list with links to existing pages. **Step 4:** Run tests + suite, lint, typecheck. **Step 5: Commit** `Add onboarding checklist and sample data`.

### Task 7: Subdomain routing and the public pages

**Files:**
- Modify: `src/proxy.ts` (rewrite rules), `src/proxy` test file if present
- Create: `src/app/site/layout.tsx`, `src/app/site/page.tsx`, `src/app/site/p/[slug]/page.tsx`, `src/app/site/not-found.tsx`, `src/app/site/enquiry-form.tsx` (client), `src/lib/site/routing.ts`, `src/lib/site/routing.test.ts`, `src/lib/site/pages.test.tsx` (render tests with the server functions)

**Interfaces:**
- Produces: `rewriteForSite(pathname: string, orgSlug: string | null): string | null` returns the internal path (`/` -> `/site`, `/p/<slug>` -> `/site/p/<slug>`) only when an organization slug exists and the path is not one of `/admin`, `/api`, `/ical`, `/_next`, `/signin`, `/start`, `/favicon.ico`; otherwise null (root-domain traffic is untouched, and `/site/...` typed directly on any host is rewritten to `/site-not-found` so internal paths are not reachable).
- Pages: home lists property cards (photo, name, city, "from ₹X / night"); property page shows photos, description, facts, a date picker form that calls the Task 4 endpoints (shows blocked dates, live quote) and the enquiry form; header uses `brandColor` as CSS variable and the business name, tagline, phone/WhatsApp link (`https://wa.me/<digits>`); footer "Powered by Occupi" link when `showBadge`; `generateMetadata` sets title and description; unknown org, DRAFT property or suspended org render the same 404 page with status 404; pages are dynamic (no stale cache across tenants: `export const dynamic = "force-dynamic"`).

- [ ] **Step 1: Failing tests:** `rewriteForSite` table of cases (including `/admin`, `/api/x`, `/ical/t.ics`, `/site/p/x` typed directly, no org slug); proxy test: host `a.occupi.localhost:3000` + `/` rewrites to `/site` and sets `x-org-slug: a`; a client-sent `x-org-slug: b` is discarded; host `A.occupi.localhost:3000`, `a.occupi.localhost:3000.evil.test` and `b.a.occupi.localhost:3000` do not resolve an organization. Render tests: home with two orgs shows only the visiting org's property names; DRAFT property page returns not-found; suspended org returns not-found; rendered HTML contains no guest or reservation strings (seed a guest named "Secret Guest" and assert absence); badge present on FREE, absent on a paid plan; WhatsApp link digits only.
- [ ] **Step 2:** Run; expect FAIL. **Step 3:** Implement. Check the Next 16 docs in `node_modules/next/dist/docs` for `proxy` rewrite API before writing it. **Step 4:** Run tests + suite, lint, typecheck, `npm run build`. **Step 5: Commit** `Add branded public sites on subdomains`.

### Task 8: Host management routes, admin pages, end-to-end check

**Files:**
- Create: `src/app/api/branding/route.ts`, `src/app/api/properties/[id]/photos/route.ts`, `src/app/api/properties/[id]/photos/[photoId]/route.ts`, `src/app/api/branding/branding-routes.test.ts`, `src/app/admin/site/page.tsx` (plain forms for branding, share link, enquiries list), `src/app/admin/site/site-forms.tsx`
- Modify: `src/app/admin/page.tsx` (links), `src/app/admin/properties/page.tsx` (photo URL field per property)

- [ ] **Step 1: Failing route tests:** `GET/PATCH /api/branding` (401 anonymous, 403 non-member, STAFF can read not write, never returns other org data); photo routes `POST` (201), `PATCH` reorder, `DELETE` with the same permissions as Task 3 and org isolation; enquiries list route shows only the caller's organization.
- [ ] **Step 2:** Run; expect FAIL. **Step 3:** Implement routes and the plain admin pages.
- [ ] **Step 4:** Run lint, typecheck, full suite, `npm run build`.
- [ ] **Step 5: Manual check** (start only the dev server I start and stop it afterwards): seed two orgs via a throwaway test that holds the data; with `curl -H "Host: a.occupi.localhost:3000" http://localhost:3000/` confirm A's site lists only A's ACTIVE property, `b.occupi.localhost:3000` shows only B's, a DRAFT property page and an unknown subdomain give identical 404 bodies, `/api/public/quote` returns a total, the enquiry POST stores one row and a captured owner email, and no response contains the seeded guest name. Remove throwaway files and rows.
- [ ] **Step 6: Commit** `Add branding, photo and site admin routes`.

---

## Self-review notes

- Spec coverage: onboarding checklist and sample data (T6), branded public sites and subdomains (T2, T7), footer badge and savings loop seed (T7; referral credits and the savings widget stay in Plan 6), per-tenant isolation tests (T2, T7). Sign-up itself already exists (Plan 1). Not covered on purpose: photo upload to storage, custom domains, guest payment (Plan 5), designed UI (Plan 6).
- Decisions the owner may want to veto: photos are pasted https URLs for now; enquiries instead of instant booking until Razorpay exists; sample property is a real row flagged `is_sample`.

---

## Revision 1 (owner direction, before any code of Task 2 onward)

The owner wants every host's public property page to look like the LKHS property page (Airbnb style), "just the property name" in the header, a small Occupi logo allowed, "the same template we receive". This replaces the plain-HTML pages in Task 7 and adds listing detail fields. LKHS stays read-only; its components are copied into Occupi, not imported.

- **Template (Task 7 is now the port):** copy and adapt from `lkhs/src/components/property/{gallery,booking-card,date-range-picker,mobile-booking-bar,place-offers,things-to-know,listing-highlights}.tsx`, `ui/{button,popover,sheet,calendar,calendar-skeleton}.tsx`, `lib/{utils,format}.ts`, the globals.css design tokens and the three fonts (Newsreader, Instrument Sans, Inter). Layout is the LKHS one: breadcrumb, gallery (hero + 4 grid on desktop, swipe strip on mobile, lightbox), title, location and facts row, overview, what this place offers, sleeping arrangements, location, sticky booking card on desktop, bottom "Check availability" bar and sheet on mobile, things to know. Sections with no data are omitted, never shown empty. Reviews are omitted until Occupi has reviews.
- **Booking card:** same date picker (blocked dates greyed), guests, live quote breakdown. The final button is "Request to book" (opens the enquiry form in the card / sheet) until Plan 5 adds payment; copy says the host will confirm.
- **Host brand colour:** overrides the template's `--primary` and azure accent through CSS variables on the site layout. Fonts and everything else are the LKHS look.
- **Header and footer:** slim header with the host's business name (and the property name as the page title); a small Occupi logo mark in the footer, "Powered by Occupi" link on the free plan only.
- **New Task 3b, listing details** (before Task 7): `Property` gets `tagline`, `amenities String[]`, `houseRules`, `cancellationPolicy` plus a host editor in Task 8 and public output in Task 2 (whitelist extended). Amenity names map to icons through a ported, trimmed icon registry.
- **Dependencies added in Task 7:** `lucide-react`, `framer-motion`, `class-variance-authority`, `clsx`, `tailwind-merge`, `date-fns`, `react-day-picker`, `@base-ui/react`, `tw-animate-css`.
- Plan 6 still owns the dashboard and onboarding look; the public page is done to the LKHS standard here.
