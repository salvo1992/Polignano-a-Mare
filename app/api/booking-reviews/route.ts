import { NextResponse } from "next/server"
import { BOOKING_REVIEWS_URL } from "@/lib/review-links"

// The public site links to Booking. Never serve sample or partner-only guest comments.
export async function GET() {
  return NextResponse.json({ items: [], url: BOOKING_REVIEWS_URL, external: true })
}
