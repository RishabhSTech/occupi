-- CreateEnum
CREATE TYPE "MailboxStatus" AS ENUM ('CONNECTED', 'ERROR', 'DISCONNECTED');

-- CreateEnum
CREATE TYPE "EmailClassification" AS ENUM ('INQUIRY', 'BOOKING_CONFIRMED', 'BOOKING_CANCELLED', 'BOOKING_MODIFIED', 'OTHER');

-- CreateEnum
CREATE TYPE "ProcessedEmailStatus" AS ENUM ('PROCESSED', 'NEEDS_REVIEW', 'FAILED');

-- CreateTable
CREATE TABLE "mailbox_connection" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "imap_host" TEXT NOT NULL,
    "imap_port" INTEGER NOT NULL,
    "imap_secure" BOOLEAN NOT NULL DEFAULT true,
    "password_encrypted" TEXT NOT NULL,
    "status" "MailboxStatus" NOT NULL DEFAULT 'CONNECTED',
    "last_sync_at" TIMESTAMP(3),
    "consecutive_failures" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "lease_until" TIMESTAMP(3),
    "next_run_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mailbox_connection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "processed_email" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "email_message_id" TEXT NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL,
    "from_address" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "source" "BookingSource",
    "classification" "EmailClassification" NOT NULL,
    "confidence" DOUBLE PRECISION,
    "reservation_id" TEXT,
    "status" "ProcessedEmailStatus" NOT NULL,
    "error" TEXT,
    "summary" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "processed_email_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_usage" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "emails_parsed" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mailbox_connection_organization_id_key" ON "mailbox_connection"("organization_id");

-- CreateIndex
CREATE INDEX "mailbox_connection_next_run_at_idx" ON "mailbox_connection"("next_run_at");

-- CreateIndex
CREATE INDEX "processed_email_organization_id_status_idx" ON "processed_email"("organization_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "processed_email_organization_id_email_message_id_key" ON "processed_email"("organization_id", "email_message_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_usage_organization_id_period_key" ON "ai_usage"("organization_id", "period");

-- AddForeignKey
ALTER TABLE "mailbox_connection" ADD CONSTRAINT "mailbox_connection_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "processed_email" ADD CONSTRAINT "processed_email_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "processed_email" ADD CONSTRAINT "processed_email_organization_id_reservation_id_fkey" FOREIGN KEY ("organization_id", "reservation_id") REFERENCES "reservation"("organization_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;



-- Row-level security (ASCII only).
alter table mailbox_connection enable row level security;
alter table mailbox_connection force row level security;
create policy tenant_isolation on mailbox_connection
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
alter table processed_email enable row level security;
alter table processed_email force row level security;
create policy tenant_isolation on processed_email
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
alter table ai_usage enable row level security;
alter table ai_usage force row level security;
create policy tenant_isolation on ai_usage
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on mailbox_connection, processed_email, ai_usage to occupi_app;
