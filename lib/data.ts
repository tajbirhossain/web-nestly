// Content ported from the WordPress build (dev.nestly.nyc).

import type { Room } from "./rooms";
import sampleRooms from "./sample-rooms.json";

const S = "/images/stock";

// Nestly covers Manhattan only.
export type Borough = "Manhattan";
export const boroughs: Borough[] = ["Manhattan"];

export type Apartment = {
  slug: string;
  title: string;
  address?: string;
  neighborhood: string;
  borough: Borough;
  beds: number; // 0 = studio
  baths: number;
  sqft: number;
  price: number; // base price per month
  /** Optional per-month overrides of the base price, keyed "YYYY-MM". */
  monthlyPrices?: Record<string, number>;
  lat: number;
  lng: number;
  availableFrom: string; // ISO date
  images: string[];
  about: string[];
  highlights?: string[];
  amenities: string[];
  /** Spaces, sleeping arrangements and the photos tagged to each (see lib/rooms.ts). */
  rooms?: Room[];
  featured?: boolean;
  /** Hosts can block children. Undefined means children are welcome. */
  childrenAllowed?: boolean;
  /** Per-listing fees and house rules. Anything omitted falls back to defaultTerms(). */
  terms?: Partial<Terms>;
};

/**
 * Id of a cancellation policy: a standard one ("flexible", "moderate", "strict") or a
 * special policy the admin created ("cp_…"). See lib/cancellation.ts.
 */
export type Cancellation = string;

/** Fees, occupancy and house rules shown on a listing and used when booking. */
export type Terms = {
  cleaningFee: number; // one-time, charged with the first month
  securityDeposit: number; // refundable, held until move-out
  utilitiesIncluded: boolean;
  maxGuests: number;
  minGuestAge: number; // minimum age of the primary guest
  smokingAllowed: boolean;
  partiesAllowed: boolean;
  checkInTime: string;
  checkOutTime: string;
  cancellation: Cancellation;
  specialInstructions: string;
};

/** Sensible starting terms for a home; sample data and new admin listings both begin here. */
export const defaultTerms = (a: { beds: number; price: number }): Terms => ({
  cleaningFee: [150, 200, 275][a.beds] ?? 350,
  securityDeposit: a.price,
  utilitiesIncluded: true,
  maxGuests: Math.max(2, a.beds * 2),
  minGuestAge: 18,
  smokingAllowed: false,
  partiesAllowed: false,
  checkInTime: "3:00 PM",
  checkOutTime: "11:00 AM",
  cancellation: "moderate",
  specialInstructions: "",
});

export const termsOf = (a: Pick<Apartment, "beds" | "price" | "terms">): Terms => ({ ...defaultTerms(a), ...a.terms });

/** Amenities that can be filtered on. The full grouped catalog (and icons) lives in lib/amenities.ts. */
export { featureFilters } from "@/lib/amenities";

// SAMPLE LISTINGS — the client confirmed these are placeholders (based on the WP
// dev site). Replace with a CMS/API feed before launch.
const IMG = {
  living: `${S}/nyc-apartment-living.jpg`,
  interior: `${S}/furnished-interior.jpg`,
  work: `${S}/modern-workspace.jpg`,
  skyline: `${S}/nyc-skyline-apt.jpg`,
  hood: `${S}/nyc-neighborhood.jpg`,
  main: `${S}/apartment-main.jpg`,
  feature: `${S}/feature-img.jpg`,
};

const fillPhotos = (imgs: string[]) => [...imgs, ...Object.values(IMG).filter((i) => !imgs.includes(i))].slice(0, 5);

const listings: Apartment[] = [
  {
    slug: "bright-and-sunny-2-bedroom-2-bath-unit",
    title: "Bright and Sunny 2 Bedroom 2 Bath Unit",
    neighborhood: "Upper East Side",
    borough: "Manhattan",
    beds: 2,
    baths: 2,
    sqft: 1150,
    price: 7950,
    lat: 40.7736,
    lng: -73.9566,
    availableFrom: "2026-11-15",
    images: [IMG.living, IMG.interior, IMG.work, IMG.skyline, IMG.feature],
    about: [
      "The building offers everything the sophisticated New Yorker could hope for in a luxury rental. A great selection of pet friendly upscale apartment rentals and a variety of unique floor plans meet your needs, and lavish amenities provide an oasis of convenience in your busy life.",
      "Residents are surrounded by breathtaking panoramic views of the city's vibrant skyline with access to 24-hour concierge services. Amenities include a health and fitness center with a private BBQ terrace, an indoor swimming pool, a rooftop sun terrace and a private entertainment lounge.",
    ],
    highlights: [
      "Oversized windows for maximum light and unprecedented views",
      "Gourmet granite kitchens with microwaves and self-cleaning ovens",
      "Ceramic tile baths with marble vanities and tri-view mirrors",
      "Walk-in and customized closets",
    ],
    amenities: ["Wi‑Fi", "Air conditioning", "Fully equipped kitchen", "Washer/dryer in unit", "Dishwasher", "Pets allowed", "Doorman", "Gym", "Towels & linens provided", "Live TV", "Iron", "Bathtub"],
    featured: true,
  },
  {
    slug: "newly-renovated-2-bedroom-apartment-in-lower-east-side",
    title: "Newly Renovated 2 Bedroom Apartment in Lower East Side",
    neighborhood: "Lower East Side",
    borough: "Manhattan",
    beds: 2,
    baths: 2,
    sqft: 950,
    price: 5500,
    lat: 40.7157,
    lng: -73.9863,
    availableFrom: "2026-11-02",
    images: [IMG.main, IMG.interior, IMG.hood, IMG.work],
    about: [
      "This renovated two bedroom, two bath apartment in the Lower East Side is fully furnished with everything you could need during your stay in NYC. It is steps away from an abundance of amazing cafés, great restaurants, and local shops.",
    ],
    amenities: ["Wi‑Fi", "Air conditioning", "Fully equipped kitchen", "Dishwasher", "Towels & linens provided"],
    featured: true,
  },
  {
    slug: "sophisticated-2br-furnished-apartment-in-ues",
    title: "Sophisticated 2BR Furnished Apartment in UES",
    address: "East 92nd St",
    neighborhood: "Upper East Side",
    borough: "Manhattan",
    beds: 2,
    baths: 1,
    sqft: 880,
    price: 6000,
    lat: 40.7816,
    lng: -73.9502,
    availableFrom: "2026-11-09",
    images: [IMG.interior, IMG.living, IMG.main, IMG.skyline, IMG.work],
    about: [
      "A sophisticated, fully furnished two bedroom on the Upper East Side, set up for a comfortable month-plus stay with a full kitchen, linens and everything you need from day one.",
    ],
    amenities: ["Wi‑Fi", "Air conditioning", "Fully equipped kitchen", "Towels & linens provided", "Heating", "Iron", "Hair dryer", "Refrigerator", "Wide screen TV"],
    featured: true,
    terms: { securityDeposit: 3000, specialInstructions: "Doorman building — guests show ID at the front desk. Move-ins by appointment, weekdays 9 AM–5 PM." },
  },
  {
    slug: "2-bed-1bath-furnished-apartment-in-midtown-west",
    title: "2 Bed 1 Bath Furnished Apartment in Midtown West",
    address: "Ninth Ave",
    neighborhood: "Midtown",
    borough: "Manhattan",
    beds: 2,
    baths: 1,
    sqft: 820,
    price: 5500,
    lat: 40.7587,
    lng: -73.9973,
    availableFrom: "2026-11-03",
    images: [IMG.work, IMG.skyline, IMG.interior, IMG.living],
    about: [
      "Experience comfortable Manhattan living in this charming 2-bedroom, 1-bathroom apartment in the heart of Midtown West, near Hudson Yards. Situated in a classic New York City pre-war building, it offers a welcoming living space, a functional kitchen and a convenient layout — an excellent choice for professionals, couples, roommates, or anyone looking to experience city living.",
      "The prime location provides easy access to Times Square, Hudson Yards, Penn Station, and some of Manhattan's best restaurants, cafés, shopping, and entertainment.",
    ],
    highlights: [
      "2 bedrooms and 1 bathroom",
      "Comfortable living and dining area",
      "Functional kitchen",
      "Classic Manhattan pre-war building",
      "Convenient access to public transportation",
    ],
    amenities: ["Wi‑Fi", "Air conditioning", "Fully equipped kitchen", "Dedicated workspace", "Towels & linens provided"],
  },
];

// Sample homes carry tagged rooms (lib/sample-rooms.json, shared with the db migration script).
const sampleSpaces = sampleRooms as Record<string, { images: string[]; rooms: Room[] } | undefined>;
export const apartments: Apartment[] = listings.map((a) => {
  const s = sampleSpaces[a.slug];
  return { ...a, images: s?.images ?? fillPhotos(a.images), rooms: s?.rooms };
});

/** Neighborhoods that currently have at least one listing, for filters. */
export const listedAreas = [...new Set(apartments.map((a) => a.neighborhood))];

/** Max guests: the listing's own limit, defaulting to 2 per bedroom (min 2) since the WP ACF field is not in the export. */
export const capacity = (a: Apartment) => termsOf(a).maxGuests;

export const allowsChildren = (a: Pick<Apartment, "childrenAllowed">) => a.childrenAllowed !== false;
export const getApartment = (slug: string) => apartments.find((a) => a.slug === slug);
export const bedLabel = (b: number) => (b === 0 ? "Studio" : `${b} Bed${b > 1 ? "s" : ""}`);
export const money = (n: number) => `$${n.toLocaleString("en-US")}`;

export const neighborhoods = [
  { name: "Upper East Side", borough: "Manhattan", blurb: "Quiet streets, classic living, near the park.", image: `${S}/nyc-apartment-living.jpg` },
  { name: "Upper West Side", borough: "Manhattan", blurb: "Residential calm with easy transit.", image: `${S}/nyc-neighborhood.jpg` },
  { name: "Midtown", borough: "Manhattan", blurb: "Central for workdays and late nights.", image: `${S}/nyc-skyline-apt.jpg` },
  { name: "Lower East Side", borough: "Manhattan", blurb: "Energy, restaurants, and downtown access.", image: `${S}/apartment-main.jpg` },
  { name: "Gramercy / Murray Hill", borough: "Manhattan", blurb: "Polished and walkable.", image: `${S}/furnished-interior.jpg` },
  { name: "Village", borough: "Manhattan", blurb: "West & East Village character.", image: `${S}/modern-workspace.jpg` },
];

export const features = [
  { title: "Effortless booking", text: "Request a stay and we confirm availability with you directly.", icon: "/images/3d/calendar.png" },
  { title: "Wi‑Fi included", text: "Work-ready internet and a dedicated space to focus.", icon: "/images/3d/wifi.png" },
  { title: "Curated interiors", text: "Professionally furnished and cleaned before you arrive.", icon: "/images/3d/couch.png" },
  { title: "Neighborhood access", text: "Live where New York actually happens — not a hotel corridor.", icon: "/images/3d/map.png" },
];

export const steps = [
  { n: "01", title: "Search", text: "Filter by neighborhood, size, and dates across Nestly homes." },
  { n: "02", title: "Request", text: "Submit a booking request for a stay of 30 days or more." },
  { n: "03", title: "We confirm", text: "Our team contacts you to finalize details and availability." },
  { n: "04", title: "Move in", text: "Arrive to a furnished, cleaned apartment ready for living." },
];

export const faqs = [
  { q: "What is the minimum stay?", a: "Nestly stays are a minimum of 30 days." },
  { q: "How does booking work?", a: "Submit a request to book. Our team reviews availability and contacts you to confirm — there is no instant online payment checkout yet." },
  { q: "Are utilities included?", a: "Most Nestly apartments include utilities and high-speed Wi‑Fi. We'll confirm details when we follow up on your request." },
  { q: "How do I become a host?", a: "Apply on the Become a Host page. We review applications manually before you can list." },
  { q: "Can I leave a review?", a: "Yes. Share feedback on our Reviews page and on individual apartments." },
  { q: "Do you offer corporate housing?", a: "Yes — share headcount, dates, and preferred neighborhoods and we'll put together options for your team." },
];

export const logos = [
  { name: "Google", src: "/images/logos/google-logo.svg" },
  { name: "Goldman Sachs", src: "/images/logos/goldman-logo.svg" },
  { name: "EY", src: "/images/logos/ey-logo.svg" },
  { name: "BCG", src: "/images/logos/bcg-logo.svg" },
  { name: "Tesla", src: "/images/logos/tesla-logo.svg" },
  { name: "Uber", src: "/images/logos/uber-logo.svg" },
];

// Real reviews of NYC Holiday Rentals (the same business), copied word for word from
// https://www.trustpilot.com/review/nycholidayrentals.com
export const reviews = [
  { name: "Michael", role: "NYC Holiday Rentals guest, via Trustpilot", date: "2024-06-29", text: "So much more than I could have asked for! The staff was excellent, and the rooms were clean as could be. Washer and dryer were a big plus along with the other amenities. 10/10 would stay again!" },
  { name: "Ben Dewald", role: "NYC Holiday Rentals guest, via Trustpilot", date: "2024-06-10", text: "My stay at NYC Holiday Rentals was great! Rooms were spacious, clean, and well lit during the day. The location was also perfect! Didn't have to use a cab once. Explored Manhattan during the day and found a lot of great bars and restaurants nearby. Would definitely recommend!" },
  { name: "Shane Pesanka", role: "NYC Holiday Rentals guest, via Trustpilot", date: "2024-06-07", text: "If you are looking to get the best experience out your New York City trip, then I would highly recommend this company. The apartments are very comfortable and give you the feeling of being home. And there is no shortage of restaurants, bars, and things to do nearby. Everything is pretty much in walking distance!" },
  { name: "Renata Muzis", role: "NYC Holiday Rentals guest, via Trustpilot", date: "2024-06-07", text: "Great stay! Highly recommend" },
  { name: "María Fernanda Aristizábal", role: "NYC Holiday Rentals guest, via Trustpilot", date: "2024-06-06", text: "I booked an apartment with this company, everything was excellent since the first moment we were interested in rent a porperty with them.\n\nAll in the apartment was great, beautiful and comfortable. The people that helped us with the check in and all request was really helpfull and nice.\n\nThe options of properties they have are really good." },
  { name: "Delmari Marcano", role: "NYC Holiday Rentals guest, via Trustpilot", date: "2024-06-06", text: "I loved the experience and the service with this company, I totally recommend it. Thank you!" },
];

export const lifestyles = [
  { kicker: "Live with Nestly", title: "Year-round comfort, curated for you", text: "Enjoy the stability of a beautifully furnished home with flexible annual leasing options that fit your life.", image: "/images/blog/blog1.jpg", href: "/apartments" },
  { kicker: "Nestly for business", title: "Work seamlessly, stay effortlessly", text: "Premium corporate housing equipped with high-speed setups and spaces designed to maximize your productivity.", image: "/images/blog/blog2.jpg", href: "/corporate" },
  { kicker: "Nestly executive", title: "Relocate without the friction", text: "Move-in-ready premium suites featuring custom executive workspaces and seamless utility integration from day one.", image: "/images/blog/blog3.jpg", href: "/relocation" },
];

export const hostSteps = [
  { title: "List Your Space", text: "It's quick and easy", icon: "/images/3d/house.png" },
  { title: "Welcome Guests", text: "Provide great stays", icon: "/images/3d/handshake.png" },
  { title: "Earn More", text: "Maximize your income", icon: "/images/3d/money.png" },
];

export const posts = [
  {
    slug: "how-to-choose-30-day-furnished-stay-nyc",
    title: "How to choose a 30+ day furnished stay in NYC",
    excerpt: "Plan your housing like a project, not a weekend trip — neighborhood, inclusions, and how booking works.",
    image: "/images/blog/blog1.jpg",
    date: "2026-09-24",
    category: "Guides",
    body: [
      "New York rewards people who plan their housing like a project, not a weekend trip. If you need a place for 30 days or longer, a Nestly furnished apartment is built for that rhythm — utilities on, kitchen stocked for real cooking, and a host team that confirms every stay personally.",
      "## Start with neighborhood fit",
      "Upper East Side for quieter residential blocks, Lower Manhattan for walkable downtown energy, or ask us about Upper West Side options as inventory grows. Match commute, parks, and grocery access to how you actually live.",
      "## Ask about what's included",
      "Most Nestly homes include utilities and high-speed Wi‑Fi. Confirm beds, desks, and laundry before you request to book so there are no surprises on move-in day.",
      "## Request to book — we confirm",
      "There is no instant checkout. Submit dates and guests, and Nestly follows up to lock availability. That human step is intentional for month-plus stays.",
    ],
  },
  {
    slug: "ues-vs-lower-manhattan-extended-stay",
    title: "Upper East Side vs Lower Manhattan for an extended stay",
    excerpt: "Both neighborhoods work beautifully — the right pick depends on pace and proximity.",
    image: "/images/blog/blog2.jpg",
    date: "2026-09-24",
    category: "Neighborhoods",
    body: [
      "Both neighborhoods work beautifully for a Nestly stay — the right pick depends on pace and proximity.",
      "## Upper East Side",
      "Tree-lined streets, museum culture, and a calmer evening rhythm. Ideal if you want residential comfort with easy access to Midtown.",
      "## Lower Manhattan / Lower East Side",
      "Dense restaurants, nightlife, and transit. Better if your days are downtown meetings or you want the city humming outside your door.",
      "## How Nestly helps",
      "Browse live listings on Apartments, then request to book with your move-in and move-out dates (30+ days). We'll confirm the apartment that fits.",
    ],
  },
  {
    slug: "corporate-housing-without-hotel-fatigue",
    title: "Corporate housing without the hotel fatigue",
    excerpt: "Hotels are built for nights. Nestly is built for months.",
    image: "/images/blog/blog3.jpg",
    date: "2026-09-24",
    category: "Corporate",
    body: [
      "Hotels are built for nights. Nestly is built for months — space to work, cook, and decompress after long assignment days.",
      "## What corporate guests get",
      "Move-in ready furnishings. Reliable Wi‑Fi for remote work. Neighborhood living instead of a lobby loop. A single Nestly contact for booking confirmation.",
      "## Next step",
      "Share dates and headcount on our Corporate page or Contact form. We'll recommend apartments that match your brief.",
    ],
  },
];

/** "Where" picker options: Manhattan neighborhoods, with how many homes are live in each. */
export const areaOptions: { value: string; label: string; hint?: string }[] = [
  { value: "", label: "Anywhere in Manhattan", hint: `${apartments.length} homes` },
  ...[...new Set([...neighborhoods.map((n) => n.name), ...listedAreas])].map((name) => {
    const count = apartments.filter((a) => a.neighborhood === name).length;
    return { value: name, label: name, hint: count ? `${count} home${count > 1 ? "s" : ""}` : "Coming soon" };
  }),
];

/** Price bounds (rounded to $500) and listing prices, for the budget slider and its histogram. */
export const PRICE_STEP = 500;
export const PRICE_MIN = Math.floor(Math.min(...apartments.map((a) => a.price)) / PRICE_STEP) * PRICE_STEP;
export const PRICE_MAX = Math.ceil(Math.max(...apartments.map((a) => a.price)) / PRICE_STEP) * PRICE_STEP;
export const listingPrices = apartments.map((a) => a.price);
