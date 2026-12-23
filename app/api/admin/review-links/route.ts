import { NextResponse } from "next/server"
import { AdminApiAuthError, requireAdminIdToken } from "@/lib/admin-api-auth"
import { readReviewLinks, reviewLinksSchema, saveReviewLinks } from "@/lib/review-links-server"

export const dynamic = "force-dynamic"

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } })
}

function failure(error: unknown) {
  if (error instanceof AdminApiAuthError) return json({ error: error.message }, error.status)
  return json({ error: "Recensioni non disponibili. Riprova tra poco." }, 503)
}

export async function GET(request: Request) {
  try {
    await requireAdminIdToken(request)
    return json(await readReviewLinks())
  } catch (error) {
    return failure(error)
  }
}

export async function PUT(request: Request) {
  try {
    await requireAdminIdToken(request)
    const input = reviewLinksSchema.safeParse(await request.json().catch(() => null))
    if (!input.success) return json({ error: "Controlla date, voti e link. Puoi salvare fino a 12 link diversi." }, 400)
    const saved = await saveReviewLinks(input.data)
    if (!saved) return json({ error: "Un altro amministratore ha aggiornato le recensioni. Ricarica l’elenco." }, 409)
    return json(saved)
  } catch (error) {
    return failure(error)
  }
}
