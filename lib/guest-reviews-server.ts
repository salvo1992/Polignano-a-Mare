import "server-only"

import { randomBytes, createHash } from "node:crypto"
import { revalidateTag, unstable_cache } from "next/cache"
import { z } from "zod"
import { getAdminDb, isFirebaseInitialized } from "@/lib/firebase-admin"
import { reviewGuests, type ReviewBooking } from "@/lib/review-requests"
import { PROPERTY } from "@/lib/property"
import type { GuestComment } from "@/lib/public-reviews"

// Server only. The legacy "reviews" rows are booking placeholders, with no
// evidence of guest authorship or permission to publish.
const collection = "siteGuestReviews"
const cacheTag = "al22-direct-reviews"
const hash = (value: string) => createHash("sha256").update(value).digest("hex")
const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/)
const docId = z.string().regex(/^[a-f0-9]{64}$/)
const bookingId = z.string().min(1).max(200).regex(/^[^/\x00-\x1f]+$/).refine(v => v !== "." && v !== "..")

export const invitation = z.object({
  bookingId, number: z.string().regex(/^\d{7,15}$/), confirmed: z.literal(true),
}).strict()
export const moderation = z.object({ id: docId, action: z.enum(["publish", "remove"]) }).strict()

const fields = z.object({
  author: z.string().trim().max(30).regex(/^(?:\p{L}[\p{L}\p{M}]*(?:[-'’]\p{L}[\p{L}\p{M}]*)*\.?)?$/u),
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().min(8).max(700)
    .refine(text => !/[<>@\x00-\x08\x0b\x0c\x0e-\x1f\u202a-\u202e\u2066-\u2069]|(?:https?|ftp):|www\.|(?:\d[\s().+-]*){7}|\b[\p{L}\d-]+\.(?:com|net|it|org|io|eu|me|co|info|biz|app|dev|ly|es|fr|de|uk)\b/iu.test(text)),
  consent: z.literal(true),
})
export const submission = fields.extend({ token }).strict()
const stored = fields.extend({
  status: z.enum(["pending", "published"]),
  submitted: z.string().datetime(),
})
const issued = z.object({
  status: z.literal("invited"), token, bookingId, issuedAt: z.number().int(),
  expires: z.number().int(), contact: docId, departure: z.string(),
})

function eligible(id: string, data: unknown, now: number) {
  if (!data || typeof data !== "object") return null
  const [guest] = reviewGuests([{ ...data, id } as ReviewBooking], new Date(now))
  return guest
}

export async function makeInvitation(input: z.infer<typeof invitation>) {
  const db = getAdminDb()
  const ref = db.collection(collection).doc(hash(input.bookingId))
  const booking = db.collection("bookings").doc(input.bookingId)
  return db.runTransaction(async tx => {
    const now = Date.now()
    const guest = eligible(input.bookingId, (await tx.get(booking)).data(), now)
    if (!guest || guest.number !== input.number) return null
    const current = await tx.get(ref)
    const previous = issued.safeParse(current.data())
    if (current.exists && !previous.success) return null
    const contact = hash(guest.number)
    const reuse = previous.success && previous.data.expires > now && previous.data.contact === contact
      && previous.data.departure === guest.departure
    const code = reuse ? previous.data.token : randomBytes(32).toString("base64url")
    if (!reuse) {
      tx.set(ref, {
        status: "invited", token: code, bookingId: input.bookingId, issuedAt: now,
        expires: now + 14 * 86400000, contact, departure: guest.departure,
      })
    }
    // URL fragments don't enter HTTP logs, referrers or WhatsApp link previews.
    return PROPERTY.url + "lascia-recensione#" + code
  })
}

export async function submitReview(input: z.infer<typeof submission>) {
  const db = getAdminDb()
  const query = db.collection(collection).where("token", "==", input.token).limit(1)
  const snapshot = await query.get()
  const ref = snapshot.docs[0]?.ref
  if (!ref) return false
  return db.runTransaction(async tx => {
    const result = issued.safeParse((await tx.get(ref)).data())
    if (!result.success || result.data.token !== input.token || result.data.expires <= Date.now()) return false
    const { bookingId, issuedAt, departure, contact } = result.data
    const stay = await tx.get(db.collection("bookings").doc(bookingId))
    const guest = eligible(bookingId, stay.data(), issuedAt)
    if (!guest || guest.departure !== departure || hash(guest.number) !== contact) return false
    // Atomic overwrite consumes the invitation and drops every booking/contact field.
    tx.set(ref, { ...fields.parse(input), status: "pending", submitted: new Date().toISOString() })
    return true
  })
}

function readItem(raw: unknown) {
  const result = stored.safeParse(raw)
  if (!result.success) return null
  const { author, rating, text, submitted, status } = result.data
  return { author: author || "Ospite", rating, text, publishedAt: submitted, status }
}

export async function listGuestReviews() {
  const snapshot = await getAdminDb().collection(collection).orderBy("submitted", "desc").get()
  return snapshot.docs.flatMap(doc => {
    const item = readItem(doc.data())
    return item && docId.safeParse(doc.id).success ? [{ ...item, id: doc.id }] : []
  })
}

export async function moderateReview(input: z.infer<typeof moderation>) {
  const db = getAdminDb()
  const ref = db.collection(collection).doc(input.id)
  const changed = await db.runTransaction(async tx => {
    const item = readItem((await tx.get(ref)).data())
    if (!item) return false
    if (input.action === "remove") {
      // Retain only the used marker so removal never reopens an invitation.
      tx.set(ref, { status: "removed" })
    } else {
      tx.update(ref, { status: "published", listedAt: item.publishedAt })
    }
    return true
  })
  if (changed) revalidateTag(cacheTag)
  return changed
}

const publicList = unstable_cache(async (): Promise<GuestComment[]> => {
  // Only approved entries have a listedAt timestamp. Check status and consent
  // again before returning the narrow, anonymous public projection.
  const snapshot = await getAdminDb().collection(collection).orderBy("listedAt", "desc").limit(12).get()
  return snapshot.docs.flatMap(doc => {
    const item = readItem(doc.data())
    if (item?.status !== "published") return []
    const { author, text, rating, publishedAt } = item
    return [{ author, text, rating, publishedAt, profile: null, source: "direct" as const }]
  })
}, [cacheTag], { revalidate: 300, tags: [cacheTag] })

export async function publicGuestReviews(): Promise<GuestComment[]> {
  if (!isFirebaseInitialized()) return []
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const timeout = new Promise<GuestComment[]>(resolve => { timer = setTimeout(() => resolve([]), 1500) })
    return await Promise.race([publicList(), timeout])
  } catch {
    return []
  } finally { clearTimeout(timer) }
}
