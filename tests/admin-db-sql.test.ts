import { readFileSync } from "node:fs";
import mysql from "mysql2/promise";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Runs the admin save endpoint against a real MariaDB with the project's schema, to prove
// a stored booking quote can't be changed, added or removed by the client.
// Needs TEST_DATABASE_URL (a throwaway database: its bookings are deleted). CI provides one.
const url = process.env.TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

const { POST } = await import("@/app/api/admin/db/route");
const { createSessionToken, ADMIN_COOKIE } = await import("@/lib/adminAuth");

const save = (items: unknown[]) =>
  POST(
    new Request("http://localhost/api/admin/db", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: `${ADMIN_COOKIE}=${createSessionToken()}` },
      body: JSON.stringify({ op: "save", table: "bookings", items }),
    }),
  );

let db: mysql.Connection;
const insert = (id: string, data: object) => db.query("insert into bookings (id, data) values (?, ?)", [id, JSON.stringify(data)]);
const read = async (id: string) => {
  const [rows] = await db.query<mysql.RowDataPacket[]>("select data from bookings where id = ?", [id]);
  // mysql2 returns JSON columns either parsed or as text, depending on the server.
  const data = rows[0]?.data;
  return typeof data === "string" ? JSON.parse(data) : data;
};

const serverQuote = { currency: "USD", nights: 30, rentCents: 122_581, cleaningFeeCents: 20_000, totalCents: 142_581, segments: [] };
const serverPolicy = { id: "strict", name: "Strict", summary: "Strict terms.", standard: true };

beforeAll(async () => {
  if (!url) return;
  db = await mysql.createConnection({ uri: url, multipleStatements: true });
  await db.query(readFileSync("db/schema.sql", "utf8"));
});
afterAll(async () => {
  await db?.end();
});
beforeEach(async () => {
  if (!url) return;
  await db.query("delete from bookings");
  // A booking created by the booking API, with its server-computed quote.
  await insert("bk_server", { id: "bk_server", status: "new", notes: "", quote: serverQuote, cancellationPolicy: serverPolicy });
});

describe.skipIf(!url)("admin booking saves vs. stored quotes (real MariaDB)", () => {
  it("status/notes updates keep the stored quote even if the client sends a different one", async () => {
    const res = await save([{ id: "bk_server", status: "confirmed", notes: "ok", quote: { ...serverQuote, totalCents: 1 } }]);
    expect(res.status).toBe(200);
    const row = await read("bk_server");
    expect(row.status).toBe("confirmed");
    expect(row.notes).toBe("ok");
    expect(row.quote).toEqual(serverQuote);
  });

  it("a client can't remove the stored quote by omitting it", async () => {
    await save([{ id: "bk_server", status: "contacted" }]);
    expect((await read("bk_server")).quote).toEqual(serverQuote);
  });

  it("a client can't attach a quote to a new or legacy booking", async () => {
    await insert("bk_legacy", { id: "bk_legacy", status: "new" });
    await save([
      { id: "bk_legacy", status: "confirmed", quote: { totalCents: 1 } },
      { id: "bk_new", status: "new", quote: { totalCents: 1 } },
    ]);
    const legacy = await read("bk_legacy");
    expect(legacy.status).toBe("confirmed");
    expect(legacy.quote).toBeUndefined();
    expect((await read("bk_new")).quote).toBeUndefined();
  });
});

describe.skipIf(!url)("admin booking saves vs. stored cancellation policy (real MariaDB)", () => {
  it("keeps the stored policy when the client sends a different one or none", async () => {
    await save([{ id: "bk_server", status: "confirmed", cancellationPolicy: { id: "flexible", name: "Free", summary: "x", standard: true } }]);
    let row = await read("bk_server");
    expect(row.status).toBe("confirmed");
    expect(row.cancellationPolicy).toEqual(serverPolicy);
    expect(row.quote).toEqual(serverQuote);

    await save([{ id: "bk_server", status: "cancelled" }]);
    row = await read("bk_server");
    expect(row.cancellationPolicy).toEqual(serverPolicy);
    expect(row.quote).toEqual(serverQuote);
  });

  it("a client can't attach a policy to a booking that has none", async () => {
    await save([{ id: "bk_new2", status: "new", cancellationPolicy: { id: "flexible" } }]);
    expect((await read("bk_new2")).cancellationPolicy).toBeUndefined();
  });

  it("keeps a stored policy on a legacy booking that has no quote", async () => {
    await insert("bk_pol", { id: "bk_pol", status: "new", cancellationPolicy: serverPolicy });
    await save([{ id: "bk_pol", status: "confirmed" }]);
    const row = await read("bk_pol");
    expect(row.cancellationPolicy).toEqual(serverPolicy);
    expect(row.quote).toBeUndefined();
  });
});
