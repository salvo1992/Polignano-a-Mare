"use client"

import { useEffect, useState } from "react"
import { Check, RefreshCw, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PROPERTY } from "@/lib/property"
import type { ReviewGuest } from "@/lib/review-requests"

type GuestReview = {
  id: string
  author: string
  rating: number
  text: string
  publishedAt: string
  status: "pending" | "published"
}

const date = new Intl.DateTimeFormat("it-IT", { dateStyle: "medium", timeZone: "Europe/Rome" })

async function request(method: "GET" | "POST" | "PATCH", body?: object, signal?: AbortSignal) {
  const { auth } = await import("@/lib/firebase")
  const user = auth.currentUser
  if (!user) throw new Error("Accedi come amministratore per gestire le recensioni.")
  const token = await user.getIdToken()
  const response = await fetch("/api/admin/guest-reviews", {
    method, signal, cache: "no-store",
    headers: { Authorization: `Bearer ${token}`, ...(body && { "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw new Error(data?.error || "Operazione non riuscita. Riprova.")
  return data
}

export async function prepareGuestInvitation(guest: ReviewGuest, signal: AbortSignal): Promise<string> {
  const { url } = await request("POST", { bookingId: guest.id, number: guest.number, confirmed: true }, signal)
  const prefix = `${PROPERTY.url}lascia-recensione#`
  if (typeof url !== "string" || !url.startsWith(prefix) || !/^[A-Za-z0-9_-]{43}$/.test(url.slice(prefix.length))) {
    throw new Error("Il link per la recensione non è valido. Riprova.")
  }
  return url
}

export function DirectReviewAdmin() {
  const [items, setItems] = useState<GuestReview[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  async function load(signal?: AbortSignal) {
    setLoading(true)
    setError("")
    setNotice("")
    try {
      const data = await request("GET", undefined, signal)
      if (!Array.isArray(data.items)) throw new Error("Non è stato possibile leggere le recensioni.")
      if (!signal?.aborted) setItems(data.items)
    } catch (problem) {
      if (!signal?.aborted) setError(problem instanceof Error ? problem.message : "Caricamento non riuscito.")
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [])

  async function moderate(review: GuestReview, action: "publish" | "remove") {
    if (saving || loading) return
    if (action === "remove" && !window.confirm(`Rimuovere la recensione di ${review.author}?`)) return
    setSaving(true)
    setError("")
    setNotice("")
    try {
      const result = await request("PATCH", { id: review.id, action })
      if (result.ok !== true) throw new Error(result.error || "Modifica non riuscita. Riprova.")
      setItems(rows => action === "remove"
        ? rows.filter(row => row.id !== review.id)
        : rows.map(row => row.id === review.id ? { ...row, status: "published" } : row))
      setNotice(action === "publish" ? "Recensione pubblicata." : "Recensione rimossa.")
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Modifica non riuscita.")
    } finally {
      setSaving(false)
    }
  }

  function row(review: GuestReview) {
    return <li key={review.id} className="space-y-3 py-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <strong className="break-all">{review.author}</strong>
        <span className="text-sm">{review.rating}/5</span>
        <time dateTime={review.publishedAt} className="text-sm text-muted-foreground">{date.format(new Date(review.publishedAt))}</time>
      </div>
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{review.text}</p>
      <div className="flex flex-wrap gap-2">
        {review.status === "pending" && <Button type="button" className="min-h-11" disabled={saving || loading}
          onClick={() => moderate(review, "publish")}><Check aria-hidden /> Pubblica</Button>}
        <Button type="button" variant="outline" className="min-h-11 text-destructive" disabled={saving || loading}
          onClick={() => moderate(review, "remove")}><Trash2 aria-hidden /> Rimuovi</Button>
      </div>
    </li>
  }

  const pending = items.filter(item => item.status === "pending")
  const published = items.filter(item => item.status === "published")
  const average = published.length
    ? (published.reduce((sum, item) => sum + item.rating, 0) / published.length).toLocaleString("it-IT", { maximumFractionDigits: 1 })
    : null
  return <Card className="min-w-0 gap-4">
    <CardHeader className="px-4 sm:px-6">
      <CardTitle className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="leading-snug">Recensioni ricevute sul sito</h2>
        <Button type="button" variant="outline" className="min-h-11" disabled={loading || saving} onClick={() => load()}>
          <RefreshCw aria-hidden /> Aggiorna
        </Button>
      </CardTitle>
      <CardDescription>Controlla che i commenti non contengano spam o dati personali. Usa gli stessi criteri per tutti i voti, anche per le recensioni critiche.</CardDescription>
    </CardHeader>
    <CardContent className="min-w-0 space-y-3 px-4 sm:px-6">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {loading ? <p role="status" className="text-sm">Verifica delle recensioni…</p>
        : pending.length > 0 ? <>
          <h3 className="font-medium">Da controllare ({pending.length})</h3>
          <ul className="divide-y border-t">{pending.map(row)}</ul>
        </> : !error && <p className="text-sm text-muted-foreground">Nessuna recensione in attesa.</p>}
      {published.length > 0 && <details className="border-t pt-3">
        <summary className="cursor-pointer font-medium">Pubblicate ({published.length}) · Media sul sito {average}/5</summary>
        <ul className="divide-y">{published.map(row)}</ul>
      </details>}
    </CardContent>
  </Card>
}
