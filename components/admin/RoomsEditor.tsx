"use client";

import { BED_TYPES, ROOM_TYPES, SLEEP_TYPES, bedSummary, roomId, type BedType, type Room, type RoomType } from "@/lib/rooms";
import { Icon } from "./icons";

type Props = {
  rooms: Room[];
  /** The listing's selected photos, in gallery order. Only these can be tagged. */
  images: string[];
  onChange: (rooms: Room[]) => void;
  error?: string;
};

const EXTRA_TYPES = (Object.keys(ROOM_TYPES) as RoomType[]).filter((t) => t !== "bedroom");

/**
 * Rooms & sleeping arrangements (the Airbnb / Blueground pattern): each space has a type, a name,
 * its beds, and the listing photos tagged to it. A photo belongs to one room at most.
 * Bedrooms follow the "Bedrooms" count; other spaces are added here.
 */
export default function RoomsEditor({ rooms, images, onChange, error }: Props) {
  const update = (id: string, patch: Partial<Room>) => onChange(rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const ownerOf = (src: string) => rooms.find((r) => r.photos.includes(src));

  function setBed(room: Room, type: BedType, count: number) {
    const rest = room.beds.filter((b) => b.type !== type);
    const at = room.beds.findIndex((b) => b.type === type);
    const beds = count > 0 ? (at >= 0 ? room.beds.map((b) => (b.type === type ? { type, count } : b)) : [...rest, { type, count }]) : rest;
    update(room.id, { beds });
  }

  function togglePhoto(room: Room, src: string) {
    if (room.photos.includes(src)) return update(room.id, { photos: room.photos.filter((p) => p !== src) });
    // Tagging moves the photo here from whichever room had it.
    onChange(rooms.map((r) => (r.id === room.id ? { ...r, photos: [...r.photos, src] } : { ...r, photos: r.photos.filter((p) => p !== src) })));
  }

  function addSpace(type: RoomType) {
    const label = ROOM_TYPES[type];
    const same = rooms.filter((r) => r.type === type).length;
    onChange([...rooms, { id: roomId(), type, name: same ? `${label} ${same + 1}` : label, beds: [], photos: [] }]);
  }

  const untagged = images.filter((src) => !ownerOf(src)).length;

  return (
    <section className="a-card p-5" aria-labelledby="rooms-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="rooms-title" className="text-lg">Rooms &amp; sleeping arrangements</h2>
        {images.length > 0 && (
          <span className="text-xs text-muted">{untagged ? `${untagged} photo${untagged > 1 ? "s" : ""} not tagged to a room` : "Every photo is tagged"}</span>
        )}
      </div>
      <p className="mb-4 mt-1 text-muted">
        Guests see rooms with beds under &ldquo;Where you&apos;ll sleep&rdquo;, and the photo tour groups photos by room. Bedrooms follow the
        Bedrooms count above; tag each photo to the room it shows.
      </p>

      <div className="flex flex-col gap-3">
        {rooms.map((room) => {
          const sleeps = SLEEP_TYPES.includes(room.type);
          const missingBed = room.type === "bedroom" && !room.beds.length;
          return (
            <div key={room.id} className={`rounded-xl border p-4 ${missingBed && error ? "border-bad" : "border-line"}`}>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="shrink-0 sm:w-40">
                {room.type === "bedroom" ? (
                  <span className="a-input flex items-center bg-soft text-muted">Bedroom</span>
                ) : (
                  <select
                    aria-label={`Type of ${room.name || "space"}`}
                    className="a-input"
                    value={room.type}
                    onChange={(e) => {
                      const type = e.target.value as RoomType;
                      update(room.id, { type, beds: SLEEP_TYPES.includes(type) ? room.beds : [] });
                    }}
                  >
                    {EXTRA_TYPES.map((t) => <option key={t} value={t}>{ROOM_TYPES[t]}</option>)}
                  </select>
                )}
                </div>
                <div className="min-w-0 flex-1">
                <input
                  aria-label="Room name shown to guests"
                  className="a-input"
                  value={room.name}
                  maxLength={60}
                  onChange={(e) => update(room.id, { name: e.target.value })}
                  placeholder="e.g. Primary bedroom"
                />
                </div>
                {room.type !== "bedroom" && (
                  <button type="button" className="a-btn a-btn-ghost a-btn-sm shrink-0 self-end sm:self-auto" aria-label={`Remove ${room.name || "space"}`} onClick={() => onChange(rooms.filter((r) => r.id !== room.id))}>
                    <Icon name="trash" size={16} />
                  </button>
                )}
              </div>

              {sleeps && (
                <div className="mt-3">
                  <p className="mb-1.5 text-sm font-medium">
                    Beds {room.type !== "bedroom" && <span className="font-normal text-muted">(optional, e.g. a sofa bed)</span>}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {room.beds.map((b) => (
                      <span key={b.type} className="inline-flex items-center gap-1 rounded-full border border-line py-1 pl-3 pr-1 text-sm">
                        {BED_TYPES[b.type]}
                        <button type="button" className="grid h-6 w-6 place-items-center rounded-full hover:bg-soft" aria-label={`One fewer ${BED_TYPES[b.type].toLowerCase()}`} onClick={() => setBed(room, b.type, b.count - 1)}>−</button>
                        <span className="w-4 text-center font-medium" aria-label={`${b.count} ${BED_TYPES[b.type].toLowerCase()}`}>{b.count}</span>
                        <button type="button" className="grid h-6 w-6 place-items-center rounded-full hover:bg-soft disabled:opacity-40" disabled={b.count >= 6} aria-label={`One more ${BED_TYPES[b.type].toLowerCase()}`} onClick={() => setBed(room, b.type, b.count + 1)}>+</button>
                      </span>
                    ))}
                    <div className="w-44">
                    <select
                      aria-label={`Add a bed to ${room.name || "this room"}`}
                      className="a-input text-sm"
                      value=""
                      onChange={(e) => e.target.value && setBed(room, e.target.value as BedType, 1)}
                    >
                      <option value="">+ Add a bed</option>
                      {(Object.keys(BED_TYPES) as BedType[]).filter((t) => !room.beds.some((b) => b.type === t)).map((t) => (
                        <option key={t} value={t}>{BED_TYPES[t]}</option>
                      ))}
                    </select>
                    </div>
                  </div>
                  {missingBed && <p className="mt-1.5 text-xs text-muted">Required to publish: what bed is in this room?</p>}
                </div>
              )}

              <div className="mt-3">
                <p className="mb-1.5 text-sm font-medium">
                  Photos <span className="font-normal text-muted">{room.photos.length ? `· ${room.photos.length} tagged` : ""}</span>
                </p>
                {images.length ? (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {images.map((src) => {
                      const owner = ownerOf(src);
                      const mine = owner?.id === room.id;
                      return (
                        <button
                          key={src}
                          type="button"
                          aria-pressed={mine}
                          title={mine ? "Tagged to this room" : owner ? `Tagged to ${owner.name}. Click to move it here` : "Tag to this room"}
                          onClick={() => togglePhoto(room, src)}
                          className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${mine ? "border-brand" : "border-transparent"} ${owner && !mine ? "opacity-40" : ""}`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt="" className="h-full w-full object-cover" />
                          {mine && (
                            <span className="absolute right-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-brand text-white">
                              <Icon name="check" size={10} />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted">Select listing photos above, then tag them here.</p>
                )}
              </div>

              {sleeps && room.beds.length > 0 && <p className="mt-2 text-xs text-muted">Guests see: {room.name || "Unnamed room"} · {bedSummary(room.beds)}</p>}
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {EXTRA_TYPES.map((t) => (
          <button key={t} type="button" className="a-btn a-btn-outline a-btn-sm" onClick={() => addSpace(t)}>
            <Icon name="plus" size={14} /> {ROOM_TYPES[t]}
          </button>
        ))}
      </div>
      {error && <p className="a-error" role="alert">{error}</p>}
    </section>
  );
}
