"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowUpRight, MapPin, PenLine, Star } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { GuestReviewCarousel } from "@/components/guest-review-carousel"
import { PROPERTY } from "@/lib/property"
import type { PublicReviews } from "@/lib/public-reviews"
import { BOOKING_REVIEWS_URL, GOOGLE_MAPS_EMBED_URL, GOOGLE_REVIEW_URL, GOOGLE_REVIEWS_URL, type ReviewLink } from "@/lib/review-links"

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
    <div ref={box} className="relative h-full min-h-[360px] min-w-0 overflow-hidden sm:min-h-[400px]">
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

  return (
    <div className="mt-3">
      <button type="button" onClick={() => setActive(!active)} aria-describedby="maps-privacy" aria-expanded={active}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium underline underline-offset-4">
        <MapPin aria-hidden size={16} /> {active ? t("close") + " · Google Maps" : t("showGooglePlace")}
      </button>
      <p id="maps-privacy" className="text-xs leading-5 text-[#45616a]">{t("googlePlaceNote")}</p>
      {active && <div className="mt-3 overflow-hidden rounded-xl"><PlaceFrame /></div>}
    </div>
  )
}

function SelectedRatings({ items }: { items: ReviewLink[] }) {
  const { t, language } = useLanguage()
  if (!items.length) return null

  function card({ url, date, rating, topic }: ReviewLink, index: number) {
    const formatted = new Intl.DateTimeFormat(language, {
      year: "numeric", month: "long", day: date.length === 10 ? "numeric" : undefined, timeZone: "UTC",
    }).format(new Date(date))
    return (
      <li key={url} className="min-w-0">
        <a href={url} target="_blank" rel="noopener noreferrer"
          className="group flex h-full flex-col gap-1 rounded-xl border border-[#165367]/15 bg-[#f1f8f8] px-3 py-3 hover:border-[#10556a] focus-visible:outline-offset-2 sm:px-4">
          <span className="flex items-center justify-between gap-1 text-xs font-medium text-[#315968]">
            Google Maps <span className="sr-only">{index + 1}</span><ArrowUpRight aria-hidden size={16} className="shrink-0" />
          </span>
          {rating && (
            <span className="flex items-center gap-1.5 text-xl font-semibold">
              <Star aria-hidden className="fill-[#b48134] text-[#b48134]" size={17} />
              <span>{rating}<span className="text-sm font-normal text-[#45616a]">/5</span></span>
            </span>
          )}
          {topic && <span className="break-words text-sm font-medium">{topic}</span>}
          <time dateTime={date} className="mt-auto text-xs text-[#315968] group-hover:underline">{formatted}</time>
        </a>
      </li>
    )
  }

  return (
    <div className="mb-5">
      <p className="mb-2 text-sm font-medium">{t("reviewSelection")}</p>
      <ol className="grid grid-cols-2 gap-2 sm:gap-3">{items.slice(0, 2).map(card)}</ol>
      {items.length > 2 && (
        <details className="mt-1">
          <summary className="cursor-pointer py-3 text-sm underline underline-offset-4">{t("reviewMore")} ({items.length - 2})</summary>
          <ol start={3} className="grid grid-cols-2 gap-2 sm:gap-3">{items.slice(2).map((item, i) => card(item, i + 2))}</ol>
        </details>
      )}
    </div>
  )
}

export default function ReviewsSection({ standalone, className, items = [], reviews }: {
  standalone?: boolean
  className?: string
  items?: ReviewLink[]
  reviews?: PublicReviews
}) {
  const { t, language } = useLanguage()
  const comments = reviews?.comments || []
  const summary = reviews?.summary
  const ratingsFirst = items.length > 0 && (!comments.length || items[0].date.slice(0, 7) > comments[0].publishedAt.slice(0, 7))
  const Heading = standalone ? "h1" : "h2"

  return (
    <section aria-labelledby="guest-reviews" className={className}>
      <div className="mx-auto max-w-6xl px-3 sm:px-6">
        <div className="overflow-hidden rounded-2xl border border-[#165367]/15 bg-white px-4 py-7 text-[#103e50] shadow-sm sm:p-9">
          <div className="mb-6 text-center">
            <p className="mb-2 text-xs font-medium uppercase tracking-[0.17em] text-[#446575]">{PROPERTY.name} · Polignano a Mare</p>
            <Heading id="guest-reviews" className="text-balance font-cinzel text-2xl font-semibold leading-tight sm:text-3xl">
              {standalone ? t("guestReviewLink") : t("carouselHeading")}
            </Heading>
          </div>
          <a href={BOOKING_REVIEWS_URL} target="_blank" rel="noopener noreferrer"
            className="group mb-6 flex w-full items-center justify-between gap-4 rounded-xl bg-[#103e50] px-4 py-4 text-left text-white hover:bg-[#10556a] focus-visible:outline-offset-4 sm:px-6">
            <span className="flex flex-col gap-1">
              <span className="text-lg font-semibold leading-snug underline-offset-4 group-hover:underline">{t("readBookingReviews")}</span>
              <span className="text-sm leading-5 text-[#e2f1f5]">{t("bookingReviewSort")}</span>
            </span>
            <ArrowUpRight aria-hidden size={24} className="shrink-0 motion-safe:transition-transform group-hover:translate-x-0.5" />
          </a>
          <div className="grid min-w-0 items-center gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:gap-9">
            <div className="min-w-0 lg:col-start-1 lg:row-start-1 lg:row-span-2">
              {comments.length > 0 ? <GuestReviewCarousel comments={comments} /> : (
                <p className="mb-6 text-pretty text-center leading-relaxed text-[#45616a]">{t("reviewsDescription")}</p>
              )}
              {(comments.some(item => item.source === "google") || summary) && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-[#45616a]">
                  {summary && (
                    <a href={GOOGLE_REVIEWS_URL} target="_blank" rel="noopener noreferrer"
                      className="inline-flex min-h-9 items-center gap-1.5 hover:underline">
                      <Star aria-hidden size={15} className="fill-[#b37c29] text-[#b37c29]" />
                      <strong>{summary.rating.toLocaleString(language, { maximumFractionDigits: 1 })}/5</strong>
                      <span>· {summary.count} {t("carouselDefault")}</span>
                    </a>
                  )}
                  <a href="https://www.replyonthefly.com/tools/google-reviews-widget?utm_source=al22suite.com&utm_medium=referral&utm_campaign=reviews-widget-badge&utm_content=website"
                    target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center underline underline-offset-4">
                    Reviews by ReplyOnTheFly
                  </a>
                </div>
              )}
            </div>
            {items.length > 0 && (
              <div className={`min-w-0 -mb-5 lg:col-start-2 lg:row-start-1 lg:self-end ${ratingsFirst ? "order-first" : ""}`}>
                <SelectedRatings items={items} />
              </div>
            )}
            <div className="min-w-0 lg:col-start-2 lg:self-start">
              <a href={GOOGLE_REVIEWS_URL} target="_blank" rel="noopener noreferrer"
                className="group flex min-h-14 items-center justify-between gap-3 border-y border-[#113f50]/15 py-3">
                <span>
                  <span className="block font-semibold underline-offset-4 group-hover:underline">{t("readGoogleReviews")}</span>
                  <span className="mt-0.5 block text-pretty text-sm text-[#45616a]">{t("googleReviewSort")}</span>
                </span>
                <ArrowUpRight aria-hidden size={19} className="shrink-0 motion-safe:transition-transform group-hover:translate-x-0.5" />
              </a>
              <p className="mb-3 mt-6 text-sm text-[#45616a]">{t("alreadyStayed")}</p>
              <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#10556a] px-3 py-3 text-sm font-semibold text-white hover:bg-[#0a3f51] sm:px-5">
                <PenLine size={17} aria-hidden className="shrink-0" />
                {t("writeGoogleReview")}
              </a>
              <GooglePlace />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
