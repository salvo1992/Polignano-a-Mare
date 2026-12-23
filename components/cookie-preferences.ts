"use client"

export const COOKIE_CONSENT_EVENT = "al22:cookie-consent"

export type CookiePreferences = {
  necessary: boolean
  analytics: boolean
  marketing: boolean
}

export const necessaryOnlyPreferences: CookiePreferences = {
  necessary: true,
  analytics: false,
  marketing: false,
}

export const allPreferences: CookiePreferences = {
  necessary: true,
  analytics: true,
  marketing: true,
}

export function readPreferences(): CookiePreferences {
  const saved = localStorage.getItem("cookie-consent")
  if (!saved) return necessaryOnlyPreferences
  const parsed = JSON.parse(saved)
  return {
    necessary: true,
    analytics: parsed?.analytics === true,
    marketing: parsed?.marketing === true,
  }
}

export function notifyCookieConsent() {
  window.dispatchEvent(new Event(COOKIE_CONSENT_EVENT))
}
