"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useId, useRef, useState } from "react";
import type { Map as LMap, Marker } from "leaflet";
import type { Place, Provider, Suggestion } from "@/lib/geocode";
import { Field } from "./ui";
import { Icon } from "./icons";

type Props = {
  address: string;
  lat: number | null;
  lng: number | null;
  /** Where to centre the map while no pin is set; also ranks address suggestions nearby. */
  center: [number, number];
  /** Added to a typed address that names no state, so "123 Main St" resolves in the right one. */
  state: "NY" | "NJ";
  onAddress: (v: string) => void;
  onPoint: (lat: number | null, lng: number | null) => void;
};

const pinIcon = (L: typeof import("leaflet")) =>
  L.divIcon({ className: "nm-pin-wrap", html: '<span class="nm-pin is-active">●</span>', iconSize: [0, 0] });

const PIN_ZOOM = 18;
const newSession = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()).slice(2));

async function getJSON<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal, credentials: "same-origin" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? "Address search failed");
  return body as T;
}

export default function LocationPicker({ address, lat, lng, center, state, onAddress, onPoint }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const emit = useRef(onPoint);
  const session = useRef(newSession());
  const listId = useId();

  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [source, setSource] = useState<Provider>("osm");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Only search after the admin types: not on load, and not after picking a suggestion.
  const [query, setQuery] = useState<string | null>(null);

  useEffect(() => {
    emit.current = onPoint;
  });

  // Create the map once; clicking it drops (or moves) the pin.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !el.current || map.current) return;
      const m = L.map(el.current, { scrollWheelZoom: false }).setView(lat != null && lng != null ? [lat, lng] : center, lat != null ? 17 : 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(m);
      m.on("click", (e) => emit.current(round(e.latlng.lat), round(e.latlng.lng)));
      // Scroll-zoom only once the admin is working with the map, so the page still scrolls past it.
      m.on("focus click", () => m.scrollWheelZoom.enable());
      m.on("blur mouseout", () => m.scrollWheelZoom.disable());
      map.current = m;
      if (lat != null && lng != null) placeMarker(L, lat, lng);
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function placeMarker(L: typeof import("leaflet"), la: number, ln: number) {
    if (marker.current) {
      marker.current.setLatLng([la, ln]);
      return;
    }
    marker.current = L.marker([la, ln], { icon: pinIcon(L), draggable: true, keyboard: false })
      .addTo(map.current!)
      .on("dragend", (e) => {
        const p = (e.target as Marker).getLatLng();
        emit.current(round(p.lat), round(p.lng));
      });
  }

  // Keep the pin in step with the form value (suggestion, click, drag, or clear).
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    import("leaflet").then((L) => {
      if (!map.current) return;
      if (lat == null || lng == null) {
        marker.current?.remove();
        marker.current = null;
        m.setView(center, 12);
        return;
      }
      placeMarker(L, lat, lng);
      if (!m.getBounds().contains([lat, lng])) m.setView([lat, lng], Math.max(m.getZoom(), 16));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng, center[0], center[1]]);

  // Suggestions as the admin types (debounced; stale requests are cancelled).
  useEffect(() => {
    const q = query?.trim() ?? "";
    if (q.length < 3) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const params = new URLSearchParams({ q, lat: String(center[0]), lng: String(center[1]), session: session.current });
        const r = await getJSON<{ provider: Provider; suggestions: Suggestion[] }>(`/api/admin/geocode?${params}`, ctrl.signal);
        setItems(r.suggestions);
        setSource(r.provider);
        setActive(r.suggestions.length ? 0 : -1);
        setOpen(true);
        setNote(r.suggestions.length ? null : { text: "No matching addresses. Check the spelling, or click the map to place the pin.", bad: true });
      } catch (e) {
        if (ctrl.signal.aborted) return;
        setItems([]);
        setNote({ text: e instanceof Error ? e.message : "Address search failed", bad: true });
      } finally {
        if (!ctrl.signal.aborted) setBusy(false);
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, center[0], center[1]]);

  async function choose(s: Suggestion) {
    setOpen(false);
    setItems([]);
    setQuery(null);
    setBusy(true);
    setNote(null);
    try {
      let place: Place;
      if (s.lat != null && s.lng != null) place = { lat: s.lat, lng: s.lng, address: [s.main, s.sub].filter(Boolean).join(", ") };
      else {
        const params = new URLSearchParams({ place: s.id, session: session.current });
        place = (await getJSON<{ place: Place }>(`/api/admin/geocode?${params}`)).place;
      }
      session.current = newSession(); // a Google session ends with the details lookup
      onAddress(place.address || [s.main, s.sub].filter(Boolean).join(", "));
      onPoint(round(place.lat), round(place.lng));
      map.current?.setView([place.lat, place.lng], PIN_ZOOM);
      setNote({ text: "Pin placed on the address. Drag it or click the map to fine-tune." });
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : "Couldn't locate that address", bad: true });
    } finally {
      setBusy(false);
    }
  }

  // "Find on map" / Enter without a highlighted suggestion: search now and take the best match.
  async function findNow() {
    const q = address.trim();
    if (!q) return setNote({ text: "Type an address first", bad: true });
    if (open && items[active]) return choose(items[active]);
    setBusy(true);
    setNote(null);
    try {
      const withState = /\b(NY|NJ|New York|New Jersey)\b/i.test(q) ? q : `${q}, ${state}`;
      const params = new URLSearchParams({ q: withState, lat: String(center[0]), lng: String(center[1]), session: session.current });
      const r = await getJSON<{ suggestions: Suggestion[] }>(`/api/admin/geocode?${params}`);
      if (r.suggestions[0]) await choose(r.suggestions[0]);
      else setNote({ text: "Couldn't find that address. Try adding the city, or click the map to place the pin.", bad: true });
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : "Address search failed", bad: true });
    } finally {
      setBusy(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const shown = open && items.length > 0;
    if (e.key === "ArrowDown" && shown) {
      e.preventDefault();
      setActive((i) => (i + 1) % items.length);
    } else if (e.key === "ArrowUp" && shown) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      void findNow();
    } else if (e.key === "Escape" && shown) {
      e.preventDefault();
      setOpen(false);
    }
  }

  const has = lat != null && lng != null;
  const shown = open && items.length > 0;
  const optionId = (i: number) => `${listId}-opt-${i}`;
  return (
    <div className="grid gap-3 sm:col-span-2">
      <Field label="Street address" hint="Start typing and pick the address from the list to pin it exactly. Shown on the listing page and cards.">
        {(id) => (
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <input
                id={id}
                className="a-input"
                value={address}
                onChange={(e) => {
                  onAddress(e.target.value);
                  setQuery(e.target.value);
                  if (e.target.value.trim().length < 3) setItems([]);
                }}
                onKeyDown={onKeyDown}
                onFocus={() => items.length && setOpen(true)}
                onBlur={() => setTimeout(() => setOpen(false), 150)}
                placeholder="e.g. 245 E 63rd St, New York, NY"
                autoComplete="off"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={shown}
                aria-controls={listId}
                aria-activedescendant={shown && active >= 0 ? optionId(active) : undefined}
              />
              {shown && (
                <div className="absolute inset-x-0 top-full z-[1000] mt-1 overflow-hidden rounded-xl border border-line bg-white shadow-lg">
                  <ul id={listId} role="listbox" aria-label="Address suggestions" className="max-h-72 overflow-y-auto py-1">
                    {items.map((s, i) => (
                      <li
                        key={s.id + i}
                        id={optionId(i)}
                        role="option"
                        aria-selected={i === active}
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => void choose(s)}
                        className={`flex cursor-pointer items-start gap-2.5 px-3 py-2 ${i === active ? "bg-soft" : ""}`}
                      >
                        <span className="mt-0.5 shrink-0 text-muted"><Icon name="search" size={14} /></span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{s.main}</span>
                          {s.sub && <span className="block truncate text-xs text-muted">{s.sub}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="border-t border-line px-3 py-1.5 text-right text-[11px] text-muted">
                    {source === "google" ? "Suggestions by Google" : "Suggestions from OpenStreetMap"}
                  </p>
                </div>
              )}
            </div>
            <button type="button" className="a-btn a-btn-outline shrink-0" onClick={() => void findNow()} disabled={busy}>
              <Icon name="search" size={16} /> {busy ? "Searching…" : "Find on map"}
            </button>
          </div>
        )}
      </Field>
      <div ref={el} className="isolate h-64 overflow-hidden rounded-xl border border-line bg-soft sm:h-80" role="region" aria-label="Pick the apartment location on the map" />
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className={note?.bad ? "text-bad" : "text-muted"} role={note?.bad ? "alert" : "status"}>
          {note?.text ??
            (has ? `Pin at ${lat!.toFixed(5)}, ${lng!.toFixed(5)}. Drag it or click the map to move it.` : "No pin yet. Pick an address from the suggestions or click the map. Until then the site shows an approximate spot for the area.")}
        </p>
        {has && (
          <button type="button" className="a-btn a-btn-ghost a-btn-sm" onClick={() => onPoint(null, null)}>
            Clear pin
          </button>
        )}
      </div>
    </div>
  );
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;
