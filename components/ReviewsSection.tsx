"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { ArrowUpRight, MapPin, PenLine } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { photos } from "@/lib/property-photos"
import { PROPERTY } from "@/lib/property"
import { BOOKING_REVIEWS_URL, GOOGLE_MAPS_EMBED_URL, GOOGLE_REVIEW_URL, GOOGLE_REVIEWS_URL } from "@/lib/review-links"

function PlaceFrame() {
  const { t } = useLanguage()
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    if (!box.current || !window.ResizeObserver) return
    // Maps collapses to a pin below 400px. Fit the full card, including attribution,
    // inside narrower screens without making the page scroll sideways.
    const observer = new ResizeObserver(([entry]) => {
      const { width } = entry.contentRect
      if (width > 0) setScale(Math.min(1, width / 402))
    })
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={box} className="relative min-h-[360px] min-w-0 overflow-hidden sm:min-h-[400px]">
      <iframe
        title={t("mapReviewTitle")}
        src={GOOGLE_MAPS_EMBED_URL}
        allowFullScreen
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        className="absolute left-0 top-0 origin-top-left border-0"
        style={{ width: `${100 / scale}%`, height: `${100 / scale}%`, transform: `scale(${scale})` }}
      />
    </div>
  )
}

function GooglePlace() {
  const { t } = useLanguage()
  const [active, setActive] = useState(false)

  // Only contact Google when a visitor asks to load the external content.
  if (active) return <PlaceFrame />

  return (
    <div className="relative isolate flex h-full min-h-64 flex-col items-start justify-end overflow-hidden bg-[#073a48] p-6 text-white sm:min-h-[380px] sm:p-9">
      <Image src={photos.pool} alt="" fill sizes="(min-width: 1152px) 540px, (min-width: 900px) 46vw, 100vw"
        className="-z-20 object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#052b38] via-[#052b38]/65 to-transparent" />
      <p className="mb-1 flex items-center gap-2 text-sm font-medium"><MapPin aria-hidden size={16} /> Google Maps</p>
      <p className="mb-4 text-pretty text-xl font-medium sm:text-2xl">{t("googleScoreTitle")}</p>
      <button type="button" onClick={() => setActive(true)} aria-describedby="maps-privacy"
        className="min-h-11 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-[#124958] hover:bg-cyan-50 focus-visible:outline focus-visible:outline-offset-4">
        {t("showGooglePlace")}
      </button>
      <p id="maps-privacy" className="mt-3 max-w-sm text-xs leading-5 text-white/95">{t("googlePlaceNote")}</p>
    </div>
  )
}

export default function ReviewsSection({ standalone, className }: { standalone?: boolean; className?: string }) {
  const { t } = useLanguage()
  const Heading = standalone ? "h1" : "h2"
  const sources = [
    { label: t("readGoogleReviews"), url: GOOGLE_REVIEWS_URL },
    { label: t("readBookingReviews"), url: BOOKING_REVIEWS_URL },
  ]

  return (
    <section aria-labelledby="guest-reviews" className={className}>
      <div className="mx-auto max-w-6xl px-2 sm:px-6">
        <div className="grid overflow-hidden rounded-2xl border border-[#165367]/15 bg-white shadow-sm lg:grid-cols-2">
          <div className="min-w-0 px-6 py-8 text-[#103e50] sm:p-10 lg:p-12">
            <p className="mb-3 text-xs font-medium uppercase tracking-[0.17em] text-[#446575]">{PROPERTY.name}</p>
            <Heading id="guest-reviews" className="text-balance font-cinzel text-2xl font-bold leading-tight sm:text-3xl">
              {standalone ? t("guestReviewLink") : t("reviewsTitle")}
            </Heading>
            <p className="mb-6 mt-3 text-pretty leading-relaxed text-[#45616a]">{t("reviewsDescription")}</p>
            <div className="divide-y divide-[#113f50]/15 border-y border-[#113f50]/15">
              {sources.map(({ label, url }) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer"
                  className="group flex min-h-14 items-center justify-between gap-3 py-3 font-semibold hover:underline underline-offset-4">
                  {label}
                  <ArrowUpRight aria-hidden size={19} className="shrink-0 motion-safe:transition-transform group-hover:translate-x-0.5" />
                </a>
              ))}
            </div>
            <p className="mb-3 mt-6 text-sm text-[#45616a]">{t("alreadyStayed")}</p>
            <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#10556a] px-3 py-3 text-sm font-semibold text-white hover:bg-[#0a3f51] sm:px-5">
              <PenLine size={17} aria-hidden className="shrink-0" />
              {t("writeGoogleReview")}
            </a>
          </div>
          <GooglePlace />
        </div>
      </div>
    </section>
  )
}
