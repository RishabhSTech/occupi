-- AlterTable
ALTER TABLE "property" ADD COLUMN     "amenities" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "cancellation_policy" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "house_rules" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "is_sample" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "tagline" TEXT NOT NULL DEFAULT '';


-- Anonymous public sites: the visitor's organization is found by slug only. Everything else is read
-- inside the normal per-organization context by src/lib/site/*, which returns whitelisted fields.
create policy public_slug_lookup on organization for select
  using (slug = nullif(current_setting('app.public_slug', true), ''));
