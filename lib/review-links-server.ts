import "server-only"

import { revalidateTag, unstable_cache } from "next/cache"
import { z } from "zod"
import { getAdminDb, isFirebaseInitialized } from "@/lib/firebase-admin"
import { getGoogleReviewLinkKey, type ReviewLink } from "@/lib/review-links"

// Maps gave relative dates on 23 December. Keep month precision and the
// original newest-first order for ratings with the same displayed month.
const initialItems: ReviewLink[] = [
  { date: "2026-12", url: "https://maps.app.goo.gl/GAZR2Bvgt7YJhEXc7", rating: 3 },
  { date: "2026-12", url: "https://maps.app.goo.gl/Zw9nx5ajYXSJ5w6c8", rating: 5 },
]

const romeDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" })

function validDate(value: string) {
  if (!/^20\d\d-\d\d(-\d\d)?$/.test(value) || value > romeDate.format(new Date())) return false
  const iso = value.length === 7 ? value + "-01" : value
  return Number.isFinite(Date.parse(iso)) && new Date(iso).toISOString().slice(0, 10) === iso
}

const review = z.object({
  date: z.string().refine(validDate),
  url: z.string().transform(getGoogleReviewLinkKey).pipe(z.string()),
  rating: z.number().int().min(1).max(5).optional(),
  topic: z.string().trim().min(1).max(48).refine(value =>
    !/https?:|www\.|[<>@\u0000-\u001f\u007f]/i.test(value)).optional(),
}).strict()

export const reviewLinksSchema = z.object({
  revision: z.number().int().nonnegative().safe(),
  items: z.array(review).max(12)
    .refine(items => new Set(items.map(item => item.url)).size === items.length)
    .transform(items => items.sort((a, b) => b.date.localeCompare(a.date))),
}).strict()

function readDocument(snapshot: { exists: boolean; data(): unknown }) {
  if (!snapshot.exists) return { revision: 0, items: initialItems }
  return reviewLinksSchema.parse(snapshot.data())
}

export async function readReviewLinks() {
  return readDocument(await getAdminDb().collection("siteContent").doc("reviewLinks").get())
}

const cacheTag = "public-google-review-links"
const cachedItems = unstable_cache(async () => (await readReviewLinks()).items, [cacheTag], {
  tags: [cacheTag], revalidate: 300,
})

export async function getPublicReviewLinks(): Promise<ReviewLink[]> {
  if (!isFirebaseInitialized()) return initialItems
  // Keep the site and both platform links available during a database outage.
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const timeout = new Promise<ReviewLink[]>(resolve => { timer = setTimeout(() => resolve([]), 1500) })
    return await Promise.race([cachedItems(), timeout])
  } catch {
    return []
  } finally {
    clearTimeout(timer)
  }
}

export async function saveReviewLinks(input: z.infer<typeof reviewLinksSchema>) {
  const db = getAdminDb()
  const ref = db.collection("siteContent").doc("reviewLinks")
  const saved = await db.runTransaction(async tx => {
    const current = readDocument(await tx.get(ref))
    if (current.revision !== input.revision) return null
    const next = { revision: current.revision + 1, items: input.items }
    tx.set(ref, next)
    return next
  })
  if (saved) revalidateTag(cacheTag)
  return saved
}
