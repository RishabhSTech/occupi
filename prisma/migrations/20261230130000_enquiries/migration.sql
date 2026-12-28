-- CreateEnum
CREATE TYPE "EnquiryStatus" AS ENUM ('NEW', 'HANDLED');

-- CreateTable
CREATE TABLE "enquiry" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "guest_name" TEXT NOT NULL,
    "guest_phone" TEXT NOT NULL,
    "guest_email" TEXT NOT NULL DEFAULT '',
    "check_in" DATE NOT NULL,
    "check_out" DATE NOT NULL,
    "guests" INTEGER NOT NULL,
    "message" TEXT NOT NULL DEFAULT '',
    "status" "EnquiryStatus" NOT NULL DEFAULT 'NEW',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "enquiry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "enquiry_organization_id_status_created_at_idx" ON "enquiry"("organization_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "enquiry_organization_id_guest_phone_created_at_idx" ON "enquiry"("organization_id", "guest_phone", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "enquiry_organization_id_id_key" ON "enquiry"("organization_id", "id");

-- AddForeignKey
ALTER TABLE "enquiry" ADD CONSTRAINT "enquiry_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiry" ADD CONSTRAINT "enquiry_organization_id_property_id_fkey" FOREIGN KEY ("organization_id", "property_id") REFERENCES "property"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;


alter table enquiry enable row level security;
alter table enquiry force row level security;
create policy tenant_isolation on enquiry
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on enquiry to occupi_app;
