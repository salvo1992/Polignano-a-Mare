"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Check, Copy, MessageCircle, QrCode } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { GOOGLE_REVIEW_URL } from "@/lib/review-links"
import { REVIEW_DAYS, reviewChatUrl, reviewGuests, reviewMessage, type ReviewBooking, type ReviewGuest } from "@/lib/review-requests"

const initialMessage = reviewMessage(GOOGLE_REVIEW_URL)
const historyKey = "al22.reviewRequests.v1"
type History = Record<string, number>

// Keep only a digest of the booking ID and an expiry. No phone, name, text or consent is saved.
async function localKey(id: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("al22.review:" + id))
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("")
}

function readHistory(): History {
  const saved = JSON.parse(localStorage.getItem(historyKey) || "{}")
  const history: History = {}
  for (const [key, expires] of Object.entries(saved)) {
    if (/^[a-f0-9]{64}$/.test(key) && typeof expires === "number" && expires > Date.now()) {
      history[key] = expires
    }
  }
  return history
}

function GuestRequest({ guest, message }: { guest: ReviewGuest; message: string }) {
  const [verified, setVerified] = useState(false)
  const [opened, setOpened] = useState(false)
  const [archived, setArchived] = useState(false)
  const [key, setKey] = useState<string | null>(null)

  useEffect(() => { setVerified(false) }, [message])

  useEffect(() => {
    let active = true
    let digest = ""
    const refresh = () => {
      if (!active || !digest) return
      try {
        const hidden = Boolean(readHistory()[digest])
        setArchived(hidden)
        if (hidden) setVerified(false)
        setKey(digest)
      } catch { setKey("") }
    }
    void localKey(guest.id).then(value => {
      digest = value
      refresh()
    }).catch(() => { if (active) setKey("") })
    const update = (event: StorageEvent) => { if (event.key === historyKey) refresh() }
    window.addEventListener("storage", update)
    return () => { active = false; window.removeEventListener("storage", update) }
  }, [guest.id])

  function archive(value: boolean) {
    setArchived(value)
    setVerified(false)
    setOpened(false)
    if (!key) return
    try {
      const history = readHistory()
      if (value) history[key] = Date.now() + REVIEW_DAYS * 86400000
      else delete history[key]
      localStorage.setItem(historyKey, JSON.stringify(history))
    } catch { setKey("") }
  }

  const date = guest.departure.split("-").reverse().join("/")
  const label = `${guest.name}, numero che termina in ${guest.number.slice(-4)}`
  const ready = verified && message && key !== null
  return <li aria-label={label} className="space-y-3 py-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="break-words font-medium">{guest.name} · •••• {guest.number.slice(-4)}</p>
        <p className="text-sm text-muted-foreground">Check-out <time dateTime={guest.departure}>{date}</time></p>
      </div>
      {archived && <span className="flex items-center gap-1 text-sm"><Check aria-hidden className="h-4 w-4" /> Archiviata</span>}
    </div>
    {!archived && !opened && <label className="flex cursor-pointer items-start gap-2 text-sm leading-5">
      <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={verified} disabled={!message || key === null}
        onChange={event => setVerified(event.target.checked)} />
      Ho verificato la partenza, il consenso a ricevere questo messaggio su WhatsApp e che l’invito non sia già stato inviato.
    </label>}
    {opened && <p role="status" className="text-sm">Verifica l’invio in WhatsApp, poi archivia la richiesta.</p>}
    <div className="flex flex-col gap-2 sm:flex-row">
      {!archived && opened && <Button type="button" variant="outline" className="min-h-11" onClick={() => setOpened(false)}>Non ho inviato</Button>}
      {!archived && !opened && (ready
        ? <Button asChild className="min-h-11">
            <a href={reviewChatUrl(guest.number, message)} target="_blank" rel="noopener noreferrer"
              aria-label={`Apri WhatsApp per ${label}`} onClick={() => { setVerified(false); setOpened(true) }}>
              <MessageCircle aria-hidden /> Apri WhatsApp
            </a>
          </Button>
        : <Button type="button" disabled className="min-h-11"><MessageCircle aria-hidden /> Apri WhatsApp</Button>)}
      <Button type="button" className="min-h-11" variant="outline" disabled={key === null}
        aria-label={`${archived ? "Ripristina" : "Archivia"} la richiesta per ${label}`}
        onClick={() => archive(!archived)}>{archived ? "Ripristina" : "Archivia"}</Button>
    </div>
    {key === "" && <p className="text-sm text-muted-foreground">Archivio locale non disponibile. Lo stato si perde chiudendo il pannello.</p>}
  </li>
}

export function ReviewRequests({ bookings, bookingsState = "ready" }: {
  bookings: readonly ReviewBooking[]
  bookingsState?: "loading" | "ready" | "error"
}) {
  const [draft, setDraft] = useState(initialMessage)
  const [notice, setNotice] = useState("")
  const [limit, setLimit] = useState(5)
  const [now, setNow] = useState<Date | null>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    setNow(new Date())
    const timer = window.setInterval(() => setNow(new Date()), 60000)
    return () => window.clearInterval(timer)
  }, [])
  const guests = useMemo(() => now ? reviewGuests(bookings, now) : [], [bookings, now])
  const message = draft.trim()
  async function copy() {
    try {
      await navigator.clipboard.writeText(message)
      setNotice("Testo copiato.")
    } catch {
      editor.current?.select()
      setNotice("Testo selezionato. Usa il comando Copia del dispositivo.")
    }
  }

  return <Card className="min-w-0 gap-4">
    <CardHeader className="px-4 sm:px-6">
      <CardTitle><h2 className="leading-snug">Richiedi una recensione su Google</h2></CardTitle>
      <CardDescription>Modifica il testo e apri una chat alla volta. Solo tu puoi inviare il messaggio da WhatsApp.</CardDescription>
    </CardHeader>
    <CardContent className="min-w-0 space-y-4 px-4 sm:px-6">
      <label className="block space-y-2 text-sm font-medium">
        <span>Messaggio per gli ospiti</span>
        <textarea ref={editor} value={draft} maxLength={1000} rows={5}
          className="block min-h-32 w-full rounded-md border border-input bg-background px-3 py-2 text-base font-normal focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
          onChange={event => { setDraft(event.target.value); setNotice("") }} />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" className="min-h-11" onClick={copy} disabled={!message}>
          <Copy aria-hidden /> Copia testo
        </Button>
        <Button type="button" variant="ghost" className="min-h-11" disabled={draft === initialMessage}
          onClick={() => { setDraft(initialMessage); setNotice("") }}>Ripristina testo</Button>
        <span role="status" className="text-sm">{notice}</span>
      </div>
      <p className="text-sm text-muted-foreground">Il testo è comune a tutte le chat. Se un ospite ti ha lasciato direttamente il recapito e il consenso, puoi copiare l’invito nella sua chat anche se non compare qui.</p>
      <a href="/al22-recensione-google.pdf" target="_blank" rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium underline underline-offset-4">
        <QrCode aria-hidden size={18} className="shrink-0" />
        Stampa il QR per le recensioni Google (PDF A5, italiano e inglese)
      </a>
      <div className="space-y-1 border-t pt-4">
        <h3 className="font-medium">Partenze degli ultimi {REVIEW_DAYS} giorni</h3>
        <p className="text-sm text-muted-foreground">Una richiesta per recapito, dalla partenza più recente. Archivia gli inviti già gestiti. L’archivio è visibile solo in questo browser.</p>
      </div>
      {bookingsState === "error" ? <p role="alert">Non è stato possibile leggere le prenotazioni. Ricarica il pannello per riprovare.</p>
        : !now || bookingsState === "loading" ? <p role="status">Verifica delle partenze…</p> : guests.length === 0
        ? <p className="rounded-md bg-muted p-3 text-sm">Nessun contatto disponibile. Servono un soggiorno confermato e concluso, un numero valido e nessuna esclusione dalle comunicazioni nella prenotazione.</p>
        : <ul className="divide-y border-t">
            {guests.slice(0, limit).map(guest => <GuestRequest
              key={`${guest.id}:${guest.number}:${guest.departure}`} guest={guest} message={message} />)}
          </ul>}
      {bookingsState === "ready" && guests.length > limit && <Button type="button" variant="outline" className="min-h-11 w-full"
        onClick={() => setLimit(count => count + 5)}>Mostra altre partenze</Button>}
    </CardContent>
  </Card>
}
