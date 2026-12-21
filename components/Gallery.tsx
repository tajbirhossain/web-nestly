"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { TourSection } from "@/lib/rooms";

// Pulsing backdrop that shows until the photo paints over it.
const loadingBg = "before:absolute before:inset-0 before:animate-pulse before:bg-line";

/**
 * Listing photos: a five-photo grid, a photo tour grouped by room ("View all photos"),
 * and a full-screen lightbox. `tour` comes from photoTour() in lib/rooms.ts.
 */
export default function Gallery({ images, title, tour }: { images: string[]; title: string; tour: TourSection[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [touring, setTouring] = useState(false);
  const [loaded, setLoaded] = useState<string | null>(null);

  const step = useCallback(
    (d: number) => setOpen((i) => (i === null ? i : (i + d + images.length) % images.length)),
    [images.length],
  );

  useEffect(() => {
    if (open === null && !touring) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Close the lightbox first, then the tour behind it.
        if (open !== null) setOpen(null);
        else setTouring(false);
      }
      if (open !== null && e.key === "ArrowRight") step(1);
      if (open !== null && e.key === "ArrowLeft") step(-1);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, touring, step]);

  const few = images.length < 3;
  const grouped = tour.length > 1;
  const roomOf = (src: string) => tour.find((s) => s.photos.includes(src) && s.id !== "more")?.title;

  return (
    <>
      <div className="relative grid h-[300px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-3xl md:h-[440px]">
        {images.slice(0, 5).map((src, i) => (
          <button
            key={src + i}
            type="button"
            onClick={() => setOpen(i)}
            aria-label={`Open photo ${i + 1} of ${images.length}${roomOf(src) ? `: ${roomOf(src)}` : ""}`}
            className={`relative overflow-hidden bg-soft ${loadingBg} ${
              i === 0 ? `col-span-4 row-span-2 ${few ? "" : "md:col-span-2"}` : "hidden md:block"
            }`}
          >
            <Image
              src={src}
              alt={i === 0 ? title : (roomOf(src) ?? "")}
              fill
              priority={i === 0}
              sizes={i === 0 ? "(min-width:768px) 50vw, 100vw" : "25vw"}
              className="object-cover transition-transform duration-500 hover:scale-105"
            />
          </button>
        ))}
        <button
          type="button"
          onClick={() => setTouring(true)}
          className="absolute bottom-4 left-4 z-10 inline-flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-sm font-medium shadow transition hover:bg-white"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
          </svg>
          {grouped ? "Photo tour" : "View all photos"} ({images.length})
        </button>
      </div>

      {touring && (
        <div role="dialog" aria-modal="true" aria-label={`${title}: photo tour`} className="fixed inset-0 z-[90] overflow-y-auto bg-white">
          <div className="sticky top-0 z-10 flex items-center gap-4 border-b border-line bg-white/95 px-4 py-3 backdrop-blur sm:px-8">
            <button type="button" aria-label="Close photo tour" onClick={() => setTouring(false)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-2xl hover:bg-soft">
              ‹
            </button>
            <p className="truncate font-medium">{title}</p>
          </div>

          <div className="mx-auto max-w-4xl px-4 pb-16 sm:px-8">
            {grouped && (
              <nav aria-label="Rooms" className="flex gap-4 overflow-x-auto py-6 [scrollbar-width:thin]">
                {tour.map((s) => (
                  <a key={s.id} href={`#tour-${s.id}`} className="group w-28 shrink-0 text-sm">
                    <span className={`relative block aspect-[4/3] overflow-hidden rounded-xl bg-soft ${loadingBg}`}>
                      <Image src={s.photos[0]} alt="" fill sizes="112px" className="object-cover transition group-hover:opacity-85" />
                    </span>
                    <span className="mt-1.5 block truncate font-medium">{s.title}</span>
                  </a>
                ))}
              </nav>
            )}

            {tour.map((s) => (
              <section key={s.id} id={`tour-${s.id}`} className="scroll-mt-20 border-t border-line py-8 first:border-0 md:grid md:grid-cols-[200px_1fr] md:gap-8">
                <div className="mb-4 md:mb-0">
                  <h3 className="font-serif text-2xl leading-tight">{s.title}</h3>
                  {s.caption && <p className="mt-1 text-sm text-muted">{s.caption}</p>}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {s.photos.map((src, k) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setOpen(images.indexOf(src))}
                      aria-label={`Open ${s.title} photo ${k + 1}`}
                      className={`relative overflow-hidden rounded-lg bg-soft ${loadingBg} ${k % 3 === 0 ? "col-span-2 aspect-[3/2]" : "aspect-square"}`}
                    >
                      <Image src={src} alt={`${s.title}, ${title}`} fill sizes="(min-width:768px) 600px, 100vw" className="object-cover" />
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      {open !== null && (
        <div role="dialog" aria-modal="true" aria-label={`${title} photos`} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4">
          <button type="button" aria-label="Close" onClick={() => setOpen(null)} className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-2xl text-white hover:bg-white/20">
            ×
          </button>
          {images.length > 1 && (
            <>
              <button type="button" aria-label="Previous photo" onClick={() => step(-1)} className="absolute left-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-2xl text-white hover:bg-white/20">‹</button>
              <button type="button" aria-label="Next photo" onClick={() => step(1)} className="absolute right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-2xl text-white hover:bg-white/20">›</button>
            </>
          )}
          <div
            onClick={() => step(1)}
            className={`relative h-full max-h-[80vh] w-full max-w-5xl ${images.length > 1 ? "cursor-pointer" : ""}`}
          >
            {loaded !== images[open] && (
              <div role="status" aria-label="Loading photo" className="absolute inset-0 flex items-center justify-center">
                <span className="h-10 w-10 animate-spin rounded-full border-4 border-white/20 border-t-white" />
              </div>
            )}
            <Image
              key={images[open]}
              src={images[open]}
              alt={`${title}: photo ${open + 1}`}
              fill
              sizes="90vw"
              className="object-contain"
              onLoad={() => setLoaded(images[open])}
              onError={() => setLoaded(images[open])}
            />
          </div>
          <p className="absolute bottom-5 text-sm text-white/80">
            {roomOf(images[open]) ? `${roomOf(images[open])} · ` : ""}
            {open + 1} / {images.length}
          </p>
        </div>
      )}
    </>
  );
}
