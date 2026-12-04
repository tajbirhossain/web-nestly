// Address search for the admin location picker. Runs on the server so the Google key stays private.
//
// With GOOGLE_MAPS_API_KEY set, suggestions come from Google Places (New): rooftop-accurate pins
// for street addresses and building names. Without it, the free Photon service (OpenStreetMap data)
// is used: still suggests as you type, but some addresses only resolve to the street.

export type Suggestion = {
  /** Google place ID, or a Photon OSM id. */
  id: string;
  /** First line, e.g. "245 E 63rd St". */
  main: string;
  /** Second line, e.g. "New York, NY 10065". */
  sub: string;
  /** Photon returns coordinates with each suggestion; Google needs a details lookup (see `placeDetails`). */
  lat?: number;
  lng?: number;
};

export type Place = { lat: number; lng: number; address: string };
export type Provider = "google" | "osm";

export const provider = (): Provider => (process.env.GOOGLE_MAPS_API_KEY ? "google" : "osm");

const GOOGLE = "https://places.googleapis.com/v1";
const PHOTON = "https://photon.komoot.io/api/";
// Photon only returns results inside this box: New York State and New Jersey.
const NY_NJ_BBOX = "-79.8,38.9,-71.8,45.1";
const BIAS_RADIUS_M = 40_000;

/** Google appends ", USA" to every US address; the site only serves NY and NJ, so drop it. */
export const tidyAddress = (s: string) => s.replace(/,\s*(USA|United States)$/i, "").trim();

/** Suggestions for what the admin has typed so far, ranked near `near` (the borough's centre). */
export async function suggest(q: string, near: [number, number], session?: string): Promise<Suggestion[]> {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (key) return googleSuggest(key, q, near, session);
  return photonSuggest(q, near);
}

/** The exact pin and full address for a Google place ID (charged as one autocomplete session). */
export async function placeDetails(id: string, session?: string): Promise<Place | null> {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return null;
  const url = `${GOOGLE}/places/${encodeURIComponent(id)}${session ? `?sessionToken=${encodeURIComponent(session)}` : ""}`;
  const res = await fetch(url, { headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "location,formattedAddress" }, cache: "no-store" });
  if (!res.ok) throw new GeocodeError(await googleError(res));
  return parseGoogleDetails(await res.json());
}

async function googleSuggest(key: string, input: string, [lat, lng]: [number, number], session?: string) {
  const res = await fetch(`${GOOGLE}/places:autocomplete`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
    body: JSON.stringify({
      input,
      sessionToken: session,
      includedRegionCodes: ["us"],
      locationBias: { circle: { center: { latitude: lat, longitude: lng }, radius: BIAS_RADIUS_M } },
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new GeocodeError(await googleError(res));
  return parseGoogleSuggestions(await res.json());
}

async function photonSuggest(q: string, [lat, lng]: [number, number]) {
  const params = new URLSearchParams({ q, limit: "6", lang: "en", lat: String(lat), lon: String(lng), bbox: NY_NJ_BBOX });
  const res = await fetch(`${PHOTON}?${params}`, { headers: { "User-Agent": "Nestly-admin/1.0 (address search)" }, cache: "no-store" });
  if (!res.ok) throw new GeocodeError("Address search is unavailable right now. Click the map to place the pin.");
  return parsePhoton(await res.json());
}

export class GeocodeError extends Error {}

async function googleError(res: Response) {
  const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  console.error("[geocode] Google", res.status, body?.error?.message);
  return res.status === 403
    ? "Google address search is not enabled for this API key (turn on Places API (New))."
    : "Address search is unavailable right now. Click the map to place the pin.";
}

type GoogleAutocomplete = {
  suggestions?: {
    placePrediction?: {
      placeId: string;
      text?: { text: string };
      structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } };
    };
  }[];
};

export function parseGoogleSuggestions(body: GoogleAutocomplete): Suggestion[] {
  return (body.suggestions ?? []).flatMap(({ placePrediction: p }) => {
    if (!p?.placeId) return [];
    const main = p.structuredFormat?.mainText?.text ?? p.text?.text ?? "";
    const sub = tidyAddress(p.structuredFormat?.secondaryText?.text ?? "");
    return main ? [{ id: p.placeId, main, sub }] : [];
  });
}

export function parseGoogleDetails(body: { location?: { latitude: number; longitude: number }; formattedAddress?: string }): Place | null {
  if (!body.location) return null;
  return { lat: body.location.latitude, lng: body.location.longitude, address: tidyAddress(body.formattedAddress ?? "") };
}

type PhotonBody = {
  features?: {
    geometry: { coordinates: [number, number] };
    properties: {
      osm_type?: string; osm_id?: number; countrycode?: string;
      name?: string; housenumber?: string; street?: string;
      district?: string; city?: string; county?: string; state?: string; postcode?: string;
    };
  }[];
};

const STATE_ABBR: Record<string, string> = { "New York": "NY", "New Jersey": "NJ" };

export function parsePhoton(body: PhotonBody): Suggestion[] {
  const seen = new Set<string>();
  return (body.features ?? []).flatMap(({ geometry, properties: p }) => {
    if (p.countrycode && p.countrycode !== "US") return [];
    const street = [p.housenumber, p.street].filter(Boolean).join(" ");
    // A named building ("The Dakota") keeps its name; a plain address shows the street line.
    const main = p.name && p.name !== street ? (street ? `${p.name}, ${street}` : p.name) : street;
    if (!main) return [];
    const state = p.state ? (STATE_ABBR[p.state] ?? p.state) : "";
    const sub = [p.city ?? p.district ?? p.county, [state, p.postcode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    const dedupe = `${main}|${sub}`.toLowerCase();
    if (seen.has(dedupe)) return [];
    seen.add(dedupe);
    const [lng, lat] = geometry.coordinates;
    return [{ id: `${p.osm_type ?? "x"}${p.osm_id ?? seen.size}`, main, sub, lat, lng }];
  });
}
