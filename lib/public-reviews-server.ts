import "server-only"
import { unstable_cache } from "next/cache"
import { GOOGLE_PLACE_ID } from "./review-links"
import { parsePublicReviews, recentReviews, type PublicReviews } from "./public-reviews"
import { publicGuestReviews } from "./guest-reviews-server"
import { PROPERTY } from "./property"

// Public server-side widget feed, documented under "External Services":
// https://wordpress.org/plugins/replyonthefly-widget-for-google-reviews/
// The free attribution link stays visible in ReviewsSection. Do not send any
// request cookies, IP forwarding headers, referrer or browser identifiers.
const getFeed = unstable_cache(async () => {
  const url = new URL("https://www.replyonthefly.com/api/public/widget-reviews")
  url.search = new URLSearchParams({ place: GOOGLE_PLACE_ID, max: "50", quotes: "false" }).toString()
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": `AL22Suite/1.0 (+${PROPERTY.url})` },
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(2500),
  })
  // A paused or withdrawn feed must replace any previously cached results.
  if (res.status >= 400 && res.status < 500 && res.status !== 429) {
    return { data: parsePublicReviews(null), fetchedAt: Date.now() }
  }
  if (!res.ok) throw new Error("Review feed unavailable")
  return { data: parsePublicReviews(await res.json()), fetchedAt: Date.now() }
}, ["google-review-feed-v1", GOOGLE_PLACE_ID], { revalidate: 3600 })

export async function getGoogleReviews(standalone = false): Promise<PublicReviews> {
  try {
    const { data, fetchedAt } = await getFeed()
    if (Date.now() - fetchedAt < 86400000) return recentReviews(data, standalone)
  } catch {
    // Keep the property links and any independent ratings available on failure.
  }
  return { comments: [], summary: null }
}

export async function getPublicReviews(standalone = false): Promise<PublicReviews> {
  const [google, direct] = await Promise.all([getGoogleReviews(standalone), publicGuestReviews()])
  return recentReviews({ summary: google.summary, comments: [...direct, ...google.comments] }, standalone)
}
