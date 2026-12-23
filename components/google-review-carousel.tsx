"use client"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { ArrowUpRight, MessageSquareText, X } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { photos } from "@/lib/property-photos"
import { GOOGLE_REVIEWS_URL } from "@/lib/review-links"
import { hasReviewConsent, REVIEW_WIDGET_DOCUMENT, reviewFrameHeight } from "@/lib/google-review-widget"

function WidgetFrame() {
  const { t } = useLanguage()
  const wrapper = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [height, setHeight] = useState(0)
  const [phase, setPhase] = useState<"waiting" | "loading" | "retry" | "failed">("waiting")

  useEffect(() => {
    const resize = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow || event.origin !== "null") return
      const size = reviewFrameHeight(event.data)
      if (size) setHeight(size)
    }
    window.addEventListener("message", resize)

    // On the homepage the reviews can be far below the fold. Start the timeout
    // and the external request together, when the visitor reaches this section.
    const start = () => setPhase("loading")
    let observer: IntersectionObserver | undefined
    if (wrapper.current && window.IntersectionObserver) {
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return
        observer?.disconnect()
        start()
      }, { rootMargin: "160px" })
      observer.observe(wrapper.current)
    } else start()
    return () => {
      observer?.disconnect()
      window.removeEventListener("message", resize)
    }
  }, [])

  // Reload the isolated frame once on a stalled connection. Never poll a
  // rendered carousel or start another request after the second timeout.
  useEffect(() => {
    if (height || phase === "waiting" || phase === "failed") return
    const timer = setTimeout(() => setPhase(phase === "loading" ? "retry" : "failed"), 6000)
    return () => clearTimeout(timer)
  }, [height, phase])

  return (
    <div ref={wrapper} className="relative rounded-xl border border-[#165367]/15 bg-white p-3 sm:p-4">
      {phase === "failed" ? (
        <div className="space-y-3 px-2 py-6 text-sm" role="status">
          <p>{t("carouselError")}</p>
          <div className="flex flex-wrap gap-4 font-medium">
            <a href={GOOGLE_REVIEWS_URL} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1 underline underline-offset-4">
              {t("readGoogleReviews")} <ArrowUpRight aria-hidden size={16} />
            </a>
            <button type="button" className="min-h-11 underline underline-offset-4"
              onClick={() => setPhase("loading")}>
              {t("carouselRetry")}
            </button>
          </div>
        </div>
      ) : (
        <>
          {!height && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm" role="status">
              <p>{t("carouselBusy")}</p>
              {phase === "retry" && <a className="inline-flex min-h-11 items-center gap-1 underline underline-offset-4"
                href={GOOGLE_REVIEWS_URL} target="_blank" rel="noopener noreferrer">
                {t("readGoogleReviews")} <ArrowUpRight aria-hidden size={16} />
              </a>}
            </div>
          )}
          <div style={{ height: height || 340 }}>
            {phase !== "waiting" && (
              <iframe
                key={phase}
                ref={frame}
                title={t("carouselDefault")}
                sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
                referrerPolicy="no-referrer"
                srcDoc={REVIEW_WIDGET_DOCUMENT}
                className="block h-full w-full border-0"
                style={{ visibility: height ? "visible" : "hidden" }}
              />
            )}
          </div>
        </>
      )}
    </div>
  )
}

export function GoogleReviewCarousel() {
  const { t } = useLanguage()
  const [active, setActive] = useState(false)

  useEffect(() => {
    const sync = () => {
      try {
        setActive(hasReviewConsent(localStorage.getItem("cookie-consent"), localStorage.getItem("cookie-consent-date")))
      } catch {
        setActive(false)
      }
    }
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key === "cookie-consent" || event.key === "cookie-consent-date") sync()
    }
    sync()
    window.addEventListener("storage", onStorage)
    window.addEventListener("al22:review-consent", sync)
    return () => {
      window.removeEventListener("storage", onStorage)
      window.removeEventListener("al22:review-consent", sync)
    }
  }, [])

  if (!active) return (
    <div className="relative isolate flex h-full min-h-64 flex-col items-start justify-end overflow-hidden bg-[#073a48] p-5 text-white sm:min-h-[330px] sm:p-9">
      <Image src={photos.pool} alt="" fill sizes="(min-width: 1152px) 540px, (min-width: 1024px) 46vw, 100vw"
        className="-z-20 object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#052b38] via-[#052b38]/75 to-transparent" />
      <p className="mb-1 flex items-center gap-2 text-sm font-medium"><MessageSquareText aria-hidden size={16} /> Google</p>
      <p className="mb-4 text-pretty text-xl font-medium sm:text-2xl">{t("carouselHeading")}</p>
      <button type="button" onClick={() => setActive(true)} aria-describedby="carousel-privacy"
        className="min-h-11 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-[#124958] hover:bg-cyan-50 focus-visible:outline focus-visible:outline-offset-4">
        {t("carouselAction")}
      </button>
      <p id="carousel-privacy" className="mt-3 max-w-sm text-xs leading-5 text-white/95">{t("carouselOnClick")}</p>
    </div>
  )

  return (
    <div className="flex h-full flex-col justify-center gap-3 bg-[#edf6f6] px-3 py-5 text-[#103e50] sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <p className="text-pretty text-xl font-medium">{t("carouselHeading")}</p>
        <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white"
          aria-label={t("carouselHide")} onClick={() => setActive(false)}><X size={19} aria-hidden /></button>
      </div>
      <WidgetFrame />
      <p className="text-pretty text-xs leading-5 text-[#45616a]">{t("carouselNote")}</p>
    </div>
  )
}
