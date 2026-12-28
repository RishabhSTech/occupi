-- CreateTable
CREATE TABLE "property_photo" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "alt" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "property_photo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "property_photo_organization_id_property_id_position_key" ON "property_photo"("organization_id", "property_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "property_photo_organization_id_id_key" ON "property_photo"("organization_id", "id");

-- AddForeignKey
ALTER TABLE "property_photo" ADD CONSTRAINT "property_photo_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_photo" ADD CONSTRAINT "property_photo_organization_id_property_id_fkey" FOREIGN KEY ("organization_id", "property_id") REFERENCES "property"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;


alter table property_photo enable row level security;
alter table property_photo force row level security;
create policy tenant_isolation on property_photo
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
grant select, insert, update, delete on property_photo to occupi_app;
