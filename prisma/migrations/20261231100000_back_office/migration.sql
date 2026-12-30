-- Back office: money, reviews, messages, housekeeping and owners. Only adds; nothing is dropped or rewritten.

ALTER TYPE "MembershipRole" ADD VALUE IF NOT EXISTS 'CLEANER';

CREATE TYPE "PropertyType" AS ENUM ('VILLA', 'APARTMENT', 'HOME', 'COTTAGE');
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'PUBLISHED', 'HIDDEN');
CREATE TYPE "ReviewSource" AS ENUM ('DIRECT', 'AIRBNB', 'BOOKING_COM', 'AGODA', 'MAKEMYTRIP', 'VRBO', 'GOOGLE', 'OTHER');
CREATE TYPE "TripType" AS ENUM ('SOLO', 'COUPLE', 'FAMILY', 'FRIENDS', 'BUSINESS', 'GROUP');
CREATE TYPE "TransactionCategoryGroup" AS ENUM ('INITIAL_INVESTMENT', 'RECURRING_EXPENSE', 'ONE_TIME_EXPENSE', 'REVENUE', 'OTA_FEE', 'PAYMENT_FEE', 'DEPOSIT');
CREATE TYPE "TransactionType" AS ENUM ('INVESTMENT', 'REVENUE', 'EXPENSE', 'OTA_FEE', 'PAYMENT_FEE', 'DEPOSIT_IN', 'DEPOSIT_OUT', 'REFUND');
CREATE TYPE "TransactionStatus" AS ENUM ('PENDING', 'PAID', 'OVERDUE', 'APPROVED');
CREATE TYPE "ExpenseFrequency" AS ENUM ('ONE_TIME', 'MONTHLY', 'YEARLY');
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'UPI', 'BANK_TRANSFER', 'CARD', 'OTHER');
CREATE TYPE "MessageChannel" AS ENUM ('EMAIL', 'WHATSAPP', 'SMS', 'OTA', 'CHAT');
CREATE TYPE "MessageDirection" AS ENUM ('INBOUND', 'OUTBOUND');
CREATE TYPE "MessageStatus" AS ENUM ('QUEUED', 'SENT', 'DELIVERED', 'FAILED');
CREATE TYPE "CleaningStatus" AS ENUM ('CHECKOUT', 'CLEANING_REQUIRED', 'CLEANING', 'INSPECTION', 'READY');
CREATE TYPE "MaintenancePriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');
CREATE TYPE "MaintenanceStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');
CREATE TYPE "StakeholderType" AS ENUM ('OWNER', 'INVESTOR', 'PARTNER');
CREATE TYPE "RecurringExpenseStatus" AS ENUM ('ACTIVE', 'PAUSED', 'ENDED');

ALTER TABLE "property" ADD COLUMN "location_area" TEXT NOT NULL DEFAULT '';
ALTER TABLE "property" ADD COLUMN "latitude" DOUBLE PRECISION;
ALTER TABLE "property" ADD COLUMN "longitude" DOUBLE PRECISION;
ALTER TABLE "property" ADD COLUMN "property_type" "PropertyType" NOT NULL DEFAULT 'HOME';
ALTER TABLE "property" ADD COLUMN "is_guest_favourite" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "property" ADD COLUMN "check_in_from" TEXT DEFAULT '2:00 pm';
ALTER TABLE "property" ADD COLUMN "check_in_to" TEXT DEFAULT '9:00 pm';
ALTER TABLE "property" ADD COLUMN "check_out_by" TEXT DEFAULT '11:00 am';
ALTER TABLE "property" ADD COLUMN "exclude_from_back_office" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "reservation" ADD COLUMN "advance_paid" DECIMAL(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "audit_log" ADD COLUMN "user_id" TEXT;
ALTER TABLE "audit_log" ADD COLUMN "user_name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "audit_log" ADD COLUMN "entity_type" TEXT NOT NULL DEFAULT '';
ALTER TABLE "audit_log" ADD COLUMN "entity_id" TEXT;
ALTER TABLE "audit_log" ADD COLUMN "reservation_id" TEXT;
ALTER TABLE "audit_log" ADD COLUMN "summary" TEXT NOT NULL DEFAULT '';
ALTER TABLE "audit_log" ADD COLUMN "metadata" JSONB;
ALTER TABLE "audit_log" ALTER COLUMN "actor" SET DEFAULT '';

ALTER TABLE "membership" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "property" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "property_photo" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "enquiry" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "unit" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "inventory_night" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "pricing_rule" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "daily_rate" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "dynamic_pricing" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "guest" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "reservation" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "reservation_guest" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "calendar_feed" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "export_token" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "mailbox_connection" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "processed_email" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "ai_usage" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "subscription" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "billing_event" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "invoice" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');
ALTER TABLE "audit_log" ALTER COLUMN "organization_id" SET DEFAULT nullif(current_setting('app.organization_id', true), '');

CREATE TABLE "transaction_category" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL DEFAULT nullif(current_setting('app.organization_id', true), ''),
  "name" TEXT NOT NULL,
  "group" "TransactionCategoryGroup" NOT NULL,
  "is_refundable_deposit" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "transaction_category_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "transaction_category_organization_id_name_group_key" ON "transaction_category"("organization_id", "name", "group");
CREATE UNIQUE INDEX "transaction_category_organization_id_id_key" ON "transaction_category"("organization_id", "id");

CREATE TABLE "recurring_expense" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL DEFAULT nullif(current_setting('app.organization_id', true), ''),
  "property_id" TEXT NOT NULL,
  "category_id" TEXT NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "frequency" "ExpenseFrequency" NOT NULL,
  "day_of_month" INTEGER NOT NULL DEFAULT 1,
  "description" TEXT,
  "status" "RecurringExpenseStatus" NOT NULL DEFAULT 'ACTIVE',
  "start_date" DATE NOT NULL,
  "end_date" DATE,
  "next_run_date" DATE NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "recurring_expense_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "recurring_expense_organization_id_id_key" ON "recurring_expense"("organization_id", "id");

CREATE TABLE "ledger_entry" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL DEFAULT nullif(current_setting('app.organization_id', true), ''),
  "property_id" TEXT NOT NULL,
  "category_id" TEXT NOT NULL,
  "type" "TransactionType" NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "date" DATE NOT NULL,
  "paid_on" DATE,
  "description" TEXT,
  "payment_method" "PaymentMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
  "status" "TransactionStatus" NOT NULL DEFAULT 'PAID',
  "frequency" "ExpenseFrequency",
  "receipt_url" TEXT,
  "reservation_id" TEXT,
  "recurring_expense_id" TEXT,
  "created_by_id" TEXT,
  "created_by_name" TEXT NOT NULL DEFAULT '',
  "paid_by" TEXT,
  "reimbursed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ledger_entry_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ledger_entry_property_id_date_idx" ON "ledger_entry"("property_id", "date");
CREATE UNIQUE INDEX "ledger_entry_organization_id_id_key" ON "ledger_entry"("organization_id", "id");

CREATE TABLE "budget" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL DEFAULT nullif(current_setting('app.organization_id', true), ''),
  "property_id" TEXT NOT NULL,
  "category_id" TEXT NOT NULL,
  "month" DATE NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "budget_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "budget_property_id_category_id_month_key" ON "budget"("property_id", "category_id", "month");
CREATE UNIQUE INDEX "budget_organization_id_id_key" ON "budget"("organization_id", "id");

CREATE TABLE "review" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL DEFAULT nullif(current_setting('app.organization_id', true), ''),
  "property_id" TEXT NOT NULL,
  "guest_id" TEXT,
  "reservation_id" TEXT,
  "rating" INTEGER NOT NULL,
  "cleanliness" INTEGER,
  "accuracy" INTEGER,
  "check_in" INTEGER,
  "communication" INTEGER,
  "location" INTEGER,
  "value" INTEGER,
  "title" TEXT,
  "body" TEXT NOT NULL,
  "topics" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "nights_stayed" INTEGER,
  "stayed_on" DATE,
  "trip_type" "TripType",
  "response" TEXT,
  "responded_at" TIMESTAMP(3),
  "status" "ReviewStatus" NOT NULL DEFAULT 'PUBLISHED',
  "source" "ReviewSource" NOT NULL DEFAULT 'DIRECT',
  "is_featured" BOOLEAN NOT NULL DEFAULT false,
  "featured_on_home" BOOLEAN NOT NULL DEFAULT false,
  "author_name" TEXT,
  "author_location" TEXT,
  "author_avatar_url" TEXT,
  "author_since" INTEGER,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "review_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "review_organization_id_reservation_id_key" ON "review"("organization_id", "reservation_id");
CREATE INDEX "review_property_id_status_idx" ON "review"("property_id", "status");
CREATE UNIQUE INDEX "review_organization_id_id_key" ON "review"("organization_id", "id");

CREATE TABLE "message" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL DEFAULT nullif(current_setting('app.organization_id', true), ''),
  "reservation_id" TEXT,
  "guest_id" TEXT,
  "channel" "MessageChannel" NOT NULL,
  "direction" "MessageDirection" NOT NULL DEFAULT 'OUTBOUND',
  "source" "BookingSource",
  "template_key" TEXT,
  "subject" TEXT,
  "body" TEXT NOT NULL,
  "status" "MessageStatus" NOT NULL DEFAULT 'QUEUED',
  "sent_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "message_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "message_reservation_id_idx" ON "message"("reservation_id");
CREATE UNIQUE INDEX "message_organization_id_id_key" ON "message"("organization_id", "id");

CREATE TABLE "cleaning_task" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL DEFAULT nullif(current_setting('app.organization_id', true), ''),
  "property_id" TEXT NOT NULL,
  "reservation_id" TEXT,
  "status" "CleaningStatus" NOT NULL DEFAULT 'CLEANING_REQUIRED',
  "assigned_to_id" TEXT,
  "scheduled_date" DATE NOT NULL,
  "completed_at" TIMESTAMP(3),
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cleaning_task_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "cleaning_task_property_id_status_idx" ON "cleaning_task"("property_id", "status");
CREATE UNIQUE INDEX "cleaning_task_organization_id_id_key" ON "cleaning_task"("organization_id", "id");

CREATE TABLE "maintenance_task" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL DEFAULT nullif(current_setting('app.organization_id', true), ''),
  "property_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "priority" "MaintenancePriority" NOT NULL DEFAULT 'MEDIUM',
  "status" "MaintenanceStatus" NOT NULL DEFAULT 'OPEN',
  "assigned_to_id" TEXT,
  "photos" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolved_at" TIMESTAMP(3),
  CONSTRAINT "maintenance_task_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "maintenance_task_property_id_status_idx" ON "maintenance_task"("property_id", "status");
CREATE UNIQUE INDEX "maintenance_task_organization_id_id_key" ON "maintenance_task"("organization_id", "id");

CREATE TABLE "stakeholder" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL DEFAULT nullif(current_setting('app.organization_id', true), ''),
  "type" "StakeholderType" NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT,
  "phone" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "stakeholder_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "stakeholder_organization_id_id_key" ON "stakeholder"("organization_id", "id");

CREATE TABLE "stakeholder_property" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL DEFAULT nullif(current_setting('app.organization_id', true), ''),
  "stakeholder_id" TEXT NOT NULL,
  "property_id" TEXT NOT NULL,
  "investment_amount" DECIMAL(12,2) NOT NULL,
  "ownership_percent" DECIMAL(5,2),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "stakeholder_property_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "stakeholder_property_stakeholder_id_property_id_key" ON "stakeholder_property"("stakeholder_id", "property_id");
CREATE UNIQUE INDEX "stakeholder_property_organization_id_id_key" ON "stakeholder_property"("organization_id", "id");

ALTER TABLE "transaction_category" ADD CONSTRAINT "transaction_category_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "recurring_expense" ADD CONSTRAINT "recurring_expense_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "recurring_expense" ADD CONSTRAINT "recurring_expense_organization_id_property_id_fkey" FOREIGN KEY ("organization_id", "property_id") REFERENCES "property"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "recurring_expense" ADD CONSTRAINT "recurring_expense_organization_id_category_id_fkey" FOREIGN KEY ("organization_id", "category_id") REFERENCES "transaction_category"("organization_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_organization_id_property_id_fkey" FOREIGN KEY ("organization_id", "property_id") REFERENCES "property"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_organization_id_category_id_fkey" FOREIGN KEY ("organization_id", "category_id") REFERENCES "transaction_category"("organization_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_organization_id_reservation_id_fkey" FOREIGN KEY ("organization_id", "reservation_id") REFERENCES "reservation"("organization_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_organization_id_recurring_expense_id_fkey" FOREIGN KEY ("organization_id", "recurring_expense_id") REFERENCES "recurring_expense"("organization_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "budget" ADD CONSTRAINT "budget_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "budget" ADD CONSTRAINT "budget_organization_id_property_id_fkey" FOREIGN KEY ("organization_id", "property_id") REFERENCES "property"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "budget" ADD CONSTRAINT "budget_organization_id_category_id_fkey" FOREIGN KEY ("organization_id", "category_id") REFERENCES "transaction_category"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "review" ADD CONSTRAINT "review_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "review" ADD CONSTRAINT "review_organization_id_property_id_fkey" FOREIGN KEY ("organization_id", "property_id") REFERENCES "property"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "review" ADD CONSTRAINT "review_organization_id_guest_id_fkey" FOREIGN KEY ("organization_id", "guest_id") REFERENCES "guest"("organization_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "review" ADD CONSTRAINT "review_organization_id_reservation_id_fkey" FOREIGN KEY ("organization_id", "reservation_id") REFERENCES "reservation"("organization_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "message" ADD CONSTRAINT "message_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "message" ADD CONSTRAINT "message_organization_id_reservation_id_fkey" FOREIGN KEY ("organization_id", "reservation_id") REFERENCES "reservation"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "message" ADD CONSTRAINT "message_organization_id_guest_id_fkey" FOREIGN KEY ("organization_id", "guest_id") REFERENCES "guest"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cleaning_task" ADD CONSTRAINT "cleaning_task_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cleaning_task" ADD CONSTRAINT "cleaning_task_organization_id_property_id_fkey" FOREIGN KEY ("organization_id", "property_id") REFERENCES "property"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cleaning_task" ADD CONSTRAINT "cleaning_task_organization_id_reservation_id_fkey" FOREIGN KEY ("organization_id", "reservation_id") REFERENCES "reservation"("organization_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "cleaning_task" ADD CONSTRAINT "cleaning_task_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "maintenance_task" ADD CONSTRAINT "maintenance_task_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "maintenance_task" ADD CONSTRAINT "maintenance_task_organization_id_property_id_fkey" FOREIGN KEY ("organization_id", "property_id") REFERENCES "property"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "maintenance_task" ADD CONSTRAINT "maintenance_task_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "app_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "stakeholder" ADD CONSTRAINT "stakeholder_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "stakeholder_property" ADD CONSTRAINT "stakeholder_property_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "stakeholder_property" ADD CONSTRAINT "stakeholder_property_organization_id_property_id_fkey" FOREIGN KEY ("organization_id", "property_id") REFERENCES "property"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "stakeholder_property" ADD CONSTRAINT "stakeholder_property_organization_id_stakeholder_id_fkey" FOREIGN KEY ("organization_id", "stakeholder_id") REFERENCES "stakeholder"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

alter table transaction_category enable row level security;
alter table transaction_category force row level security;
create policy tenant_isolation on transaction_category
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on transaction_category to occupi_app;

alter table recurring_expense enable row level security;
alter table recurring_expense force row level security;
create policy tenant_isolation on recurring_expense
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on recurring_expense to occupi_app;

alter table ledger_entry enable row level security;
alter table ledger_entry force row level security;
create policy tenant_isolation on ledger_entry
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on ledger_entry to occupi_app;

alter table budget enable row level security;
alter table budget force row level security;
create policy tenant_isolation on budget
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on budget to occupi_app;

alter table review enable row level security;
alter table review force row level security;
create policy tenant_isolation on review
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on review to occupi_app;

alter table message enable row level security;
alter table message force row level security;
create policy tenant_isolation on message
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on message to occupi_app;

alter table cleaning_task enable row level security;
alter table cleaning_task force row level security;
create policy tenant_isolation on cleaning_task
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on cleaning_task to occupi_app;

alter table maintenance_task enable row level security;
alter table maintenance_task force row level security;
create policy tenant_isolation on maintenance_task
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on maintenance_task to occupi_app;

alter table stakeholder enable row level security;
alter table stakeholder force row level security;
create policy tenant_isolation on stakeholder
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on stakeholder to occupi_app;

alter table stakeholder_property enable row level security;
alter table stakeholder_property force row level security;
create policy tenant_isolation on stakeholder_property
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on stakeholder_property to occupi_app;
