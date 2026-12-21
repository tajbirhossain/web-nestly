import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { TABLES, dbEnabled, isTable, sql } from "@/lib/db";
import { isPolicyId, sanitizePolicies } from "@/lib/cancellation";
import { sanitizeMonthlyPrices } from "@/lib/pricing";
import { sanitizeRooms } from "@/lib/rooms";

// Data endpoint for the admin panel. Every request needs a signed-in admin session
// (see lib/adminAuth.ts). Table names are checked against an allow-list before being
// put into SQL text.

// Public pages cache these tables; drop the cache entry so admin edits show up immediately.
const PUBLIC_TABLES = ["listings", "reviews", "settings", "bookings", "posts"];
const refreshSite = (table: string) => {
  if (PUBLIC_TABLES.includes(table)) revalidateTag(table, { expire: 0 });
};

export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  if (!dbEnabled) return NextResponse.json({ enabled: false });
  try {
    const rows = await Promise.all(TABLES.map((t) => sql.query(`select data from ${t} order by created_at desc`)));
    const data = Object.fromEntries(TABLES.map((t, i) => [t, rows[i].map((r) => r.data)]));
    return NextResponse.json({ enabled: true, data });
  } catch (e) {
    return fail(e);
  }
}

type Body =
  | { op: "save"; table: string; items: { id: string }[]; ordered?: boolean }
  | { op: "delete"; table: string; id: string }
  | { op: "clear" };

const money = (v: unknown, min = 0) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= 1_000_000;

/** Pricing fields on a listing must be sane numbers; custom months must be "YYYY-MM" → positive price. */
const photosOf = (item: { images?: unknown }) => (Array.isArray(item.images) ? item.images.filter((i): i is string => typeof i === "string") : []);

function listingProblem(item: Record<string, unknown>): string | null {
  if (!money(item.price) || (item.price as number) <= 0) return "Listing price must be a positive number";
  if (item.cleaningFee !== undefined && !money(item.cleaningFee)) return "Cleaning fee must be 0 or more";
  if (item.securityDeposit !== undefined && !money(item.securityDeposit)) return "Security deposit must be 0 or more";
  if (sanitizeMonthlyPrices(item.monthlyPrices) === null) return "Custom monthly prices must use YYYY-MM months and positive prices";
  if (item.cancellation !== undefined && !isPolicyId(item.cancellation)) return "Unknown cancellation policy";
  if (sanitizeRooms(item.rooms, photosOf(item)) === null) return "Rooms must list a type, a name, beds and photos from this listing";
  return null;
}

// Fields on a booking that only the booking API may write: the price quote and the
// cancellation policy the guest saw. Admin saves can't add, change or remove them.
const SERVER_OWNED_BOOKING_FIELDS = ["quote", "cancellationPolicy"];

/** What the client sent, with the server-owned fields replaced by whatever is already stored. */
function keepServerFields(item: object, stored: Record<string, unknown> | undefined) {
  const data: Record<string, unknown> = { ...item };
  for (const k of SERVER_OWNED_BOOKING_FIELDS) {
    delete data[k];
    if (stored && k in stored) data[k] = stored[k];
  }
  return data;
}

export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  if (!dbEnabled) return NextResponse.json({ error: "DATABASE_URL is not set" }, { status: 503 });
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  try {
    if (body.op === "save") {
      if (!isTable(body.table) || !Array.isArray(body.items) || !body.items.every((i) => i && typeof i.id === "string" && i.id)) {
        return NextResponse.json({ error: "Bad request" }, { status: 400 });
      }
      if (body.table === "listings") {
        for (const item of body.items) {
          const problem = listingProblem(item as Record<string, unknown>);
          if (problem) return NextResponse.json({ error: problem }, { status: 422 });
          const clean = sanitizeMonthlyPrices((item as { monthlyPrices?: unknown }).monthlyPrices)!;
          if (Object.keys(clean).length) Object.assign(item, { monthlyPrices: clean });
          else delete (item as { monthlyPrices?: unknown }).monthlyPrices;
          // Rooms are stored cleaned: known types, sane bed counts, and only this listing's own photos.
          const l = item as { rooms?: unknown; images?: unknown };
          if (l.rooms !== undefined) l.rooms = sanitizeRooms(l.rooms, photosOf(l));
        }
      }
      if (body.table === "settings") {
        for (const item of body.items) {
          const res = sanitizePolicies((item as { cancellationPolicies?: unknown }).cancellationPolicies);
          if (!res.ok) return NextResponse.json({ error: res.error }, { status: 422 });
          Object.assign(item, { cancellationPolicies: res.policies });
        }
      }
      if (body.items.length) {
        // `ordered` stamps created_at so rows read back in array order (used when seeding).
        const base = Date.now();
        const { table, items, ordered } = body;
        await sql.transaction(async (query) => {
          for (const [i, item] of items.entries()) {
            const data =
              table === "bookings"
                ? keepServerFields(item, (await query(`select data from bookings where id = ? for update`, [item.id]))[0]?.data)
                : item;
            await query(`insert into ${table} (id, data, created_at) values (?, ?, ?) on duplicate key update data = values(data)`, [
              item.id,
              JSON.stringify(data),
              new Date(ordered ? base - i * 1000 : base),
            ]);
          }
        });
      }
      refreshSite(body.table);
    } else if (body.op === "delete") {
      if (!isTable(body.table) || typeof body.id !== "string") return NextResponse.json({ error: "Bad request" }, { status: 400 });
      await sql.query(`delete from ${body.table} where id = ?`, [body.id]);
      refreshSite(body.table);
    } else if (body.op === "clear") {
      await Promise.all(TABLES.map((t) => sql.query(`delete from ${t}`)));
      PUBLIC_TABLES.forEach(refreshSite);
    } else {
      return NextResponse.json({ error: "Unknown operation" }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

function fail(e: unknown) {
  console.error("[admin/db]", e);
  return NextResponse.json({ error: e instanceof Error ? e.message : "Database error" }, { status: 500 });
}
