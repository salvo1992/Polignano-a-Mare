import { PROPERTY } from "./property"

// Inputs are the existing admin booking snapshots, including historical channel imports.
export interface ReviewBooking {
  id: string
  status: string
  checkIn: string
  checkOut: string
  phone?: string
  email?: string
  firstName?: string
  lastName?: string
  guestFirst?: string
  guestLast?: string
  roomName?: string
  origin?: string
  channelName?: string
  isTestBooking?: boolean
  isTest?: boolean
  isBlocked?: boolean
  noShow?: boolean
  isCancelled?: boolean
  cancelledAt?: unknown
  canceledAt?: unknown
  reviewRequestSentAt?: unknown
  doNotContact?: boolean
  whatsappOptOut?: boolean
  marketingOptOut?: boolean
  contactConsent?: boolean
  whatsappConsent?: boolean
  marketingConsent?: boolean
  notifications?: { promos?: boolean; whatsapp?: boolean; reviewRequests?: boolean }
}

export const REVIEW_DAYS = 30
const confirmed = new Set(["confirmed", "paid", "completed", "checked_out"])
const localClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Rome", hourCycle: "h23",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
})

// Only infer a missing country code for Italian mobile numbers. Never guess a foreign prefix.
export function whatsappNumber(input?: string): string | null {
  if (typeof input !== "string" || !/^\+?[\d\s().-]+$/.test(input.trim())) return null
  const raw = input.trim().replace(/[\s().-]/g, "")
  let number = raw.replace(/^(?:\+|00)/, "")
  if (/^3\d{8,9}$/.test(raw)) number = "39" + raw
  else if (!/^(?:\+|00|393)/.test(raw)) return null
  if (!/^[1-9]\d{7,14}$/.test(number)) return null
  if (number.startsWith("39") && !/^393\d{8,9}$/.test(number)) return null
  if (/(\d)\1{7,}$/.test(number)) return null
  if ([PROPERTY.whatsapp, PROPERTY.telephone].some(own => own.replace(/\D/g, "") === number)) return null
  return number
}

function stayDate(value: string) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value)) return ""
  const date = value.slice(0, 10)
  if (!Number.isFinite(Date.parse(value)) || new Date(date).toISOString().slice(0, 10) !== date) return ""
  return date
}

function excluded(booking: ReviewBooking) {
  const preferences = booking.notifications
  return booking.doNotContact || booking.whatsappOptOut || booking.marketingOptOut ||
    booking.contactConsent === false || booking.whatsappConsent === false ||
    booking.marketingConsent === false || preferences?.promos === false ||
    preferences?.whatsapp === false || preferences?.reviewRequests === false
}

export type ReviewGuest = { id: string; name: string; number: string; departure: string; fromBooking: boolean }

// Smoobu supplies a channel name and the importer also saves a normalized
// origin. A booking channel identifies the stay, never the source of a review.
function cameFromBooking(booking: ReviewBooking) {
  const channel = String(booking.channelName || "").trim()
  const origin = String(booking.origin || "").trim()
  if (/^(site|direct|manual|airbnb|expedia|vrbo)$/i.test(origin)) return false
  return /^booking(?:\.com)?$/i.test(channel) || /^booking(?:\.com)?$/i.test(origin)
}

export function reviewGuests(bookings: readonly ReviewBooking[], now = new Date()): ReviewGuest[] {
  const time = Object.fromEntries(localClock.formatToParts(now).map(part => [part.type, part.value]))
  const today = `${time.year}-${time.month}-${time.day}`
  const checkoutPassed = `${time.hour}:${time.minute}` >= PROPERTY.checkoutTime
  const oldest = new Date(Date.parse(today) - (REVIEW_DAYS - 1) * 86400000).toISOString().slice(0, 10)
  const skip = new Set<string>()
  const candidates: (ReviewGuest & { email: string })[] = []

  for (const booking of bookings) {
    const number = whatsappNumber(booking.phone)
    const email = String(booking.email || "").trim().toLowerCase()
    // A refusal applies across duplicate imports and repeated stays, including older records.
    if (excluded(booking) || booking.reviewRequestSentAt) {
      if (number) skip.add(number)
      if (email) skip.add(email)
      continue
    }
    if (!number || !booking.id || !confirmed.has(String(booking.status).toLowerCase()) ||
        booking.isBlocked || booking.noShow || booking.isCancelled || booking.cancelledAt || booking.canceledAt ||
        booking.isTestBooking || booking.isTest) continue
    const first = String(booking.guestFirst || booking.firstName || "").trim()
    const last = String(booking.guestLast || booking.lastName || "").trim()
    if ([first, last, booking.roomName, booking.origin, email.split("@")[0], booking.id].some(value =>
      /(?:^|[^a-z0-9])(test|prova|demo)(?:$|[^a-z0-9])/i.test(value || ""))) continue
    const arrival = stayDate(booking.checkIn)
    const departure = stayDate(booking.checkOut)
    if (!arrival || !departure || departure <= arrival || arrival > today || departure < oldest) continue
    if (departure > today || (departure === today && !checkoutPassed)) {
      skip.add(number)
      if (email) skip.add(email)
      continue
    }
    const name = [first, last && `${last[0]}.`].filter(Boolean).join(" ") || "Ospite"
    candidates.push({ id: booking.id, number, name, departure, email, fromBooking: cameFromBooking(booking) })
  }

  const guests: ReviewGuest[] = []
  for (const { email, ...guest } of candidates.sort((a, b) => b.departure.localeCompare(a.departure) || a.id.localeCompare(b.id))) {
    if (skip.has(guest.number) || skip.has(email)) continue
    skip.add(guest.number)
    if (email) skip.add(email)
    guests.push(guest)
  }
  return guests
}

export function reviewMessage(reviewUrl: string) {
  return `Grazie per aver soggiornato da ${PROPERTY.name}! Se ti va, ci racconti in due righe su Google com’è andato il soggiorno? Ogni opinione ci aiuta a migliorare.\n\n${reviewUrl}`
}

export function reviewChatUrl(number: string, message: string) {
  if (!/^\d+$/.test(number) || whatsappNumber("+" + number) !== number) throw new Error("Numero non valido")
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`
}
