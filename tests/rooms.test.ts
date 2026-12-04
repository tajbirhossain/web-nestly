import { describe, expect, it } from "vitest";
import { apartments } from "@/lib/data";
import { bedSummary, legacyRooms, photoTour, roomProblems, sanitizeRooms, sleepingRooms, syncBedrooms, type Room } from "@/lib/rooms";

const room = (over: Partial<Room>): Room => ({ id: Math.random().toString(36).slice(2), type: "bedroom", name: "Bedroom", beds: [], photos: [], ...over });

describe("bed summary", () => {
  it("pluralises and joins bed types", () => {
    expect(bedSummary([{ type: "king", count: 1 }, { type: "twin", count: 2 }, { type: "sofa", count: 1 }])).toBe("1 king bed · 2 twin beds · 1 sofa bed");
    expect(bedSummary([])).toBe("");
  });
});

describe("syncBedrooms", () => {
  it("adds named bedrooms with no beds (the admin must say what's there)", () => {
    const rooms = syncBedrooms([], 2);
    expect(rooms.map((r) => [r.type, r.name, r.beds.length])).toEqual([["bedroom", "Primary bedroom", 0], ["bedroom", "Bedroom 2", 0]]);
  });

  it("keeps existing rooms, inserts new bedrooms after the last bedroom, removes extras from the end", () => {
    const start = [room({ id: "a", name: "Primary bedroom" }), room({ id: "k", type: "kitchen", name: "Kitchen" })];
    const grown = syncBedrooms(start, 3);
    expect(grown.map((r) => r.name)).toEqual(["Primary bedroom", "Bedroom 2", "Bedroom 3", "Kitchen"]);
    expect(syncBedrooms(grown, 1).map((r) => r.id)).toEqual(["a", "k"]);
  });

  it("gives a studio a sleeping space instead of a bedroom", () => {
    const rooms = syncBedrooms([room({})], 0);
    expect(rooms.map((r) => [r.type, r.name])).toEqual([["living", "Studio"]]);
    expect(legacyRooms(0)).toHaveLength(1);
  });
});

describe("roomProblems (publish rules)", () => {
  it("requires one bedroom room per bedroom, each with a bed", () => {
    expect(roomProblems([room({ beds: [{ type: "queen", count: 1 }] })], 2)).toMatch(/2 bedrooms but 1/);
    expect(roomProblems([room({ name: "Bedroom 2" })], 1)).toMatch(/bed type for “Bedroom 2”/);
    expect(roomProblems([room({ beds: [{ type: "queen", count: 1 }] })], 1)).toBeNull();
  });

  it("requires a studio to say where guests sleep", () => {
    expect(roomProblems(legacyRooms(0), 0)).toMatch(/at least one bed/);
    expect(roomProblems([room({ type: "living", name: "Studio", beds: [{ type: "queen", count: 1 }] })], 0)).toBeNull();
  });
});

describe("sanitizeRooms (server)", () => {
  const images = ["/a.jpg", "/b.jpg"];

  it("keeps only this listing's photos, each in one room, and merges duplicate bed types", () => {
    const out = sanitizeRooms(
      [
        { id: "1", type: "bedroom", name: "  Primary bedroom ", beds: [{ type: "king", count: 1 }, { type: "king", count: 1 }], photos: ["/a.jpg", "https://evil.example/x.jpg"] },
        { id: "2", type: "living", name: "Living room", beds: [], photos: ["/a.jpg", "/b.jpg"] },
      ],
      images,
    );
    expect(out).toEqual([
      { id: "1", type: "bedroom", name: "Primary bedroom", beds: [{ type: "king", count: 2 }], photos: ["/a.jpg"] },
      { id: "2", type: "living", name: "Living room", beds: [], photos: ["/b.jpg"] },
    ]);
  });

  it("treats a missing field as no rooms and rejects bad shapes", () => {
    expect(sanitizeRooms(undefined, images)).toEqual([]);
    expect(sanitizeRooms("x", images)).toBeNull();
    expect(sanitizeRooms([{ id: "1", type: "garage", name: "x", beds: [], photos: [] }], images)).toBeNull();
    expect(sanitizeRooms([{ id: "1", type: "bedroom", name: "x", beds: [{ type: "king", count: 0 }], photos: [] }], images)).toBeNull();
    expect(sanitizeRooms([{ id: "1", type: "bedroom", name: "x", beds: [], photos: [] }, { id: "1", type: "bedroom", name: "y", beds: [], photos: [] }], images)).toBeNull();
  });
});

describe("photoTour", () => {
  it("groups tagged photos by room in room order, then untagged ones", () => {
    const rooms = [room({ id: "br", name: "Primary bedroom", beds: [{ type: "king", count: 1 }], photos: ["/c.jpg"] }), room({ id: "k", type: "kitchen", name: "Kitchen", photos: ["/a.jpg"] }), room({ id: "e", name: "Empty" })];
    const tour = photoTour(["/a.jpg", "/b.jpg", "/c.jpg"], rooms);
    expect(tour.map((s) => [s.title, s.photos, s.caption])).toEqual([
      ["Primary bedroom", ["/c.jpg"], "1 king bed"],
      ["Kitchen", ["/a.jpg"], undefined],
      ["Additional photos", ["/b.jpg"], undefined],
    ]);
  });

  it("falls back to one 'All photos' section without rooms", () => {
    expect(photoTour(["/a.jpg"], undefined)).toEqual([{ id: "more", title: "All photos", photos: ["/a.jpg"] }]);
  });
});

describe("sample homes", () => {
  it("are publishable: rooms match the bedroom count, every bedroom has a bed, photos are the home's own", () => {
    for (const a of apartments) {
      expect(a.rooms, a.slug).toBeDefined();
      expect(roomProblems(a.rooms!, a.beds), a.slug).toBeNull();
      expect(sanitizeRooms(a.rooms, a.images), a.slug).toEqual(a.rooms);
      expect(sleepingRooms(a.rooms).length, a.slug).toBeGreaterThan(0);
    }
  });
});
