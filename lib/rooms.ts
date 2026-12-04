// Rooms and sleeping arrangements, following the pattern guests know from Airbnb, Blueground and June:
// a listing describes its spaces explicitly (type, name, beds), and photos are *tagged* to a room.
// The gallery order only decides the cover and the browsing order; it never decides what a room shows.
//
// Kept free of app imports so scripts (db migration) and the server can use it too.

export const ROOM_TYPES = {
  bedroom: "Bedroom",
  living: "Living room",
  kitchen: "Kitchen",
  dining: "Dining area",
  bathroom: "Bathroom",
  workspace: "Workspace",
  outdoor: "Outdoor space",
  other: "Other space",
} as const;
export type RoomType = keyof typeof ROOM_TYPES;

export const BED_TYPES = {
  king: "King bed",
  queen: "Queen bed",
  full: "Full bed",
  twin: "Twin bed",
  bunk: "Bunk bed",
  sofa: "Sofa bed",
  daybed: "Daybed",
} as const;
export type BedType = keyof typeof BED_TYPES;

export type Bed = { type: BedType; count: number };
export type Room = {
  id: string;
  type: RoomType;
  /** Shown to guests: "Primary bedroom", "Bedroom 2", "Living room". */
  name: string;
  /** Sleeping arrangements. Only rooms with beds appear under "Where you'll sleep". */
  beds: Bed[];
  /** Listing photos tagged to this room (each listing photo belongs to at most one room). */
  photos: string[];
};

/** Rooms that can hold beds in the admin form. */
export const SLEEP_TYPES: RoomType[] = ["bedroom", "living", "other"];
export const MAX_ROOMS = 20;
const MAX_BEDS_PER_TYPE = 6;
const MAX_NAME = 60;

export const isRoomType = (v: unknown): v is RoomType => typeof v === "string" && v in ROOM_TYPES;
export const isBedType = (v: unknown): v is BedType => typeof v === "string" && v in BED_TYPES;

/** "1 king bed · 2 twin beds". */
export function bedSummary(beds: Bed[]): string {
  return beds
    .filter((b) => b.count > 0)
    .map((b) => {
      const label = BED_TYPES[b.type].toLowerCase();
      return `${b.count} ${b.count > 1 ? label.replace(/bed$/, "beds") : label}`;
    })
    .join(" · ");
}

export const sleepingRooms = (rooms: Room[] | undefined) => (rooms ?? []).filter((r) => r.beds.some((b) => b.count > 0));
export const bedroomCount = (rooms: Room[]) => rooms.filter((r) => r.type === "bedroom").length;

let seq = 0;
export const roomId = () => `rm_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const bedroomName = (i: number) => (i === 0 ? "Primary bedroom" : `Bedroom ${i + 1}`);

/**
 * Makes the number of bedroom rooms match the listing's bedroom count. New bedrooms start with
 * no beds (the admin must say what's there); extra bedrooms are removed from the end. A studio
 * (0 bedrooms) gets one "Studio" living space to hold its bed.
 */
export function syncBedrooms(rooms: Room[], count: number): Room[] {
  const n = Math.max(0, Math.min(MAX_ROOMS, Math.floor(count) || 0));
  const bedrooms = rooms.filter((r) => r.type === "bedroom");
  let next = rooms;
  if (bedrooms.length < n) {
    const add = Array.from({ length: n - bedrooms.length }, (_, k) => ({
      id: roomId(), type: "bedroom" as const, name: bedroomName(bedrooms.length + k), beds: [], photos: [],
    }));
    // New bedrooms go after the last existing bedroom, so bedrooms stay together.
    const at = next.reduce((last, r, i) => (r.type === "bedroom" ? i + 1 : last), 0);
    next = [...next.slice(0, at), ...add, ...next.slice(at)];
  } else if (bedrooms.length > n) {
    const drop = new Set(bedrooms.slice(n).map((r) => r.id));
    next = next.filter((r) => !drop.has(r.id));
  }
  if (n === 0 && !next.some((r) => r.type !== "bedroom" && r.beds.length)) {
    if (!next.some((r) => r.type === "living")) next = [{ id: roomId(), type: "living", name: "Studio", beds: [], photos: [] }, ...next];
  }
  return next;
}

/** Problems that block publishing; drafts may be incomplete. */
export function roomProblems(rooms: Room[], beds: number): string | null {
  const bedrooms = bedroomCount(rooms);
  if (bedrooms !== beds) return `This home has ${beds === 0 ? "no bedrooms (studio)" : `${beds} bedroom${beds > 1 ? "s" : ""}`} but ${bedrooms} bedroom room${bedrooms === 1 ? " is" : "s are"} listed`;
  const empty = rooms.find((r) => r.type === "bedroom" && !r.beds.some((b) => b.count > 0));
  if (empty) return `Add the bed type for “${empty.name}”`;
  if (!sleepingRooms(rooms).length) return "Add at least one bed so guests know where they'll sleep";
  if (rooms.some((r) => !r.name.trim())) return "Every room needs a name";
  return null;
}

/**
 * Server-side clean-up of rooms sent by the admin: known types only, sane bed counts, names trimmed,
 * and photos limited to the listing's own images (one room per photo). Returns null when the shape is wrong.
 */
export function sanitizeRooms(value: unknown, images: string[]): Room[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_ROOMS) return null;
  const own = new Set(images);
  const used = new Set<string>();
  const ids = new Set<string>();
  const out: Room[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") return null;
    const r = raw as Record<string, unknown>;
    if (typeof r.id !== "string" || !r.id || r.id.length > 120 || ids.has(r.id)) return null;
    if (!isRoomType(r.type) || typeof r.name !== "string") return null;
    if (!Array.isArray(r.beds) || !Array.isArray(r.photos)) return null;
    const beds = new Map<BedType, number>();
    for (const b of r.beds as unknown[]) {
      const bed = b as Record<string, unknown> | null;
      if (!bed || !isBedType(bed.type) || !Number.isInteger(bed.count) || (bed.count as number) < 1 || (bed.count as number) > MAX_BEDS_PER_TYPE) return null;
      beds.set(bed.type, Math.min(MAX_BEDS_PER_TYPE, (beds.get(bed.type) ?? 0) + (bed.count as number)));
    }
    ids.add(r.id);
    const photos = (r.photos as unknown[]).filter((p): p is string => typeof p === "string" && own.has(p) && !used.has(p));
    photos.forEach((p) => used.add(p));
    out.push({ id: r.id, type: r.type, name: r.name.trim().slice(0, MAX_NAME), beds: [...beds].map(([type, count]) => ({ type, count })), photos });
  }
  return out;
}

export type TourSection = { id: string; title: string; photos: string[]; caption?: string };

/** The photo tour: one section per room with photos (in room order), then any untagged photos. */
export function photoTour(images: string[], rooms: Room[] | undefined): TourSection[] {
  const have = new Set(images);
  const tagged = new Set<string>();
  const sections: TourSection[] = [];
  for (const r of rooms ?? []) {
    const photos = r.photos.filter((p) => have.has(p) && !tagged.has(p));
    photos.forEach((p) => tagged.add(p));
    if (photos.length) sections.push({ id: r.id, title: r.name, photos, caption: bedSummary(r.beds) || undefined });
  }
  const rest = images.filter((p) => !tagged.has(p));
  if (rest.length) sections.push({ id: "more", title: sections.length ? "Additional photos" : "All photos", photos: rest });
  return sections;
}

/** Rooms for a listing saved before rooms existed: bedrooms by count, beds unknown, no photos guessed. */
export const legacyRooms = (beds: number): Room[] => syncBedrooms([], beds);
