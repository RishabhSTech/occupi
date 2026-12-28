-- CreateEnum
CREATE TYPE "FeedStatus" AS ENUM ('OK', 'ERROR', 'PAUSED');

-- AlterTable
ALTER TABLE "inventory_night" ADD COLUMN     "feed_id" TEXT;

-- CreateTable
CREATE TABLE "calendar_feed" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "source" "BookingSource" NOT NULL,
    "url_encrypted" TEXT NOT NULL,
    "status" "FeedStatus" NOT NULL DEFAULT 'OK',
    "last_synced_at" TIMESTAMP(3),
    "last_error" TEXT,
    "consecutive_failures" INTEGER NOT NULL DEFAULT 0,
    "lease_until" TIMESTAMP(3),
    "next_run_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_event_count" INTEGER NOT NULL DEFAULT 0,
    "conflict_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "calendar_feed_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "export_token" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "source" "BookingSource" NOT NULL,
    "token" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "export_token_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "calendar_feed_next_run_at_idx" ON "calendar_feed"("next_run_at");

-- CreateIndex
CREATE UNIQUE INDEX "calendar_feed_organization_id_id_key" ON "calendar_feed"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "calendar_feed_organization_id_unit_id_source_key" ON "calendar_feed"("organization_id", "unit_id", "source");

-- CreateIndex
CREATE UNIQUE INDEX "export_token_token_key" ON "export_token"("token");

-- CreateIndex
CREATE UNIQUE INDEX "export_token_organization_id_unit_id_source_key" ON "export_token"("organization_id", "unit_id", "source");

-- CreateIndex
CREATE INDEX "inventory_night_feed_id_idx" ON "inventory_night"("feed_id");

-- AddForeignKey
ALTER TABLE "inventory_night" ADD CONSTRAINT "inventory_night_organization_id_feed_id_fkey" FOREIGN KEY ("organization_id", "feed_id") REFERENCES "calendar_feed"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_feed" ADD CONSTRAINT "calendar_feed_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_feed" ADD CONSTRAINT "calendar_feed_organization_id_unit_id_fkey" FOREIGN KEY ("organization_id", "unit_id") REFERENCES "unit"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "export_token" ADD CONSTRAINT "export_token_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "export_token" ADD CONSTRAINT "export_token_organization_id_unit_id_fkey" FOREIGN KEY ("organization_id", "unit_id") REFERENCES "unit"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;



-- Row-level security (ASCII only).
alter table calendar_feed enable row level security;
alter table calendar_feed force row level security;
create policy tenant_isolation on calendar_feed
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
alter table export_token enable row level security;
alter table export_token force row level security;
create policy tenant_isolation on export_token
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
-- The public .ics endpoint has no session: it may read exactly the row whose secret token it presents.
create policy token_lookup on export_token for select
  using (token = nullif(current_setting('app.export_token', true), ''));
grant select, insert, update, delete on calendar_feed, export_token to occupi_app;
