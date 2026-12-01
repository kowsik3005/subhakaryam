import pg from "pg";

let pool: pg.Pool | null | undefined;

/**
 * Postgres pool for serverless functions. DATABASE_URL should be Supabase's transaction pooler
 * (port 6543), which is built for many short-lived connections. Null when not configured (demo mode).
 */
export function db(): pg.Pool | null {
  if (pool !== undefined) return pool;
  const url = process.env.DATABASE_URL;
  const local = !!url && /sslmode=disable|@localhost[:/]|@127\.0\.0\.1[:/]|host=\//.test(url);
  pool = url
    ? new pg.Pool({
        connectionString: url,
        max: 1,
        idleTimeoutMillis: 10_000,
        connectionTimeoutMillis: 8_000,
        // Supabase serves its own certificate chain; traffic is still encrypted.
        ssl: local ? false : { rejectUnauthorized: false },
      })
    : null;
  return pool;
}
