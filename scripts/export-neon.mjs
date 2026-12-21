// One-off move from Neon + Vercel Blob. Reads Neon (DATABASE_URL in .env.local), downloads
// the Blob photos, and writes migration/nestly.sql (import in phpMyAdmin) plus
// migration/uploads/ (copy into UPLOAD_DIR on the server). Only reads from Neon.
// Run with: node --env-file=.env.local scripts/export-neon.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import mysql from "mysql2";

const sql = neon(process.env.DATABASE_URL);
const out = new URL("../migration/", import.meta.url);
mkdirSync(new URL("uploads/", out), { recursive: true });

const BLOB = /https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/[^"\\\s)]+/g;
const moved = new Map();
async function localCopy(url) {
  if (moved.has(url)) return moved.get(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not download ${url}: ${res.status}`);
  const ext = (/\.(jpe?g|png|webp)$/i.exec(new URL(url).pathname)?.[1] ?? "jpg").toLowerCase().replace("jpeg", "jpg");
  const name = `${createHash("sha256").update(url).digest("hex").slice(0, 32)}.${ext}`;
  writeFileSync(new URL(`uploads/${name}`, out), Buffer.from(await res.arrayBuffer()));
  moved.set(url, `/uploads/${name}`);
  return moved.get(url);
}

let dump = "set names utf8mb4;\n" + readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
for (const table of ["listings", "bookings", "inquiries", "hosts", "reviews", "posts", "settings"]) {
  const rows = await sql.query(`select id, data, created_at from ${table} order by created_at`);
  for (const r of rows) {
    let json = JSON.stringify(r.data);
    for (const url of new Set(json.match(BLOB) ?? [])) json = json.split(url).join(await localCopy(url));
    const at = new Date(r.created_at).toISOString().replace("T", " ").replace("Z", "");
    dump += `replace into ${table} (id, data, created_at) values (${mysql.escape(r.id)}, ${mysql.escape(json)}, '${at}');\n`;
  }
  console.log(table, rows.length);
}
writeFileSync(new URL("nestly.sql", out), dump);
console.log("photos", moved.size);
