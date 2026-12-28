import { existsSync } from "node:fs";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";

/**
 * Local Postgres for machines where Docker is unavailable. Same port and
 * credentials as docker-compose.yml. Keep this process running while testing.
 */
const databaseDir = path.resolve(".data/pg");
const pg = new EmbeddedPostgres({
  databaseDir,
  user: "occupi_owner",
  password: "occupi_owner_pw",
  port: 5433,
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
});

async function main(): Promise<void> {
  if (!existsSync(path.join(databaseDir, "PG_VERSION"))) await pg.initialise();
  await pg.start();
  try {
    await pg.createDatabase("occupi_test");
  } catch {
    // already exists
  }
  console.log("postgres ready on 5433");
  const stop = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  setInterval(() => {}, 1 << 30);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
