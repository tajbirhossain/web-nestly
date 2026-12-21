import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Admin endpoints: they can rewrite listing prices and bookings, so they must require
// a valid server session, validate prices, and never let a client set a booking quote.
const db = vi.hoisted(() => ({ queries: [] as { text: string; params?: unknown[] }[] }));

vi.mock("@/lib/db", () => {
  const TABLES = ["listings", "bookings", "inquiries", "hosts", "reviews", "posts", "settings"];
  const query = async (text: string, params?: unknown[]) => {
    db.queries.push({ text, params });
    // The stored row an admin booking save reads before writing.
    return text.startsWith("select data from bookings") ? [{ data: { id: "bk_1", quote: { totalCents: 999 } } }] : [];
  };
  const sql = Object.assign(async () => [], { query, transaction: (work: (q: typeof query) => Promise<unknown>) => work(query) });
  return { dbEnabled: true, sql, TABLES, isTable: (t: unknown) => TABLES.includes(t as string) };
});
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

const dbRoute = await import("@/app/api/admin/db/route");
const sessionRoute = await import("@/app/api/admin/session/route");
const notifyRoute = await import("@/app/api/admin/notify/route");
const uploadRoute = await import("@/app/api/admin/upload/route");
const auth = await import("@/lib/adminAuth");

const json = (url: string, body: unknown, cookie?: string) =>
  new Request(url, { method: "POST", headers: { "Content-Type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });

async function login(email = "admin@nestly.nyc", password = "nestly-admin") {
  const res = await sessionRoute.POST(json("http://localhost/api/admin/session", { email, password }));
  const set = res.headers.get("set-cookie") ?? "";
  return { res, cookie: set.split(";")[0] };
}

const priceAttack = { op: "save", table: "listings", items: [{ id: "home", slug: "home", price: 1, cleaningFee: 0 }] };

beforeEach(() => {
  db.queries = [];
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("unauthenticated access is refused", () => {
  it("cannot change a listing price", async () => {
    const res = await dbRoute.POST(json("http://localhost/api/admin/db", priceAttack));
    expect(res.status).toBe(401);
    expect(db.queries).toHaveLength(0);
  });
  it("cannot read the database (guest PII)", async () => {
    const res = await dbRoute.GET(new Request("http://localhost/api/admin/db"));
    expect(res.status).toBe(401);
  });
  it("cannot wipe the database", async () => {
    const res = await dbRoute.POST(json("http://localhost/api/admin/db", { op: "clear" }));
    expect(res.status).toBe(401);
    expect(db.queries).toHaveLength(0);
  });
  it("cannot trigger guest emails or upload files", async () => {
    expect((await notifyRoute.POST(json("http://localhost/api/admin/notify", { kind: "booking", id: "bk_1", status: "confirmed" }))).status).toBe(401);
    expect((await uploadRoute.POST(new Request("http://localhost/api/admin/upload", { method: "POST" }))).status).toBe(401);
  });
  it("rejects forged, tampered and expired session cookies", async () => {
    const valid = auth.createSessionToken();
    const [exp, mac] = valid.split(".");
    const forged = [
      "1",
      `${Number(exp) + 999999}.${mac}`, // extended expiry, old signature
      `${exp}.${mac.slice(0, -2)}AA`,
      "localStorage-flag",
    ];
    for (const t of forged) {
      const res = await dbRoute.POST(json("http://localhost/api/admin/db", priceAttack, `${auth.ADMIN_COOKIE}=${t}`));
      expect(res.status).toBe(401);
    }
    const expired = auth.createSessionToken(Date.now() - (auth.SESSION_TTL_SECONDS + 60) * 1000);
    expect(auth.verifySessionToken(expired)).toBe(false);
    expect(db.queries).toHaveLength(0);
  });
});

describe("admin login", () => {
  it("rejects a wrong password", async () => {
    const { res, cookie } = await login("admin@nestly.nyc", "guess");
    expect(res.status).toBe(401);
    expect(cookie).toBe("");
  });
  it("issues an HttpOnly, SameSite=Strict cookie scoped to the admin API", async () => {
    const { res } = await login();
    expect(res.status).toBe(200);
    const set = res.headers.get("set-cookie") ?? "";
    expect(set).toMatch(/HttpOnly/i);
    expect(set).toMatch(/SameSite=Strict/i);
    expect(set).toMatch(/Path=\/api\/admin/i);
  });
  it("in production the public demo password does not work without ADMIN_PASSWORD", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_PASSWORD", "");
    const { res } = await login();
    expect(res.status).toBe(503);
  });
  it("in production only ADMIN_PASSWORD works", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_PASSWORD", "s3cret-pass");
    expect((await login()).res.status).toBe(401);
    const ok = await login("admin@nestly.nyc", "s3cret-pass");
    expect(ok.res.status).toBe(200);
    expect((await dbRoute.POST(json("http://localhost/api/admin/db", { op: "delete", table: "posts", id: "x" }, ok.cookie))).status).toBe(200);
  });
});

describe("signed-in admin writes are validated", () => {
  it("allows a valid listing price save including custom months", async () => {
    const { cookie } = await login();
    const res = await dbRoute.POST(
      json("http://localhost/api/admin/db", { op: "save", table: "listings", items: [{ id: "home", price: 1000, cleaningFee: 200, monthlyPrices: { "2026-12": 1500 } }] }, cookie),
    );
    expect(res.status).toBe(200);
    expect(db.queries).toHaveLength(1);
  });

  it.each([
    [{ price: -100 }],
    [{ price: 0 }],
    [{ price: "1000" }],
    [{ price: 1000, cleaningFee: -50 }],
    [{ price: 1000, monthlyPrices: { "2026-12": 0 } }],
    [{ price: 1000, monthlyPrices: { "December": 1500 } }],
  ])("rejects bad listing pricing %j", async (fields) => {
    const { cookie } = await login();
    const res = await dbRoute.POST(json("http://localhost/api/admin/db", { op: "save", table: "listings", items: [{ id: "home", ...fields }] }, cookie));
    expect(res.status).toBe(422);
    expect(db.queries).toHaveLength(0);
  });

  it("stores rooms cleaned: only this listing's photos, one room per photo", async () => {
    const { cookie } = await login();
    const rooms = [
      { id: "br1", type: "bedroom", name: " Primary bedroom ", beds: [{ type: "king", count: 1 }], photos: ["/a.jpg", "https://elsewhere.example/x.jpg"] },
      { id: "lv", type: "living", name: "Living room", beds: [], photos: ["/a.jpg"] },
    ];
    const res = await dbRoute.POST(json("http://localhost/api/admin/db", { op: "save", table: "listings", items: [{ id: "home", price: 1000, images: ["/a.jpg"], rooms }] }, cookie));
    expect(res.status).toBe(200);
    const saved = (JSON.parse(db.queries[0].params![1] as string) as { rooms: unknown }).rooms;
    expect(saved).toEqual([
      { id: "br1", type: "bedroom", name: "Primary bedroom", beds: [{ type: "king", count: 1 }], photos: ["/a.jpg"] },
      { id: "lv", type: "living", name: "Living room", beds: [], photos: [] },
    ]);
  });

  it.each([
    [{ rooms: "two bedrooms" }],
    [{ rooms: [{ id: "x", type: "garage", name: "Garage", beds: [], photos: [] }] }],
    [{ rooms: [{ id: "x", type: "bedroom", name: "Bedroom", beds: [{ type: "waterbed", count: 1 }], photos: [] }] }],
  ])("rejects malformed rooms %j", async (fields) => {
    const { cookie } = await login();
    const res = await dbRoute.POST(json("http://localhost/api/admin/db", { op: "save", table: "listings", items: [{ id: "home", price: 1000, images: [], ...fields }] }, cookie));
    expect(res.status).toBe(422);
    expect(db.queries).toHaveLength(0);
  });

  it("booking saves strip any client quote and preserve the stored one", async () => {
    const { cookie } = await login();
    const res = await dbRoute.POST(
      json("http://localhost/api/admin/db", { op: "save", table: "bookings", items: [{ id: "bk_1", status: "confirmed", quote: { totalCents: 1 } }] }, cookie),
    );
    expect(res.status).toBe(200);
    // The client's quote is replaced by the stored one.
    // (Behavior is checked against a real database in admin-db-sql.test.ts.)
    expect(JSON.parse(db.queries[1].params![1] as string)).toEqual({ id: "bk_1", status: "confirmed", quote: { totalCents: 999 } });
  });

  it.each([
    [{ cancellationPolicies: "nope" }],
    [{ cancellationPolicies: [{ id: "flexible", name: "Mine", summary: "x" }] }], // can't overwrite a standard id
    [{ cancellationPolicies: [{ id: "cp_abcd1", name: "Moderate", summary: "x" }] }], // name clashes with a standard policy
    [{ cancellationPolicies: [{ id: "cp_abcd1", name: "A", summary: "" }] }],
    [{ cancellationPolicies: [{ id: "cp_abcd1", name: "A", summary: "x" }, { id: "cp_abcd1", name: "B", summary: "y" }] }],
    [{ cancellationPolicies: [{ id: "cp_abcd1", name: "A", summary: "x".repeat(301) }] }],
  ])("rejects invalid special policies %j", async (fields) => {
    const { cookie } = await login();
    const res = await dbRoute.POST(json("http://localhost/api/admin/db", { op: "save", table: "settings", items: [{ id: "main", ...fields }] }, cookie));
    expect(res.status).toBe(422);
    expect(db.queries).toHaveLength(0);
  });

  it("saves valid special policies, trimmed", async () => {
    const { cookie } = await login();
    const res = await dbRoute.POST(
      json("http://localhost/api/admin/db", { op: "save", table: "settings", items: [{ id: "main", cancellationPolicies: [{ id: "cp_holiday1", name: "  Holiday  ", summary: " No refunds in December. " }] }] }, cookie),
    );
    expect(res.status).toBe(200);
    const saved = JSON.parse(db.queries[0].params![1] as string);
    expect(saved.cancellationPolicies).toEqual([{ id: "cp_holiday1", name: "Holiday", summary: "No refunds in December." }]);
  });

  it("rejects a listing pointing at a malformed policy id", async () => {
    const { cookie } = await login();
    const res = await dbRoute.POST(json("http://localhost/api/admin/db", { op: "save", table: "listings", items: [{ id: "home", price: 1000, cancellation: "<script>" }] }, cookie));
    expect(res.status).toBe(422);
  });
});
