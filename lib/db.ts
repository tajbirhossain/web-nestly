import mysql, { type Pool, type PoolConnection } from "mysql2/promise";

// Server-only. MariaDB/MySQL (cPanel "MySQL Databases"), e.g.
// DATABASE_URL=mysql://user:password@localhost:3306/database
// Without DATABASE_URL the app falls back to its built-in sample data.
const url = process.env.DATABASE_URL;

export const dbEnabled = Boolean(url);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
export type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

const cache = globalThis as unknown as { nestlyPool?: Pool };

function pool(): Pool {
  if (!cache.nestlyPool) {
    // Kept small: shared hosting limits how many connections one account may hold.
    cache.nestlyPool = mysql.createPool({ uri: url, connectionLimit: 5, timezone: "Z", charset: "utf8mb4" });
    cache.nestlyPool.on("connection", (c) => c.query("set time_zone = '+00:00'"));
  }
  return cache.nestlyPool;
}

async function run(on: Pool | PoolConnection, text: string, params: unknown[] = []): Promise<Row[]> {
  const [result] = await on.query(text, params);
  if (!Array.isArray(result)) return [];
  // MariaDB stores JSON as text, so the `data` column arrives as a string.
  return (result as Row[]).map((r) => (typeof r.data === "string" ? { ...r, data: JSON.parse(r.data) } : r));
}

/** sql`select … where id = ${id}` — every ${value} is sent as an escaped parameter. */
export const sql = Object.assign((strings: TemplateStringsArray, ...values: unknown[]) => run(pool(), strings.join("?"), values), {
  query: ((text, params) => run(pool(), text, params)) as Query,
  async transaction<T>(work: (query: Query) => Promise<T>): Promise<T> {
    const connection = await pool().getConnection();
    try {
      await connection.beginTransaction();
      const result = await work((text, params) => run(connection, text, params));
      await connection.commit();
      return result;
    } catch (e) {
      await connection.rollback();
      throw e;
    } finally {
      connection.release();
    }
  },
});

/** Every table has the same shape: an id plus the record itself as JSON. */
export const COLLECTIONS = ["listings", "bookings", "inquiries", "hosts", "reviews", "posts"] as const;
export const TABLES = [...COLLECTIONS, "settings"] as const;
export type Table = (typeof TABLES)[number];
export const isTable = (t: unknown): t is Table => (TABLES as readonly unknown[]).includes(t);
