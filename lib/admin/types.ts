import type { Borough, Terms } from "@/lib/data";
import type { CancellationPolicy, PolicySnapshot } from "@/lib/cancellation";
import type { BookingQuote, MonthlyPrices } from "@/lib/pricing";
import type { Room } from "@/lib/rooms";

export type ListingStatus = "published" | "draft" | "archived";
export type Listing = {
  id: string;
  title: string;
  slug: string;
  neighborhood: string;
  borough: Borough;
  beds: number; // 0 = studio
  baths: number;
  sqft: number;
  price: number; // base price per month
  /** Optional per-month overrides of the base price, keyed "YYYY-MM" (year-specific). */
  monthlyPrices?: MonthlyPrices;
  availableFrom: string; // ISO date
  status: ListingStatus;
  featured: boolean;
  /** When false the public site hides this home from searches that include children. */
  childrenAllowed: boolean;
  /** Map position and extras carried over from the public site; optional for listings created in the admin. */
  address?: string;
  lat?: number;
  lng?: number;
  highlights?: string[];
  images: string[];
  /** Spaces with their beds and tagged photos. Absent only on listings saved before rooms existed. */
  rooms?: Room[];
  description: string;
  amenities: string[];
  updatedAt: string;
} & Terms; // fees, occupancy, house rules and special instructions

export type BookingStatus = "new" | "contacted" | "confirmed" | "declined" | "cancelled";
export type Booking = {
  id: string;
  guestName: string;
  email: string;
  phone: string;
  listingId: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  status: BookingStatus;
  message: string;
  notes: string;
  createdAt: string;
  /** Server-computed price at request time. Never set by the browser; absent on bookings made before quotes existed. */
  quote?: BookingQuote;
  /** The cancellation policy in force when the guest requested. Server-set; absent on older bookings. */
  cancellationPolicy?: PolicySnapshot;
};

export type InquiryType = "contact" | "corporate" | "relocation" | "newsletter";
export type InquiryStatus = "new" | "in-progress" | "resolved";
export type Inquiry = {
  id: string;
  type: InquiryType;
  name: string;
  email: string;
  company?: string;
  message: string;
  status: InquiryStatus;
  createdAt: string;
};

export type HostStatus = "pending" | "approved" | "rejected";
export type HostApplication = {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  borough: Borough;
  beds: number;
  expectedRent: number;
  message: string;
  status: HostStatus;
  createdAt: string;
};

export type ReviewStatus = "pending" | "published" | "hidden";
export type Review = {
  id: string;
  name: string;
  stay: string;
  rating: number;
  text: string;
  status: ReviewStatus;
  createdAt: string;
  /** Set for reviews written on the site: which home it is about, who wrote it (Google-verified), and if they had a confirmed stay. */
  listingSlug?: string;
  email?: string;
  verifiedStay?: boolean;
};

export type PostStatus = "published" | "draft";
export type Post = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  body: string;
  image: string;
  status: PostStatus;
  date: string;
};

export type Settings = {
  siteName: string;
  supportEmail: string;
  phone: string;
  minStayDays: number;
  bookingsOpen: boolean;
  notifyBookings: boolean;
  notifyInquiries: boolean;
  notifyHosts: boolean;
  /** Special cancellation policies written by the admin (the standard ones are built in). */
  cancellationPolicies?: CancellationPolicy[];
};

export type DB = {
  listings: Listing[];
  bookings: Booking[];
  inquiries: Inquiry[];
  hosts: HostApplication[];
  reviews: Review[];
  posts: Post[];
  settings: Settings;
};

export type CollectionKey = Exclude<keyof DB, "settings">;
