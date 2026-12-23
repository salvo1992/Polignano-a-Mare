import { AdminApiAuthError, requireAdminIdToken } from "@/lib/admin-api-auth"
import { invitation, listGuestReviews, makeInvitation, moderateReview, moderation } from "@/lib/guest-reviews-server"

export const dynamic = "force-dynamic"

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } })
}

async function handle(request: Request) {
  try {
    await requireAdminIdToken(request)
    if (request.method === "GET") return json({ items: await listGuestReviews() })
    const data = await request.json().catch(() => null)
    if (request.method === "POST") {
      const input = invitation.safeParse(data)
      if (!input.success) return json({ error: "Verifica la prenotazione e il consenso al contatto." }, 400)
      const url = await makeInvitation(input.data)
      return url ? json({ url }) : json({ error: "Soggiorno non idoneo, dati cambiati o recensione già ricevuta." }, 409)
    }
    const input = moderation.safeParse(data)
    if (!input.success) return json({ error: "Operazione non valida." }, 400)
    return await moderateReview(input.data) ? json({ ok: true }) : json({ error: "Recensione non disponibile." }, 404)
  } catch (error) {
    if (error instanceof AdminApiAuthError) return json({ error: error.message }, error.status)
    return json({ error: "Servizio temporaneamente non disponibile. Riprova tra poco." }, 503)
  }
}

export { handle as GET, handle as POST, handle as PATCH }
