-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "brand_color" TEXT NOT NULL DEFAULT '#1f6f5c',
ADD COLUMN     "contact_email" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "contact_phone" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tagline" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "whatsapp" TEXT NOT NULL DEFAULT '';

