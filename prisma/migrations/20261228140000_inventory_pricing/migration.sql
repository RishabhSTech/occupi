-- CreateEnum
CREATE TYPE "PropertyStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PricingRuleType" AS ENUM ('WEEKEND', 'FRIDAY', 'SATURDAY', 'HOLIDAY', 'HIGH_DEMAND', 'LONG_STAY', 'LAST_MINUTE', 'CUSTOM_RANGE');

-- CreateEnum
CREATE TYPE "AdjustmentType" AS ENUM ('PERCENT', 'FIXED');

-- AlterTable
ALTER TABLE "property" ADD COLUMN     "address_line" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "base_price" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "bathrooms" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "bedrooms" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "beds" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "city" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "cleaning_fee" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "description" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "max_guests" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "state" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "status" "PropertyStatus" NOT NULL DEFAULT 'DRAFT',
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "unit" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "max_guests" INTEGER NOT NULL,
    "bedrooms" INTEGER NOT NULL,
    "bathrooms" INTEGER NOT NULL,
    "beds" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "unit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_night" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "reservation_id" TEXT,
    "block_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_night_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pricing_rule" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "PricingRuleType" NOT NULL,
    "adjustment_type" "AdjustmentType" NOT NULL DEFAULT 'PERCENT',
    "adjustment_value" DECIMAL(6,2) NOT NULL,
    "start_date" DATE,
    "end_date" DATE,
    "min_nights" INTEGER,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pricing_rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_rate" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "daily_rate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dynamic_pricing" (
    "property_id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "min_price" DECIMAL(12,2),
    "max_price" DECIMAL(12,2),
    "demand_enabled" BOOLEAN NOT NULL DEFAULT true,
    "high_demand_threshold" INTEGER NOT NULL DEFAULT 60,
    "high_demand_markup" DECIMAL(6,2) NOT NULL DEFAULT 15,
    "low_demand_threshold" INTEGER NOT NULL DEFAULT 20,
    "low_demand_discount" DECIMAL(6,2) NOT NULL DEFAULT 10,
    "low_demand_within_days" INTEGER NOT NULL DEFAULT 14,
    "gap_enabled" BOOLEAN NOT NULL DEFAULT true,
    "gap_max_nights" INTEGER NOT NULL DEFAULT 2,
    "gap_discount" DECIMAL(6,2) NOT NULL DEFAULT 15,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dynamic_pricing_pkey" PRIMARY KEY ("property_id")
);

-- CreateIndex
CREATE INDEX "unit_property_id_idx" ON "unit"("property_id");

-- CreateIndex
CREATE UNIQUE INDEX "unit_organization_id_id_key" ON "unit"("organization_id", "id");

-- CreateIndex
CREATE INDEX "inventory_night_reservation_id_idx" ON "inventory_night"("reservation_id");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_night_unit_id_date_key" ON "inventory_night"("unit_id", "date");

-- CreateIndex
CREATE INDEX "pricing_rule_property_id_idx" ON "pricing_rule"("property_id");

-- CreateIndex
CREATE UNIQUE INDEX "daily_rate_property_id_date_key" ON "daily_rate"("property_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "dynamic_pricing_organization_id_property_id_key" ON "dynamic_pricing"("organization_id", "property_id");

-- CreateIndex
CREATE UNIQUE INDEX "property_organization_id_id_key" ON "property"("organization_id", "id");

-- AddForeignKey
ALTER TABLE "unit" ADD CONSTRAINT "unit_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit" ADD CONSTRAINT "unit_organization_id_property_id_fkey" FOREIGN KEY ("organization_id", "property_id") REFERENCES "property"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_night" ADD CONSTRAINT "inventory_night_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_night" ADD CONSTRAINT "inventory_night_organization_id_unit_id_fkey" FOREIGN KEY ("organization_id", "unit_id") REFERENCES "unit"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_rule" ADD CONSTRAINT "pricing_rule_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_rule" ADD CONSTRAINT "pricing_rule_organization_id_property_id_fkey" FOREIGN KEY ("organization_id", "property_id") REFERENCES "property"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_rate" ADD CONSTRAINT "daily_rate_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_rate" ADD CONSTRAINT "daily_rate_organization_id_property_id_fkey" FOREIGN KEY ("organization_id", "property_id") REFERENCES "property"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dynamic_pricing" ADD CONSTRAINT "dynamic_pricing_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dynamic_pricing" ADD CONSTRAINT "dynamic_pricing_organization_id_property_id_fkey" FOREIGN KEY ("organization_id", "property_id") REFERENCES "property"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Row-level security: same isolation policy as property (ASCII only).
alter table unit enable row level security;
alter table unit force row level security;
create policy tenant_isolation on unit
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
alter table inventory_night enable row level security;
alter table inventory_night force row level security;
create policy tenant_isolation on inventory_night
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
alter table pricing_rule enable row level security;
alter table pricing_rule force row level security;
create policy tenant_isolation on pricing_rule
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
alter table daily_rate enable row level security;
alter table daily_rate force row level security;
create policy tenant_isolation on daily_rate
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
alter table dynamic_pricing enable row level security;
alter table dynamic_pricing force row level security;
create policy tenant_isolation on dynamic_pricing
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on unit, inventory_night, pricing_rule, daily_rate, dynamic_pricing to occupi_app;
