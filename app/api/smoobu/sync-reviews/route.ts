import { NextResponse } from "next/server"

// Older admin clients must not turn reservations into empty public review records.
export async function POST() {
  return NextResponse.json({
    success: false,
    error: "Le prenotazioni non contengono recensioni. Usa la sezione Recensioni in Impostazioni.",
  }, { status: 410 })
}
