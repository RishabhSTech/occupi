import "dotenv/config";
import { Client } from "pg";

/** Drops and recreates the public schema in the TEST database. Refuses any database not named *_test. */
async function main(): Promise<void> {
  const url = process.env.MIGRATE_DATABASE_URL;
  if (!url) throw new Error("MIGRATE_DATABASE_URL is not set");
  if (!/_test$/.test(new URL(url).pathname.slice(1))) throw new Error("refusing to reset a database not named *_test");
  const client = new Client({ connectionString: url, ssl: false });
  await client.connect();
  try {
    await client.query("drop schema public cascade; create schema public;");
  } finally {
    await client.end();
  }
}

main().then(
  () => console.log("test database reset"),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
