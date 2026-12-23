"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Check, Copy, MessageCircle, QrCode } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DirectReviewAdmin, prepareGuestInvitation } from "@/components/direct-review-admin"
import { PROPERTY } from "@/lib/property"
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

// Mount only for the confirmed guest. A personal link never survives a change of recipient or consent.
function Invitation({ guest, googleMessage, onOpen }: {
  guest: ReviewGuest
  googleMessage: string
  onOpen: () => void
}) {
  const [message, setMessage] = useState("")
  const [preparing, setPreparing] = useState(false)
  const [error, setError] = useState("")
  const request = useRef<AbortController | null>(null)

  useEffect(() => () => request.current?.abort(), [])

  async function prepare() {
    if (request.current || message) return
    const controller = new AbortController()
    request.current = controller
    setPreparing(true)
    setError("")
    try {
      const url = await prepareGuestInvitation(guest, controller.signal)
      if (!controller.signal.aborted) {
        setMessage(`Grazie per aver soggiornato da ${PROPERTY.name}! Se ti va, ci racconti in due righe com’è andata? Puoi lasciare una recensione sul nostro sito con questo link personale, valido 14 giorni per un solo invio.\n\n${url}`)
      }
    } catch (problem) {
      if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : "Invito non disponibile. Riprova.")
    } finally {
      request.current = null
      if (!controller.signal.aborted) setPreparing(false)
    }
  }

  return <>
    {message ? <div className="w-full min-w-0 space-y-2" role="status">
      <p className="text-sm font-medium">Controlla il messaggio prima di aprire WhatsApp.</p>
      <p className="whitespace-pre-wrap rounded-md bg-muted p-3 text-sm [overflow-wrap:anywhere]">{message}</p>
    </div> : <Button type="button" className="min-h-11" disabled={preparing} onClick={prepare}>
      {preparing ? "Preparazione in corso…" : "Prepara invito per il sito"}
    </Button>}
    {error && <p className="w-full text-sm text-destructive" role="alert">{error}</p>}
    {!preparing && !error && (message || googleMessage) && <Button asChild variant={message ? "default" : "outline"} className="min-h-11">
      <a href={reviewChatUrl(guest.number, message || googleMessage)} target="_blank" rel="noopener noreferrer"
        aria-label={`Apri WhatsApp per ${message ? "il sito" : "Google"}, ${guest.name}, numero che termina in ${guest.number.slice(-4)}`}
        onClick={onOpen}>
        <MessageCircle aria-hidden /> {message ? "Apri WhatsApp per il sito" : "Apri WhatsApp per Google"}
      </a>
    </Button>}
  </>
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
  const ready = verified && key !== null
  return <li aria-label={label} className="space-y-3 py-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="break-words font-medium">{guest.name} · •••• {guest.number.slice(-4)}</p>
        <p className="text-sm text-muted-foreground">Check-out <time dateTime={guest.departure}>{date}</time>{guest.fromBooking && " · Booking.com"}</p>
      </div>
      {archived && <span className="flex items-center gap-1 text-sm"><Check aria-hidden className="h-4 w-4" /> Archiviata</span>}
    </div>
    {!archived && !opened && <label className="flex cursor-pointer items-start gap-2 text-sm leading-5">
      <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={verified} disabled={key === null}
        onChange={event => setVerified(event.target.checked)} />
      Ho verificato la partenza, il consenso esplicito dell’ospite a ricevere questo messaggio su WhatsApp e che l’invito non sia già stato inviato.
    </label>}
    {opened && <p role="status" className="text-sm">Verifica l’invio in WhatsApp, poi archivia la richiesta.</p>}
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      {!archived && opened && <Button type="button" variant="outline" className="min-h-11" onClick={() => setOpened(false)}>Non ho inviato</Button>}
      {!archived && !opened && (ready
        ? <Invitation guest={guest} googleMessage={message} onOpen={() => { setVerified(false); setOpened(true) }} />
        : <Button type="button" disabled className="min-h-11">Prepara invito per il sito</Button>)}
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
  const [bookingOnly, setBookingOnly] = useState(false)
  const [now, setNow] = useState<Date | null>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    setNow(new Date())
    const timer = window.setInterval(() => setNow(new Date()), 60000)
    return () => window.clearInterval(timer)
  }, [])
  // Apply the channel filter only after contact refusals and duplicate stays
  // have been checked across all channels.
  const allGuests = useMemo(() => now ? reviewGuests(bookings, now) : [], [bookings, now])
  const bookingGuests = allGuests.filter(guest => guest.fromBooking)
  const guests = bookingOnly ? bookingGuests : allGuests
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

  return <>
    <DirectReviewAdmin />
    <Card className="min-w-0 gap-4">
      <CardHeader className="px-4 sm:px-6">
        <CardTitle><h2 className="leading-snug">Invita un ospite a scrivere una recensione</h2></CardTitle>
        <CardDescription>Prepara un link personale per il sito oppure scegli Google. Apri una sola chat per ospite e controlla il testo. Solo tu puoi inviarlo da WhatsApp.</CardDescription>
      </CardHeader>
      <CardContent className="min-w-0 space-y-4 px-4 sm:px-6">
        <p className="text-sm">Per scrivere su WhatsApp serve il consenso esplicito dell’ospite, anche quando il numero arriva da un portale di prenotazione.</p>
        <details className="rounded-md border p-3">
          <summary className="cursor-pointer text-sm font-medium">Messaggio per Google e QR da stampare</summary>
          <div className="space-y-3 pt-3">
            <label className="block space-y-2 text-sm font-medium">
              <span>Testo dell’invito per Google</span>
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
            <p className="text-sm text-muted-foreground">Questo testo vale solo per gli inviti Google. Se l’ospite ti ha dato il recapito e il consenso, puoi copiarlo nella sua chat anche se non compare qui.</p>
            <a href="/al22-recensione-google.pdf" target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 text-sm font-medium underline underline-offset-4">
              <QrCode aria-hidden size={18} className="shrink-0" />
              Stampa il QR per le recensioni Google (PDF A5, italiano e inglese)
            </a>
          </div>
        </details>
        <div className="space-y-1 border-t pt-4">
          <h3 className="font-medium">Partenze degli ultimi {REVIEW_DAYS} giorni</h3>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="h-5 w-5 shrink-0" checked={bookingOnly}
              disabled={!now || bookingsState !== "ready"}
              onChange={event => { setBookingOnly(event.target.checked); setLimit(5) }} />
            Solo ospiti Booking.com{now && bookingsState === "ready" && ` (${bookingGuests.length})`}
          </label>
          {bookingOnly && <p className="text-sm">Smoobu importa le prenotazioni. Con l’invito chiedi un nuovo commento per il sito. Le recensioni già scritte su Booking.com restano su Booking.com.</p>}
          <p className="text-sm text-muted-foreground">Una richiesta per recapito, dalla partenza più recente. Archivia gli inviti già gestiti. L’archivio è visibile solo in questo browser.</p>
        </div>
        {bookingsState === "error" ? <p role="alert">Non è stato possibile leggere le prenotazioni. Ricarica il pannello per riprovare.</p>
          : !now || bookingsState === "loading" ? <p role="status">Verifica delle partenze…</p> : guests.length === 0
          ? <p className="rounded-md bg-muted p-3 text-sm">{bookingOnly ? "Nessun contatto Booking.com disponibile." : "Nessun contatto disponibile."} Servono un soggiorno confermato e concluso, un numero valido e nessuna esclusione dalle comunicazioni nella prenotazione.</p>
          : <ul className="divide-y border-t">
              {guests.slice(0, limit).map(guest => <GuestRequest
                key={`${guest.id}:${guest.number}:${guest.departure}`} guest={guest} message={message} />)}
            </ul>}
        {bookingsState === "ready" && guests.length > limit && <Button type="button" variant="outline" className="min-h-11 w-full"
          onClick={() => setLimit(count => count + 5)}>Mostra altre partenze</Button>}
      </CardContent>
    </Card>
  </>
}
