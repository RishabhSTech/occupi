-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "MembershipRole" AS ENUM ('OWNER', 'MANAGER', 'STAFF', 'OWNER_PORTAL');

-- CreateTable
CREATE TABLE "organization" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "plan" TEXT NOT NULL DEFAULT 'FREE',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_user" (
    "id" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "name" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "MembershipRole" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_code" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "consumed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_code_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "property" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "property_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organization_slug_key" ON "organization"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "app_user_email_key" ON "app_user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "app_user_phone_key" ON "app_user"("phone");

-- CreateIndex
CREATE INDEX "membership_user_id_idx" ON "membership"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "membership_organization_id_user_id_key" ON "membership"("organization_id", "user_id");

-- CreateIndex
CREATE INDEX "otp_code_identifier_created_at_idx" ON "otp_code"("identifier", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "property_organization_id_slug_key" ON "property"("organization_id", "slug");

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property" ADD CONSTRAINT "property_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ──────────────────────────────────────────────────────────────────────────
-- Row-level security. The app connects as occupi_app (no superuser, no
-- BYPASSRLS) and each request sets app.organization_id / app.user_id for its
-- transaction (src/lib/db/tenant.ts). An unset or empty setting matches nothing.
-- ──────────────────────────────────────────────────────────────────────────

-- True when the organization already has at least one member. SECURITY DEFINER
-- (owned by the migration role) so it can look past RLS; used only to let the
-- creator of a brand-new organization add themselves as its first member.
create function org_has_members(org text) returns boolean
  language sql stable security definer set search_path = public
  as $$ select exists (select 1 from membership where organization_id = org) $$;
revoke all on function org_has_members(text) from public;
grant execute on function org_has_members(text) to occupi_app;

alter table property enable row level security;
alter table property force row level security;
create policy tenant_isolation on property
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));

alter table membership enable row level security;
alter table membership force row level security;
create policy membership_select on membership for select
  using (
    organization_id = nullif(current_setting('app.organization_id', true), '')
    or user_id = nullif(current_setting('app.user_id', true), '')
  );
create policy membership_insert on membership for insert
  with check (
    organization_id = nullif(current_setting('app.organization_id', true), '')
    or (
      user_id = nullif(current_setting('app.user_id', true), '')
      and not org_has_members(organization_id)
    )
  );
create policy membership_update on membership for update
  using (organization_id = nullif(current_setting('app.organization_id', true), ''))
  with check (organization_id = nullif(current_setting('app.organization_id', true), ''));
create policy membership_delete on membership for delete
  using (organization_id = nullif(current_setting('app.organization_id', true), ''));

alter table organization enable row level security;
alter table organization force row level security;
create policy organization_select on organization for select
  using (
    id = nullif(current_setting('app.organization_id', true), '')
    or id in (select organization_id from membership
               where user_id = nullif(current_setting('app.user_id', true), ''))
  );
create policy organization_insert on organization for insert
  with check (nullif(current_setting('app.user_id', true), '') is not null);
create policy organization_update on organization for update
  using (id = nullif(current_setting('app.organization_id', true), ''))
  with check (id = nullif(current_setting('app.organization_id', true), ''));
create policy organization_delete on organization for delete
  using (id = nullif(current_setting('app.organization_id', true), ''));

-- Privileges for the runtime role.
grant usage on schema public to occupi_app;
grant select, insert, update, delete on organization, membership, property to occupi_app;
grant select, insert, update on app_user to occupi_app;
grant select, insert, update, delete on otp_code to occupi_app;
