-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "referral_code" TEXT NOT NULL DEFAULT upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
ADD COLUMN     "referred_by_id" TEXT;

-- CreateTable
CREATE TABLE "referral_credit" (
    "id" TEXT NOT NULL,
    "referrer_id" TEXT NOT NULL,
    "referred_id" TEXT NOT NULL,
    "months" INTEGER NOT NULL DEFAULT 1,
    "granted_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "referral_credit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "referral_credit_referred_id_key" ON "referral_credit"("referred_id");

-- CreateIndex
CREATE UNIQUE INDEX "organization_referral_code_key" ON "organization"("referral_code");


-- Written only through the owner role (platform admins); the app role has no access.
revoke all on referral_credit from public;
revoke all on referral_credit from occupi_app;

-- Lets sign-up find the referring business by code without reading other organizations (row-level security hides them).
-- A person cannot refer themselves: a code belonging to a business they already belong to returns nothing.
create function referrer_for(p_code text, p_user text) returns text
  language sql stable security definer set search_path = public as $$
  select o.id from organization o
  where o.referral_code = upper(p_code) and o.status = 'ACTIVE'
    and not exists (select 1 from membership m where m.organization_id = o.id and m.user_id = p_user)
$$;
revoke all on function referrer_for(text, text) from public;
grant execute on function referrer_for(text, text) to occupi_app;
