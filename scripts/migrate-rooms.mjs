// Adds rooms (spaces, beds, tagged photos) to listings saved before rooms existed.
//
//   npm run db:migrate-rooms            dry run: shows what would change, writes nothing
//   npm run db:migrate-rooms -- --apply backs up the listings table, then writes
//
// - Sample homes that still have their original photos get the sample rooms and the sample
//   bedroom photo (lib/sample-rooms.json, the same data the site uses without a database).
// - Every other listing gets one bedroom per bedroom (a "Studio" space for studios) with the
//   bed type left empty and no photos guessed: the admin fills them in, and publishing a change
//   requires it. Nothing is invented about the real apartment.
// Only rows without rooms are touched, so it is safe to run again.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const apply = process.argv.includes("--apply");
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Run `npx neon env pull` first.");
  process.exit(1);
}
const sql = neon(url);
const samples = JSON.parse(readFileSync(new URL("../lib/sample-rooms.json", import.meta.url), "utf8"));

const S = "/images/stock";
const SAMPLE_BED_PHOTO = `${S}/story3.jpg`;
const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
let n = 0;
const id = () => `rm_${Date.now().toString(36)}${(n++).toString(36)}`;

/** Mirrors syncBedrooms([], beds) in lib/rooms.ts. */
function legacyRooms(beds) {
  const count = Math.max(0, Math.min(20, Math.floor(Number(beds)) || 0));
  if (count === 0) return [{ id: id(), type: "living", name: "Studio", beds: [], photos: [] }];
  return Array.from({ length: count }, (_, i) => ({ id: id(), type: "bedroom", name: i === 0 ? "Primary bedroom" : `Bedroom ${i + 1}`, beds: [], photos: [] }));
}

function plan(data) {
  const sample = samples[data.slug];
  const images = Array.isArray(data.images) ? data.images : [];
  if (sample && sample.rooms.filter((r) => r.type === "bedroom").length === Number(data.beds)) {
    // Untouched sample photos: adopt the sample set (adds the bedroom photo). Otherwise keep the
    // admin's photos and only keep tags that point at them.
    const original = sample.images.filter((p) => p !== SAMPLE_BED_PHOTO);
    if (sameList(images, original)) return { kind: "sample", images: sample.images, rooms: sample.rooms };
    const own = new Set(images);
    return { kind: "sample (custom photos)", images, rooms: sample.rooms.map((r) => ({ ...r, photos: r.photos.filter((p) => own.has(p)) })) };
  }
  return { kind: "bedrooms to complete", images, rooms: legacyRooms(data.beds) };
}

const rows = await sql`select id, data from listings order by created_at`;
const todo = rows.filter((r) => !Array.isArray(r.data.rooms));
console.log(`${rows.length} listings, ${todo.length} without rooms${apply ? "" : " (dry run: nothing is written)"}`);
for (const r of todo) {
  const p = plan(r.data);
  const status = r.data.status ?? "?";
  console.log(`  ${r.id.padEnd(58)} ${String(r.data.beds).padStart(2)} bd  ${status.padEnd(9)} → ${p.kind}: ${p.rooms.map((x) => x.name).join(", ")}`);
}

if (apply && todo.length) {
  mkdirSync(new URL("../db/backups/", import.meta.url), { recursive: true });
  const file = new URL(`../db/backups/listings-${new Date().toISOString().replace(/[:.]/g, "-")}.json`, import.meta.url);
  writeFileSync(file, JSON.stringify(rows, null, 2));
  console.log(`Backup of all ${rows.length} listings: ${file.pathname}`);

  for (const r of todo) {
    const p = plan(r.data);
    const data = { ...r.data, images: p.images, rooms: p.rooms };
    // `not (data ? 'rooms')` keeps an edit the admin saved meanwhile.
    await sql.query(`update listings set data = $2::jsonb where id = $1 and not (data ? 'rooms')`, [r.id, JSON.stringify(data)]);
  }
  const after = await sql`select count(*)::int as missing from listings where not (data ? 'rooms')`;
  console.log(`Done. Listings still without rooms: ${after[0].missing}`);
} else if (!apply && todo.length) {
  console.log("Run with --apply to write these changes (a backup is saved to db/backups/ first).");
}
