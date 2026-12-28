import "dotenv/config";
import path from "node:path";
import { defineConfig } from "prisma/config";

// Migrations run as the owner role; the app itself connects as occupi_app
// (see src/lib/db/client.ts). `datasource.url` is read directly so
// `prisma generate` works without a database.
export default defineConfig({
  schema: path.join("prisma", "schema.prisma"),
  datasource: {
    url: process.env.MIGRATE_DATABASE_URL,
  },
});
