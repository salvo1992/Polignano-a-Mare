"use client"

import { useId } from "react"
import { useLanguage } from "@/components/language-provider"
import { Badge } from "@/components/ui/badge"
import { hasReviewConsent } from "@/lib/google-review-widget"

export type CookiePreferences = {
  necessary: boolean
  analytics: boolean
  marketing: boolean
  externalReviews: boolean
}

export const necessaryOnlyPreferences: CookiePreferences = {
  necessary: true,
  analytics: false,
  marketing: false,
  externalReviews: false,
}

export const allPreferences: CookiePreferences = {
  necessary: true,
  analytics: true,
  marketing: true,
  externalReviews: true,
}

export function readPreferences(): CookiePreferences {
  const saved = localStorage.getItem("cookie-consent")
  if (!saved) return necessaryOnlyPreferences
  const parsed = JSON.parse(saved)
  return {
    necessary: true,
    analytics: parsed?.analytics === true,
    marketing: parsed?.marketing === true,
    // I consensi precedenti non comprendevano le recensioni esterne.
    externalReviews: hasReviewConsent(saved, localStorage.getItem("cookie-consent-date")),
  }
}

export function notifyReviewConsent() {
  window.dispatchEvent(new Event("al22:review-consent"))
}

export function ReviewPrivacyNotice() {
  const { t } = useLanguage()
  return (
    <>
      <p>{t("externalReviewsPrivacy")}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <a className="underline underline-offset-4" href="https://www.replyonthefly.com/privacy" target="_blank" rel="noopener noreferrer">
          {t("privacyPolicy")} ReplyOnTheFly
        </a>
        <a className="underline underline-offset-4" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">
          {t("privacyPolicy")} Google
        </a>
      </div>
    </>
  )
}

export function ReviewConsent({ checked, onToggle }: { checked: boolean; onToggle: () => void }) {
  const { t } = useLanguage()
  const descriptionId = useId()
  return (
    <div className="space-y-2 rounded-lg border border-border/50 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{t("externalReviewsTitle")}</h3>
          <Badge variant="outline" className="text-xs">{t("optional")}</Badge>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={t("externalReviewsTitle")}
          aria-describedby={descriptionId}
          onClick={onToggle}
          className={`flex h-6 w-12 shrink-0 items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary ${
            checked ? "justify-end bg-primary" : "justify-start bg-gray-400"
          }`}
        >
          <span aria-hidden="true" className="mx-1 h-4 w-4 rounded-full bg-white shadow-sm" />
        </button>
      </div>
      <div id={descriptionId} className="space-y-2 text-sm text-muted-foreground">
        <p>{t("externalReviewsInfo")}</p>
        <ReviewPrivacyNotice />
      </div>
    </div>
  )
}
