// Generates lib/sample-rooms.json: rooms, beds and tagged photos for the placeholder homes
// (lib/data.ts sample homes and lib/admin/seed.ts demo homes). Run: node scripts/generate-sample-rooms.mjs
import fs from "node:fs";
const S = "/images/stock";
const IMG = { living: `${S}/nyc-apartment-living.jpg`, interior: `${S}/furnished-interior.jpg`, work: `${S}/modern-workspace.jpg`, skyline: `${S}/nyc-skyline-apt.jpg`, hood: `${S}/nyc-neighborhood.jpg`, main: `${S}/apartment-main.jpg`, feature: `${S}/feature-img.jpg` };
const BED = `${S}/story3.jpg`;
const fill = (imgs) => [...imgs, ...Object.values(IMG).filter((i) => !imgs.includes(i))].slice(0, 5);
const LIVING = new Set([IMG.living, IMG.interior, IMG.feature, IMG.skyline, IMG.work]);
const homes = {
  "bright-and-sunny-2-bedroom-2-bath-unit": { imgs: ["living", "interior", "work", "skyline", "feature"], beds: [[["king", 1]], [["queen", 1]]] },
  "newly-renovated-2-bedroom-apartment-in-lower-east-side": { imgs: ["main", "interior", "hood", "work"], beds: [[["queen", 1]], [["full", 1]]] },
  "sophisticated-2br-furnished-apartment-in-ues": { imgs: ["interior", "living", "main", "skyline", "work"], beds: [[["king", 1]], [["twin", 2]]] },
  "2-bed-1bath-furnished-apartment-in-midtown-west": { imgs: ["work", "skyline", "interior", "living"], beds: [[["queen", 1]], [["queen", 1]]] },
  "loft-style-1-bedroom-williamsburg": { imgs: ["skyline", "work", "interior", "hood"], beds: [[["queen", 1]]], living: [["sofa", 1]] },
  "cozy-studio-greenpoint": { imgs: ["hood", "interior", "living"], beds: [], studio: [["queen", 1]] },
  "spacious-3-bedroom-concourse-bronx": { imgs: ["living", "feature", "main", "interior"], beds: [[["king", 1]], [["queen", 1]], [["twin", 2]]], living: [["sofa", 1]] },
  "modern-1-bedroom-jersey-city-waterfront": { imgs: ["skyline", "work", "living", "hood"], beds: [[["queen", 1]]] },
  // Admin seed demo homes (no fill: the seed stores its images as-is).
  "chelsea-1br-high-line": { raw: true, imgs: ["living", "feature", "work", "interior", "main"], beds: [[["queen", 1]]] },
  "west-village-studio": { raw: true, imgs: ["interior", "hood", "main", "work"], beds: [], studio: [["queen", 1]] },
  "harlem-2br-brownstone": { raw: true, imgs: ["feature", "living", "interior", "skyline"], beds: [[["queen", 1]], [["full", 1]]] },
  "dumbo-1br-bridge-views": { raw: true, imgs: ["skyline", "living", "work", "main", "interior"], beds: [[["king", 1]]] },
  "bushwick-2br-creative": { raw: true, imgs: ["main", "interior", "work", "hood"], beds: [[["queen", 1]], [["full", 1]]] },
  "brooklyn-heights-3br": { raw: true, imgs: ["living", "feature", "interior", "main", "skyline"], beds: [[["king", 1]], [["queen", 1]], [["twin", 2]]], living: [["sofa", 1]] },
  "riverdale-2br-hudson": { raw: true, imgs: ["skyline", "main", "interior", "living"], beds: [[["queen", 1]], [["queen", 1]]] },
  "hoboken-studio-pier": { raw: true, imgs: ["interior", "work", "hood", "living"], beds: [], studio: [["full", 1]] },
  "sunny-studio-astoria": { raw: true, imgs: ["interior", "hood"], beds: [], studio: [["full", 1]] },
  "garden-1br-park-slope": { raw: true, imgs: ["living", "main"], beds: [[["queen", 1]]] },
};
const bedsOf = (list) => list.map(([type, count]) => ({ type, count }));
const out = {};
for (const [slug, h] of Object.entries(homes)) {
  const base = h.imgs.map((k) => IMG[k]);
  const images = [...(h.raw ? base : fill(base)), BED];
  const rooms = [];
  if (h.studio) rooms.push({ id: `${slug}-studio`, type: "living", name: "Studio", beds: bedsOf(h.studio), photos: [BED, ...images.filter((p) => LIVING.has(p))] });
  h.beds.forEach((b, i) => rooms.push({ id: `${slug}-br${i + 1}`, type: "bedroom", name: i === 0 ? "Primary bedroom" : `Bedroom ${i + 1}`, beds: bedsOf(b), photos: i === 0 ? [BED] : [] }));
  if (!h.studio) rooms.push({ id: `${slug}-living`, type: "living", name: "Living room", beds: bedsOf(h.living ?? []), photos: images.filter((p) => LIVING.has(p)) });
  if (images.includes(IMG.main)) rooms.push({ id: `${slug}-kitchen`, type: "kitchen", name: "Kitchen", beds: [], photos: [IMG.main] });
  out[slug] = { images, rooms };
}
fs.writeFileSync("lib/sample-rooms.json", JSON.stringify(out, null, 2) + "\n");
console.log(Object.keys(out).length, "homes");
