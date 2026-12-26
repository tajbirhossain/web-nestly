import { allowsChildren, apartments, defaultTerms, termsOf, posts as sitePosts, reviews as siteReviews } from "@/lib/data";
import type { Room } from "@/lib/rooms";
import sampleRooms from "@/lib/sample-rooms.json";
import { NOW } from "./format";
import type { Booking, DB, HostApplication, Inquiry, Listing, Post, Review } from "./types";

// SAMPLE DATA ONLY — no database is connected yet. Listings, posts and reviews
// mirror the public site (lib/data.ts); the rest is made up for the demo.
const ago = (hours: number) => new Date(Date.parse(NOW) - hours * 3_600_000).toISOString();

const siteListings: Listing[] = apartments.map((a) => ({
  id: a.slug,
  title: a.title,
  slug: a.slug,
  neighborhood: a.neighborhood,
  borough: a.borough,
  beds: a.beds,
  baths: a.baths,
  sqft: a.sqft,
  price: a.price,
  availableFrom: a.availableFrom,
  status: "published",
  featured: !!a.featured,
  childrenAllowed: allowsChildren(a),
  ...termsOf(a),
  address: a.address,
  lat: a.lat,
  lng: a.lng,
  highlights: a.highlights,
  images: a.images,
  rooms: a.rooms,
  description: a.about.join("\n\n"),
  amenities: a.amenities,
  updatedAt: ago(24 * 6),
}));

const S = "/images/stock";
const img = {
  living: `${S}/nyc-apartment-living.jpg`,
  interior: `${S}/furnished-interior.jpg`,
  work: `${S}/modern-workspace.jpg`,
  skyline: `${S}/nyc-skyline-apt.jpg`,
  hood: `${S}/nyc-neighborhood.jpg`,
  main: `${S}/apartment-main.jpg`,
  feature: `${S}/feature-img.jpg`,
};

/** More published homes so the demo search, filters and map have realistic range. */
const demoListings: Listing[] = [
  {
    id: "chelsea-1br-high-line",
    title: "Light-Filled 1 Bedroom Steps from the High Line",
    slug: "chelsea-1br-high-line",
    neighborhood: "Chelsea",
    borough: "Manhattan",
    beds: 1, baths: 1, sqft: 700, price: 5200,
    availableFrom: "2026-11-20",
    status: "published", featured: true, childrenAllowed: true,
    ...defaultTerms({ beds: 1, price: 5200 }),
    maxGuests: 3, cleaningFee: 225,
    specialInstructions: "Doorman building: please give 24 hours' notice for move-in so we can book the freight elevator.",
    address: "W 23rd St, New York, NY", lat: 40.7465, lng: -74.0014,
    highlights: ["Doorman and package room", "Corner unit with east and south light", "5 min walk to the High Line and Chelsea Market"],
    images: [img.living, img.feature, img.work, img.interior, img.main],
    description: "A calm, light-filled one bedroom in a full-service Chelsea building. The living room fits a proper sofa and a desk, the kitchen is fully stocked, and the bedroom has blackout curtains and a queen bed.\n\nThe A/C/E and 1 trains are a few minutes away, and the neighborhood has everything from groceries to late-night coffee.",
    amenities: ["Wi‑Fi", "Air conditioning", "Fully equipped kitchen", "Dishwasher", "Dedicated workspace", "Doorman", "Gym", "Towels & linens provided"],
    updatedAt: ago(24 * 3),
  },
  {
    id: "west-village-studio",
    title: "Charming Studio on a Quiet West Village Street",
    slug: "west-village-studio",
    neighborhood: "West Village",
    borough: "Manhattan",
    beds: 0, baths: 1, sqft: 450, price: 4300,
    availableFrom: "2026-12-05",
    status: "published", featured: false, childrenAllowed: false,
    ...defaultTerms({ beds: 0, price: 4300 }),
    maxGuests: 2, minGuestAge: 25,
    specialInstructions: "Adults only. Quiet hours after 9 PM; the building is a historic walk-up with thin walls.",
    address: "Bank St, New York, NY", lat: 40.7359, lng: -74.0036,
    highlights: ["Tree-lined street", "Exposed brick", "Walk to Hudson River Park"],
    images: [img.interior, img.hood, img.main, img.work],
    description: "A characterful studio with exposed brick, high ceilings and a real window seat. Designed for one or two adults who want the West Village on their doorstep.\n\nIt is a third-floor walk-up, so best for guests comfortable with stairs.",
    amenities: ["Wi‑Fi", "Air conditioning", "Fully equipped kitchen", "Dedicated workspace", "Towels & linens provided"],
    updatedAt: ago(24 * 5),
  },
  {
    id: "harlem-2br-brownstone",
    title: "Sunny 2 Bedroom in a Harlem Brownstone",
    slug: "harlem-2br-brownstone",
    neighborhood: "Harlem",
    borough: "Manhattan",
    beds: 2, baths: 1, sqft: 950, price: 4600,
    availableFrom: "2026-11-10",
    status: "published", featured: false, childrenAllowed: true,
    ...defaultTerms({ beds: 2, price: 4600 }),
    maxGuests: 5, securityDeposit: 4600,
    specialInstructions: "Pets considered on request (one dog under 30 lbs). Please tell us before you book.",
    address: "W 121st St, New York, NY", lat: 40.8049, lng: -73.9475,
    highlights: ["Full floor of a classic brownstone", "Private backyard access", "Near the 2/3 and A/B/C/D"],
    images: [img.feature, img.living, img.interior, img.skyline],
    description: "The parlor-level floor of a restored brownstone: two real bedrooms, original moldings, and a big eat-in kitchen. Families and small teams love the space and the garden.\n\nMarcus Garvey Park and the 125th St corridor are a short walk away.",
    amenities: ["Wi‑Fi", "Air conditioning", "Fully equipped kitchen", "Dishwasher", "Washer/dryer in unit", "Pets allowed", "Towels & linens provided"],
    updatedAt: ago(24 * 2),
  },
];

const extraListings: Listing[] = [
];

/** Demo homes get their tagged rooms (and sample bedroom photo) from lib/sample-rooms.json. */
function withRooms(l: Listing): Listing {
  const s = (sampleRooms as Record<string, { images: string[]; rooms: Room[] } | undefined>)[l.slug];
  return s ? { ...l, images: s.images, rooms: s.rooms } : l;
}

const bookings: Booking[] = [
  { id: "bk_1001", guestName: "Priya Raman", email: "priya.raman@example.com", phone: "+1 415 555 0132", listingId: "bright-and-sunny-2-bedroom-2-bath-unit", checkIn: "2026-11-15", checkOut: "2027-01-15", adults: 2, children: 1, status: "new", message: "Relocating for work at a hospital nearby. Would love a flexible move-in if possible.", notes: "", createdAt: ago(3) },
  { id: "bk_1002", guestName: "Tom Becker", email: "tbecker@example.com", phone: "+44 7700 900123", listingId: "newly-renovated-2-bedroom-apartment-in-lower-east-side", checkIn: "2026-11-02", checkOut: "2026-12-05", adults: 2, children: 0, status: "new", message: "Two colleagues, visiting for a project.", notes: "", createdAt: ago(7) },
  { id: "bk_1004", guestName: "Lucas Ferreira", email: "lucas.f@example.com", phone: "+55 11 99999 0101", listingId: "2-bed-1bath-furnished-apartment-in-midtown-west", checkIn: "2026-11-03", checkOut: "2026-12-10", adults: 2, children: 0, status: "confirmed", message: "", notes: "Deposit received. Keys via lockbox.", createdAt: ago(24 * 4) },
  { id: "bk_1008", guestName: "Marcus Webb", email: "marcus.webb@example.com", phone: "+1 917 555 0166", listingId: "sophisticated-2br-furnished-apartment-in-ues", checkIn: "2026-11-09", checkOut: "2026-12-12", adults: 2, children: 0, status: "cancelled", message: "", notes: "Guest cancelled — job start date moved.", createdAt: ago(24 * 10) },
];

const inquiries: Inquiry[] = [
  { id: "in_2001", type: "corporate", name: "Rachel Stein", email: "rstein@brightpath.example", company: "BrightPath Consulting", message: "We have 6 consultants arriving in January for a 3-month engagement. Looking for 3 two-bedrooms near Midtown.", status: "new", createdAt: ago(2) },
  { id: "in_2002", type: "contact", name: "Daniel Kim", email: "daniel.kim@example.com", message: "Do you allow dogs in the Williamsburg loft? Ours is 20 lbs.", status: "new", createdAt: ago(9) },
  { id: "in_2003", type: "relocation", name: "Sofia Marino", email: "sofia.m@example.com", company: "Lumen Health", message: "Our new hire arrives Dec 1. Need a move-in-ready one-bedroom near Upper East Side hospitals.", status: "in-progress", createdAt: ago(26) },
  { id: "in_2004", type: "contact", name: "Jordan Bell", email: "jbell@example.com", message: "Can I extend my stay by two weeks? Currently in the Midtown West unit.", status: "in-progress", createdAt: ago(50) },
  { id: "in_2005", type: "newsletter", name: "—", email: "newsletter.fan@example.com", message: "Subscribed from the footer form.", status: "resolved", createdAt: ago(72) },
  { id: "in_2006", type: "contact", name: "Mei Tanaka", email: "mei.tanaka@example.com", message: "Thanks for the quick reply — all set!", status: "resolved", createdAt: ago(24 * 5) },
];

const hosts: HostApplication[] = [
  { id: "ho_3004", name: "Linda Shaw", email: "linda.shaw@example.com", phone: "+1 212 555 0155", address: "310 E 86th St, New York, NY", borough: "Manhattan", beds: 0, expectedRent: 2700, message: "Studio, no photos yet.", status: "rejected", createdAt: ago(24 * 15) },
];

const reviews: Review[] = [
  ...siteReviews.map<Review>((r, i) => ({
    id: `rv_${4001 + i}`,
    name: r.name,
    stay: r.role,
    rating: 5,
    text: r.text,
    status: "published",
    createdAt: `${r.date}T12:00:00.000Z`,
  })),
];

const posts: Post[] = sitePosts.map((p, i) => ({
  id: `po_${5001 + i}`,
  slug: p.slug,
  title: p.title,
  excerpt: p.excerpt,
  category: p.category,
  body: p.body.join("\n\n"),
  image: p.image,
  status: "published",
  date: p.date,
}));
posts.push({
  id: "po_5099",
  slug: "winter-in-nyc-furnished-rentals",
  title: "Winter in NYC: what to know before a long stay",
  excerpt: "Heating, packing, and the neighborhoods that feel best in January.",
  category: "Guides",
  body: "Draft — outline in progress.",
  image: "/images/blog/blog1.jpg",
  status: "draft",
  date: "2026-11-01",
});

export const seedDB: DB = {
  listings: [...siteListings, ...[...demoListings, ...extraListings].map(withRooms)],
  bookings,
  inquiries,
  hosts,
  reviews,
  posts,
  settings: {
    siteName: "Nestly",
    supportEmail: "hello@nestly.nyc",
    phone: "+1 (570) 514-4491",
    minStayDays: 30,
    bookingsOpen: true,
    notifyBookings: true,
    notifyInquiries: true,
    notifyHosts: false,
  },
};
