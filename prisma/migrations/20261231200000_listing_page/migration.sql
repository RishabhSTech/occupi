-- The guest property page: highlights, "things to know" and amenities listed as not included.
-- Additive only. The columns sit on property, so its row level security already covers them.
alter table "property"
  add column "unavailable_amenities" text[] not null default array[]::text[],
  add column "highlights" jsonb not null default '[]',
  add column "things_to_know" jsonb not null default '[]';
