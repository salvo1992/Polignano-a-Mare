import { z } from "zod"
import { GOOGLE_PLACE_ID } from "./review-links"

// Only the public display fields cross the server/client boundary. No avatars,
// tracking URLs, guest records, owner replies, markup or invented defaults.
const reviewSchema = z.object({
  author: z.string().trim().min(1).max(200),
  authorUri: z.unknown(),
  rating: z.number().int().min(1).max(5),
  publishedAt: z.string().datetime({ offset: true }),
  text: z.string().trim().max(8000).nullish(),
  fullText: z.string().trim().max(8000).nullish(),
})

const feedSchema = z.object({
  placeId: z.literal(GOOGLE_PLACE_ID),
  blocked: z.literal(false).optional(),
  reviews: z.array(z.unknown()).max(50),
  reviewCount: z.number().int().positive().optional(),
  rating: z.number().min(1).max(5).optional(),
})

export type GuestComment = {
  source: "direct" | "google"
  author: string
  profile: string | null
  rating: number
  publishedAt: string
  text: string
}

export type PublicReviews = {
  comments: GuestComment[]
  // Only Google's own aggregate. Never pool direct comments with it.
  summary: { rating: number; count: number } | null
}

export function parsePublicReviews(value: unknown): PublicReviews {
  const parsed = feedSchema.safeParse(value)
  if (!parsed.success) return { comments: [], summary: null }
  const { rating, reviewCount, reviews } = parsed.data
  const comments: GuestComment[] = []
  for (const raw of reviews) {
    const result = reviewSchema.safeParse(raw)
    if (!result.success) continue
    const { author, authorUri, rating, publishedAt, fullText, text } = result.data
    const content = fullText || text
    if (!content) continue
    const profile = typeof authorUri === "string" &&
      /^https:\/\/www\.google\.com\/maps\/contrib\/\d+(?:\/reviews)?\/?$/.test(authorUri) ? authorUri : null
    const iso = new Date(publishedAt).toISOString()
    if (comments.some(row => row.publishedAt === iso && row.author === author)) continue
    comments.push({ source: "google", author, profile, rating, publishedAt: iso, text: content })
  }
  comments.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  return { comments, summary: rating && reviewCount ? { rating, count: reviewCount } : null }
}

const rome = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" })

export function recentReviews(feed: PublicReviews, standalone: boolean, now = new Date()): PublicReviews {
  // The home page covers this calendar month and the preceding six months.
  // The dedicated page also offers earlier comments, always less than a year old.
  const today = rome.format(now)
  const cutoff = new Date(today.slice(0, 7) + "-01")
  cutoff.setUTCMonth(cutoff.getUTCMonth() - (standalone ? 12 : 6))
  const since = cutoff.toISOString().slice(0, 7) + (standalone ? today.slice(7) : "-01")
  return {
    summary: feed.summary,
    comments: feed.comments.filter(row => {
      const date = new Date(row.publishedAt)
      const day = rome.format(date)
      return date <= now && (standalone ? day > since : day >= since)
    }).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 12),
  }
}
