"use client"

import { useEffect, useState } from "react"
import useEmblaCarousel from "embla-carousel-react"
import { ArrowLeft, ArrowRight, Pause, Play, Star } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { GOOGLE_REVIEWS_URL } from "@/lib/review-links"
import type { GuestComment } from "@/lib/public-reviews"

export function GuestReviewCarousel({ comments }: { comments: GuestComment[] }) {
  const { t, language } = useLanguage()
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(true)
  const [hovering, setHovering] = useState(false)
  const [visible, setVisible] = useState(false)
  const [viewport, api] = useEmblaCarousel({
    loop: true, active: comments.length > 1,
    breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
  })

  useEffect(() => {
    if (!api || comments.length < 2) return
    const update = () => setIndex(api.selectedScrollSnap())
    const stop = () => setPaused(true)
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(api.rootNode())
    setPaused(motion.matches)
    motion.addEventListener("change", stop)
    update()
    api.on("select", update).on("reInit", update).on("pointerDown", stop)
    return () => {
      observer.disconnect()
      motion.removeEventListener("change", stop)
      api.off("select", update).off("reInit", update).off("pointerDown", stop)
    }
  }, [api, comments.length])

  useEffect(() => {
    if (!api || !visible || paused || hovering || comments.length < 2) return
    // Let visitors finish reading, even with a long comment or a background tab.
    const delay = Math.max(10000, (comments[index]?.text.length ?? 0) * 65)
    const timer = setInterval(() => {
      if (!document.hidden) api.scrollNext()
    }, delay)
    return () => clearInterval(timer)
  }, [api, visible, paused, hovering, index, comments])

  if (!comments.length) return null
  const date = new Intl.DateTimeFormat(language, { month: "long", year: "numeric", timeZone: "Europe/Rome" })
  const nav = "grid size-11 shrink-0 place-items-center rounded-full border border-[#165367]/25 bg-white text-[#10475b] hover:bg-[#e2f1f3] focus-visible:outline-offset-2"

  return (
    <div role="region" aria-label={t("guestReviewLink")} className="min-w-0 rounded-2xl bg-[#eff7f7]"
      onPointerEnter={event => { if (event.pointerType === "mouse") setHovering(true) }}
      onPointerLeave={() => setHovering(false)}
      onFocus={event => { if (event.target.matches(":focus-visible")) setPaused(true) }}>
      <div ref={viewport} className="overflow-hidden rounded-2xl">
        <div className="flex touch-pan-y touch-pinch-zoom items-start">
          {comments.map((comment, i) => (
            <figure key={comment.source + comment.publishedAt + comment.author + i}
              aria-hidden={i !== index}
              className={`min-w-0 flex-[0_0_100%] px-5 text-center sm:px-10 lg:px-14 ${index === i ? "" : "h-0"}`}>
              <div role="img" aria-label={comment.rating + "/5"} className="mb-4 flex justify-center gap-1 pt-7 sm:pt-9">
                {[1, 2, 3, 4, 5].map(n => (
                  <Star key={n} aria-hidden size={19} className={n <= comment.rating ? "fill-[#b37c29] text-[#b37c29]" : "text-[#84979a]"} />
                ))}
              </div>
              <blockquote dir="auto" cite={comment.source === "google" ? GOOGLE_REVIEWS_URL : undefined}
                className={`mx-auto max-w-[42rem] whitespace-pre-line text-pretty break-words [overflow-wrap:anywhere] font-[family-name:var(--font-playfair)] leading-relaxed ${comment.text.length > 350 ? "text-base sm:text-lg" : "text-xl sm:text-2xl"}`}>
                “{comment.text}”
              </blockquote>
              <figcaption className="mt-5 flex flex-wrap items-baseline justify-center gap-x-2 gap-y-1 break-words pb-7 text-sm text-[#3d5d69] sm:pb-9">
                {comment.profile ? (
                  <a href={comment.profile} target="_blank" rel="noopener noreferrer" tabIndex={i === index ? 0 : -1}
                    className="font-semibold text-[#103e50] underline underline-offset-4">{comment.author}</a>
                ) : <span className="font-semibold text-[#103e50]">{comment.author}</span>}
                <span>{comment.source === "direct" ? t("siteReviewSource") : "Google Maps"}</span>
                <span aria-hidden>·</span>
                <time dateTime={comment.publishedAt}>{date.format(new Date(comment.publishedAt))}</time>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
      {comments.length > 1 && (
        <div className="flex items-center justify-center gap-5 pb-6">
          <button type="button" className={nav} aria-label={t("previousReview")} onClick={() => { setPaused(true); api?.scrollPrev() }}>
            <ArrowLeft size={19} aria-hidden />
          </button>
          <span aria-live={paused ? "polite" : "off"} aria-atomic="true" className="text-sm tabular-nums">
            {index + 1} / {comments.length}
          </span>
          <button type="button" className={nav} aria-label={t("nextReview")} onClick={() => { setPaused(true); api?.scrollNext() }}>
            <ArrowRight size={19} aria-hidden />
          </button>
          <button type="button" className={nav} aria-label={t(paused ? "playReviews" : "pauseReviews")}
            onClick={() => setPaused(value => !value)}>
            {paused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
          </button>
        </div>
      )}
    </div>
  )
}
