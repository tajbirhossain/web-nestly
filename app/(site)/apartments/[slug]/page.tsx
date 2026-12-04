import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import AmenitiesList from "@/components/AmenitiesList";
import ApartmentCard from "@/components/ApartmentCard";
import BookingCard from "@/components/BookingCard";
import ExpandableText from "@/components/ExpandableText";
import Gallery from "@/components/Gallery";
import ListingActions from "@/components/ListingActions";
import MapView from "@/components/MapView";
import SectionNav from "@/components/SectionNav";
import { SqftIcon } from "@/components/ui/icons";
import { allowsChildren, apartments as sampleHomes, termsOf, money, bedLabel, features } from "@/lib/data";
import { bedSummary, photoTour, sleepingRooms } from "@/lib/rooms";
import { paragraphs, resolvePolicy } from "@/lib/cancellation";
import { buildNeighborhoods } from "@/lib/catalog";
import ReviewForm from "@/components/ReviewForm";
import { getBookedRanges } from "@/lib/availability";
import { getApartment, getApartments } from "@/lib/listings";
import { getReviews } from "@/lib/reviews";
import { getSettings } from "@/lib/settings";

// Pre-render the sample homes; anything added in the admin renders on first request.
export function generateStaticParams() {
  return sampleHomes.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/apartments/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const apt = await getApartment(slug);
  return apt
    ? { title: apt.title, description: apt.about[0], openGraph: { title: apt.title, description: apt.about[0], images: apt.images.slice(0, 1) } }
    : {};
}

const nav = [
  { id: "photos", label: "Photos" },
  { id: "about", label: "About this home" },
  { id: "sleep", label: "Where you'll sleep" },
  { id: "offers", label: "What this home offers" },
  { id: "neighborhood", label: "Neighborhood" },
  { id: "reviews", label: "Reviews" },
  { id: "similar", label: "Similar homes" },
  { id: "rules", label: "Booking & stay rules" },
  { id: "cancellation", label: "Cancellation" },
];

const h2 = "text-[26px] leading-tight";
const section = "scroll-mt-36 border-b border-line py-10 last:border-0";

// Reading `params` must happen inside <Suspense> so the shared App Shell isn't tied to one URL.
export default function ApartmentPage({ params }: PageProps<"/apartments/[slug]">) {
  return (
    <Suspense fallback={<ApartmentSkeleton />}>
      <Apartment params={params} />
    </Suspense>
  );
}

const BedIcon = () => (
  <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 18v-6.5A2.5 2.5 0 0 1 5.5 9h13a2.5 2.5 0 0 1 2.5 2.5V18M3 15h18M3 18v2M21 18v2" />
    <path d="M6 9V6.5A1.5 1.5 0 0 1 7.5 5h9A1.5 1.5 0 0 1 18 6.5V9M8 9V8h3v1M13 9V8h3v1" />
  </svg>
);

function ApartmentSkeleton() {
  return (
    <div aria-hidden className="container-n animate-pulse pb-20 pt-[104px]">
      <div className="h-4 w-40 rounded bg-soft" />
      <div className="mt-4 h-10 w-2/3 rounded-xl bg-soft" />
      <div className="mt-8 h-[300px] rounded-3xl bg-soft md:h-[440px]" />
    </div>
  );
}

async function Apartment({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const apt = await getApartment(slug);
  if (!apt) notFound();

  const [blocked, { bookingsOpen, cancellationPolicies }, allReviews] = await Promise.all([getBookedRanges(apt.slug), getSettings(), getReviews()]);
  const reviews = allReviews.filter((r) => r.listingSlug === apt.slug);
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const similar = (await getApartments()).filter((a) => a.slug !== apt.slug).slice(0, 3);
  const terms = termsOf(apt);
  const policy = resolvePolicy(terms.cancellation, cancellationPolicies);
  const hood = buildNeighborhoods(await getApartments()).find((n) => n.name === apt.neighborhood);
  const sleeping = sleepingRooms(apt.rooms);
  const sections = sleeping.length ? nav : nav.filter((n) => n.id !== "sleep");

  return (
    <div className="pt-[72px]">
      <div id="photos" className="container-n pb-8 pt-8">
        <Link href={`/apartments?area=${encodeURIComponent(apt.borough)}`} className="text-sm text-muted underline underline-offset-4 hover:text-ink">
          {apt.neighborhood}, {apt.borough}
        </Link>
        <h1 className="mt-2 text-[clamp(28px,4vw,40px)] leading-[1.1]">{apt.title}</h1>
        <div className="mb-5 mt-3 flex flex-wrap items-center justify-between gap-3">
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] text-muted">
            <li>{bedLabel(apt.beds)}</li>
            <li aria-hidden>·</li>
            <li>{apt.baths} Bath{apt.baths > 1 ? "s" : ""}</li>
            <li aria-hidden>·</li>
            <li className="flex items-center gap-1.5"><SqftIcon />{apt.sqft.toLocaleString()} ft²</li>
            {reviews.length > 0 && (
              <>
                <li aria-hidden>·</li>
                <li><a href="#reviews" className="hover:text-ink"><span className="text-amber-400">★</span> {avg.toFixed(1)} ({reviews.length} review{reviews.length > 1 ? "s" : ""})</a></li>
              </>
            )}
            {apt.address && (<><li aria-hidden>·</li><li>{apt.address}</li></>)}
          </ul>
          <ListingActions slug={apt.slug} title={apt.title} />
        </div>
        <Gallery images={apt.images} title={apt.title} tour={photoTour(apt.images, apt.rooms)} />
      </div>

      <SectionNav items={sections} />

      <div className="container-n grid gap-12 pb-20 lg:grid-cols-[1fr_380px]">
        <div>
          <section className="scroll-mt-36 border-b border-line py-8">
            <div className="flex gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-tint font-serif text-lg text-brand">N</span>
              <div>
                <p className="font-medium">Managed by Nestly</p>
                <p className="mt-1 text-[15px] leading-relaxed text-muted">
                  From booking through move-out, we&apos;ve got you covered — personal confirmation of your stay and 24/7 app support.
                </p>
              </div>
            </div>
          </section>

          <section id="about" className={section}>
            <h2 className={`${h2} mb-5`}>About this home</h2>
            <ExpandableText paragraphs={apt.about} />
            {apt.highlights && (
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {apt.highlights.map((h) => (
                  <li key={h} className="flex gap-3 text-[15px] text-muted"><span aria-hidden className="text-brand">✓</span>{h}</li>
                ))}
              </ul>
            )}
          </section>

          {sleeping.length > 0 && (
            <section id="sleep" className={section}>
              <h2 className={`${h2} mb-6`}>Where you&apos;ll sleep</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                {sleeping.map((r) => (
                  <div key={r.id}>
                    <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-soft">
                      {r.photos[0] ? (
                        <Image src={r.photos[0]} alt={`${r.name}: ${bedSummary(r.beds)}`} fill sizes="(min-width:640px) 25vw, 100vw" className="object-cover" />
                      ) : (
                        <span className="flex h-full items-center justify-center text-ink/30" aria-hidden><BedIcon /></span>
                      )}
                    </div>
                    <p className="mt-3 font-medium">{r.name}</p>
                    <p className="text-sm text-muted">{bedSummary(r.beds)}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section id="offers" className={section}>
            <h2 className={`${h2} mb-5`}>What this home offers</h2>
            <AmenitiesList items={apt.amenities} />
            <div className="mt-8 overflow-hidden rounded-3xl bg-gradient-to-br from-[#f1f1ff] to-[#f8f8ff] p-7">
              <p className="font-serif text-xl text-[#4b4b8f]">Your stay with Nestly</p>
              <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">
                Our homes come fully furnished and move-in ready, with a fully equipped kitchen, fast Wi‑Fi, and utilities set up. Professionally cleaned before you arrive, with fresh linens and 24/7 app support.
              </p>
              <ul className="mt-5 flex flex-wrap gap-6">
                {features.map((f) => (
                  <li key={f.title} className="flex items-center gap-2 text-sm text-[#4b4b8f]">
                    <Image src={f.icon} alt="" width={36} height={36} className="h-9 w-9 object-contain" />
                    {f.title}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section id="neighborhood" className={section}>
            <h2 className={`${h2} mb-2`}>About the neighborhood</h2>
            <p className="mb-5 text-[15px] text-muted">
              <strong className="font-medium text-ink">{apt.neighborhood}, {apt.borough}.</strong> {hood?.blurb}
            </p>
            <div className="h-[320px] overflow-hidden rounded-3xl border border-line">
              <MapView pins={[{ slug: apt.slug, title: apt.title, price: apt.price, lat: apt.lat, lng: apt.lng }]} activeSlug={apt.slug} zoom={15} interactive={false} className="h-full w-full" />
            </div>
            <p className="mt-2 text-xs text-muted">Approximate location. The exact address is shared when your stay is confirmed.</p>
          </section>

          <section id="reviews" className={section}>
            <h2 className={`${h2} mb-2`}>Guest reviews</h2>
            {reviews.length ? (
              <>
                <p className="mb-6 flex items-center gap-2 text-[15px] text-muted">
                  <span className="text-amber-400" aria-hidden>★</span>
                  <strong className="font-medium text-ink">{avg.toFixed(1)}</strong> · {reviews.length} review{reviews.length > 1 ? "s" : ""}
                </p>
                <ul className="mb-8 grid gap-4 sm:grid-cols-2">
                  {reviews.map((r, i) => (
                    <li key={i} className="rounded-2xl border border-line p-5">
                      <div role="img" aria-label={`${r.rating} out of 5 stars`} className="text-amber-400">{"★".repeat(r.rating)}<span className="text-line">{"★".repeat(5 - r.rating)}</span></div>
                      <p className="mt-2 text-[15px] leading-relaxed text-muted">&ldquo;{r.text}&rdquo;</p>
                      <p className="mt-3 text-sm"><strong className="font-medium">{r.name}</strong>{r.verified && <span className="ml-2 rounded-full bg-brand-tint px-2 py-0.5 text-xs font-medium text-brand">Verified stay</span>}</p>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mb-6 text-[15px] text-muted">No reviews for this home yet. Stayed here? Be the first to share your experience.</p>
            )}
            <ReviewForm homes={[{ slug: apt.slug, title: apt.title }]} fixedSlug={apt.slug} />
          </section>

          <section id="similar" className={section}>
            <h2 className={`${h2} mb-6`}>Similar homes</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              {similar.slice(0, 2).map((a) => (
                <ApartmentCard key={a.slug} apt={a} />
              ))}
            </div>
          </section>

          <section id="rules" className={section}>
            <h2 className={`${h2} mb-5`}>Booking &amp; stay rules</h2>
            {terms.specialInstructions && (
              <div className="mb-5 rounded-2xl border border-[#e3e3ff] bg-brand-tint p-5">
                <p className="font-medium text-brand">Special instructions from the host</p>
                <p className="mt-1 text-[15px] leading-relaxed">{terms.specialInstructions}</p>
              </div>
            )}
            <dl className="grid gap-5 sm:grid-cols-2">
              {[
                ["Minimum stay", "30 nights. Longer stays are welcome."],
                ["Fees & deposit", `One-time cleaning fee of ${money(terms.cleaningFee)}. Refundable security deposit of ${money(terms.securityDeposit)}, returned after move-out if there is no damage.`],
                ["Utilities", terms.utilitiesIncluded ? "Utilities and Wi‑Fi are included in the monthly rent." : "Utilities are not included in the rent. We confirm typical costs when we follow up."],
                ["Check-in & check-out", `Check-in from ${terms.checkInTime}. Check-out by ${terms.checkOutTime}.`],
                ["Guests", `Sleeps up to ${terms.maxGuests} guests. The primary guest must be ${terms.minGuestAge} or older.`],
                ["Children", allowsChildren(apt) ? "Children of all ages are welcome. Add them to your guest count when you request to book." : "This home is adults only — children are not allowed. Browse other homes if you are travelling with kids."],
                ["Smoking", terms.smokingAllowed ? "Smoking is allowed in designated areas." : "No smoking anywhere in the home."],
                ["Parties & events", terms.partiesAllowed ? "Small gatherings are fine. Please respect your neighbors." : "No parties or events."],
                ["How booking works", "Pick your dates and send a request. Nestly confirms availability personally — no instant checkout."],
              ].map(([t, d]) => (
                <div key={t} className="rounded-2xl border border-line p-5">
                  <dt className="font-medium">{t}</dt>
                  <dd className="mt-1 text-[15px] leading-relaxed text-muted">{d}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section id="cancellation" className={section}>
            <h2 className={`${h2} mb-5`}>Cancellation policy</h2>
            <div className="rounded-2xl border border-line p-6">
              <p className="inline-flex items-center rounded-full bg-brand-tint px-3 py-1 text-sm font-medium text-brand">{policy.name}</p>
              <p className="mt-3 text-[17px] leading-relaxed">{policy.summary}</p>
              {policy.details && (
                <div className="mt-4 space-y-3 border-t border-line pt-4 text-[15px] leading-relaxed text-muted">
                  {paragraphs(policy.details).map((p, i) => (
                    <p key={i} className="whitespace-pre-line">{p}</p>
                  ))}
                </div>
              )}
              <p className="mt-4 text-sm text-muted">
                The refundable security deposit is handled separately. The policy shown when you send your request is the one that applies to your stay.
              </p>
            </div>
          </section>
        </div>

        <aside className="pt-8 lg:sticky lg:top-40 lg:self-start">
          <BookingCard slug={apt.slug} title={apt.title} price={apt.price} monthlyPrices={apt.monthlyPrices} availableFrom={apt.availableFrom} childrenAllowed={allowsChildren(apt)} terms={terms} blocked={blocked} bookingsOpen={bookingsOpen} cancellation={{ name: policy.name, summary: policy.summary }} />
        </aside>
      </div>
    </div>
  );
}
