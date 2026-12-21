// Creates the tables in db/schema.sql. Run with: npm run db:setup (reads .env.local).
import { readFileSync } from "node:fs";
import mysql from "mysql2/promise";

const url = process.env.DATABASE_URL;
if (!url?.startsWith("mysql")) {
  console.error("Set DATABASE_URL to mysql://user:password@host:3306/database first.");
  process.exit(1);
}

const db = await mysql.createConnection({ uri: url });
const statements = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8")
  .replace(/--.*$/gm, "")
  .split(";")
  .map((s) => s.trim())
  .filter(Boolean);
for (const s of statements) await db.query(s);
const [tables] = await db.query("show tables");
console.log("Tables:", tables.map((t) => Object.values(t)[0]).join(", "));
await db.end();
