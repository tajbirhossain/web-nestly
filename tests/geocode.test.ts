import { describe, expect, it } from "vitest";
import { parseGoogleDetails, parseGoogleSuggestions, parsePhoton, tidyAddress } from "@/lib/geocode";

describe("address search parsing", () => {
  it("reads Google autocomplete suggestions into two lines, without the country", () => {
    const out = parseGoogleSuggestions({
      suggestions: [
        { placePrediction: { placeId: "abc", structuredFormat: { mainText: { text: "245 E 63rd St" }, secondaryText: { text: "New York, NY, USA" } } } },
        { placePrediction: { placeId: "def", text: { text: "Hoboken Terminal" } } },
        {},
      ],
    });
    expect(out).toEqual([
      { id: "abc", main: "245 E 63rd St", sub: "New York, NY" },
      { id: "def", main: "Hoboken Terminal", sub: "" },
    ]);
  });

  it("reads the exact pin from Google place details", () => {
    expect(parseGoogleDetails({ location: { latitude: 40.7637, longitude: -73.9613 }, formattedAddress: "245 E 63rd St, New York, NY 10065, USA" }))
      .toEqual({ lat: 40.7637, lng: -73.9613, address: "245 E 63rd St, New York, NY 10065" });
    expect(parseGoogleDetails({})).toBeNull();
  });

  it("builds Photon suggestions with coordinates, abbreviated state, and no duplicates", () => {
    const feature = (props: Record<string, unknown>, coords: [number, number] = [-73.9613, 40.7637]) => ({ geometry: { coordinates: coords }, properties: props });
    const out = parsePhoton({
      features: [
        feature({ osm_type: "N", osm_id: 1, housenumber: "245", street: "East 63rd Street", city: "New York", state: "New York", postcode: "10065", countrycode: "US" }),
        feature({ osm_type: "N", osm_id: 2, housenumber: "245", street: "East 63rd Street", city: "New York", state: "New York", postcode: "10065", countrycode: "US" }),
        feature({ osm_type: "W", osm_id: 3, name: "The Dakota", housenumber: "1", street: "West 72nd Street", city: "New York", state: "New York", countrycode: "US" }, [-73.9762, 40.7764]),
        feature({ osm_type: "N", osm_id: 4, name: "Toronto", countrycode: "CA" }),
        feature({ osm_type: "N", osm_id: 5, countrycode: "US" }),
      ],
    });
    expect(out).toEqual([
      { id: "N1", main: "245 East 63rd Street", sub: "New York, NY 10065", lat: 40.7637, lng: -73.9613 },
      { id: "W3", main: "The Dakota, 1 West 72nd Street", sub: "New York, NY", lat: 40.7764, lng: -73.9762 },
    ]);
  });

  it("only strips a trailing country", () => {
    expect(tidyAddress("1 USA Plaza, Newark, NJ, USA")).toBe("1 USA Plaza, Newark, NJ");
  });
});
