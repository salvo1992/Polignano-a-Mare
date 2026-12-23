import { submission, submitReview } from "@/lib/guest-reviews-server"

const response = (status: number) => Response.json({ ok: status === 201 }, {
  status, headers: { "Cache-Control": "private, no-store" },
})

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json" ||
      Number(request.headers.get("content-length")) > 8192) return response(400)
  const input = submission.safeParse(await request.json().catch(() => null))
  if (!input.success) return response(400)
  try {
    return response(await submitReview(input.data) ? 201 : 410)
  } catch {
    return response(503)
  }
}
