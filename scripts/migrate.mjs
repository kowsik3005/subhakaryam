// Applies supabase/migrations/*.sql in order, once each, then syncs the team list.
// Runs at the start of every Vercel build. Without DATABASE_URL it does nothing (demo mode).
//
//   MIGRATIONS_DATABASE_URL  Admin connection string (postgres user). Optional: leave it unset and
//                            apply migrations from the Supabase dashboard or CLI instead.
//   TEAM_EMAILS   Comma-separated emails allowed into the desk, e.g. "a@x.com,b@y.com"
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const url = process.env.MIGRATIONS_DATABASE_URL;
if (!url) {
  console.log("[migrate] MIGRATIONS_DATABASE_URL not set; skipping.");
  process.exit(0);
}

const dir = join(process.cwd(), "supabase", "migrations");
// Local databases (development, CI) usually have no TLS; hosted ones always use it.
const local = /sslmode=disable|@localhost[:/]|@127\.0\.0\.1[:/]|host=\//.test(url);
const client = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } });

try {
  await client.connect();
  // Kept outside the public schema so it is never exposed through the Supabase REST API.
  await client.query(`create schema if not exists ops;
    create table if not exists ops.schema_migrations (name text primary key, applied_at timestamptz not null default now());`);
  const done = new Set((await client.query("select name from ops.schema_migrations")).rows.map((r) => r.name));
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(file)) continue;
    console.log(`[migrate] applying ${file}`);
    await client.query("begin");
    try {
      await client.query(readFileSync(join(dir, file), "utf8"));
      await client.query("insert into ops.schema_migrations (name) values ($1)", [file]);
      await client.query("commit");
    } catch (e) {
      await client.query("rollback");
      throw new Error(`${file}: ${e.message}`);
    }
  }
  const emails = (process.env.TEAM_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter((s) => /^\S+@\S+\.\S+$/.test(s));
  if (emails.length) {
    await client.query(
      "insert into public.team_members (email, role) select unnest($1::text[]), 'owner' on conflict (email) do nothing",
      [emails],
    );
    console.log(`[migrate] team list has ${emails.length} configured email(s).`);
  }
  console.log("[migrate] database is up to date.");
} catch (e) {
  console.error("[migrate] failed:", e.message);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
