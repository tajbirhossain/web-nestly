import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { GeocodeError, placeDetails, provider, suggest } from "@/lib/geocode";

// Address suggestions and exact pins for the admin location picker. Requires an admin session.
//   GET ?q=245 E 63&lat=40.78&lng=-73.97&session=…  → { provider, suggestions }
//   GET ?place=<Google place id>&session=…          → { place }
export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const url = new URL(req.url);
  const session = url.searchParams.get("session")?.slice(0, 64) || undefined;

  try {
    const placeId = url.searchParams.get("place");
    if (placeId) {
      const place = await placeDetails(placeId.slice(0, 300), session);
      return place ? NextResponse.json({ place }) : NextResponse.json({ error: "Couldn't locate that address" }, { status: 404 });
    }

    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 200);
    if (q.length < 3) return NextResponse.json({ provider: provider(), suggestions: [] });
    const lat = Number(url.searchParams.get("lat"));
    const lng = Number(url.searchParams.get("lng"));
    const near: [number, number] = Number.isFinite(lat) && Number.isFinite(lng) && lat && lng ? [lat, lng] : [40.7831, -73.9712];
    return NextResponse.json({ provider: provider(), suggestions: await suggest(q, near, session) });
  } catch (e) {
    if (!(e instanceof GeocodeError)) console.error("[geocode]", e);
    const message = e instanceof GeocodeError ? e.message : "Address search failed. Click the map to place the pin.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
