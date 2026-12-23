import { getGoogleReviews } from "@/lib/public-reviews-server"

export const dynamic = "force-dynamic"

// Keep the legacy endpoint aligned with the Google summary shown on both
// public pages. Direct submissions have a separate count in administration.
export async function GET() {
  const { summary } = await getGoogleReviews()
  if (!summary) {
    return Response.json({ success: false, error: "Valutazioni non disponibili." }, {
      status: 503, headers: { "Cache-Control": "no-store" },
    })
  }
  return Response.json({
    success: true,
    source: "google",
    totalReviews: summary.count,
    averageRating: summary.rating,
    bySource: { google: summary.count },
  })
}
