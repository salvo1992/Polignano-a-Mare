import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

// An external schedule may still call this URL. Acknowledge it without polling
// Smoobu, writing guest data to Firestore or sending messages.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  return NextResponse.json({ success: true, disabled: true, synced: 0 })
}
