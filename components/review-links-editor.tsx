"use client"

import { useEffect, useRef, useState } from "react"
import { ExternalLink, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { auth } from "@/lib/firebase"
import { GOOGLE_REVIEWS_URL, getGoogleReviewLinkKey, isGoogleReviewLink, type ReviewLink } from "@/lib/review-links"

const limit = 12
const romeDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" })
type List = { revision: number; items: ReviewLink[] }
type Row = ReviewLink & { id: number; monthOnly: boolean }
class RevisionConflict extends Error {}

async function request(payload?: List): Promise<List> {
  const user = auth.currentUser
  if (!user) throw new Error("Accedi come amministratore per gestire le recensioni.")
  const token = await user.getIdToken()
  const response = await fetch("/api/admin/review-links", {
    method: payload ? "PUT" : "GET",
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}`, ...(payload && { "Content-Type": "application/json" }) },
    body: payload ? JSON.stringify(payload) : undefined,
  })
  if (response.status === 409) throw new RevisionConflict()
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.error || "Operazione non riuscita. Riprova.")
  if (!Number.isSafeInteger(data?.revision) || data.revision < 0 || !Array.isArray(data.items) ||
      data.items.length > limit || !data.items.every((item: ReviewLink) => item &&
        typeof item.url === "string" && typeof item.date === "string" &&
        (item.topic === undefined || typeof item.topic === "string") &&
        (item.rating === undefined || validRating(item.rating)))) {
    throw new Error("Non è stato possibile leggere l’elenco. Riprova.")
  }
  return data
}

function validRating(value: number) {
  return Number.isInteger(value) && value >= 1 && value <= 5
}

function toItem(row: Row): ReviewLink {
  const date = row.monthOnly ? row.date.slice(0, 7) : row.date.length === 7 ? "" : row.date
  const topic = row.topic?.trim()
  const url = getGoogleReviewLinkKey(row.url) ?? row.url.trim()
  return { date, url, ...(topic && { topic }), ...(row.rating !== undefined && { rating: row.rating }) }
}

function validate(items: ReviewLink[], today: string) {
  const seen = new Set<string>()
  for (const [index, item] of items.entries()) {
    const label = `Recensione ${index + 1}.`
    const key = getGoogleReviewLinkKey(item.url)
    if (!isGoogleReviewLink(item.url) || !key) return `${label} Incolla il link di condivisione di Google Maps.`
    if (seen.has(key)) return `${label} Questo link è già presente.`
    seen.add(key)
    const date = item.date.length === 7 ? item.date + "-01" : item.date
    if (!/^20\d{2}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date || date > today) {
      return `${label} Inserisci il giorno o il mese di pubblicazione, senza date future.`
    }
    if (item.topic && (item.topic.length > 48 || /https?:|www\.|[@<>\u0000-\u001f\u007f]/i.test(item.topic))) {
      return `${label} Usa un argomento di massimo 48 caratteri, senza link o indirizzi.`
    }
    if (item.rating !== undefined && !validRating(item.rating)) return `${label} Inserisci un voto da 1 a 5 stelle.`
  }
  return ""
}

function Preview({ url }: { url: string }) {
  return isGoogleReviewLink(url) ? <a href={url} target="_blank" rel="noopener noreferrer"
    className="inline-flex min-h-11 items-center gap-1 text-sm font-medium underline underline-offset-4">
    Anteprima <ExternalLink size={15} aria-hidden />
  </a> : null
}

export function ReviewLinksEditor() {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<List | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [conflict, setConflict] = useState(false)
  const [backup, setBackup] = useState<ReviewLink[]>([])
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const nextId = useRef(0)
  const scrollArea = useRef<HTMLDivElement>(null)
  const today = romeDate.format(new Date())
  const items = rows.map(toItem)
  const dirty = saved && (items.length !== saved.items.length || items.some((item, index) => {
    const prior = saved.items[index]
    return item.date !== prior.date || item.url !== prior.url || item.topic !== prior.topic || item.rating !== prior.rating
  }))
  const unsaved = open && (dirty || backup.length > 0)

  useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = "" }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [unsaved])

  function makeRow(item: ReviewLink): Row {
    return { ...item, id: ++nextId.current, monthOnly: item.date.length === 7 }
  }

  function edit(next: Row[]) {
    setRows(next)
    setError("")
    setNotice("")
  }

  async function sync(publish = false) {
    if (busy) return
    if (publish) {
      if (!saved || !dirty || conflict) return
      const problem = validate(items, today)
      if (problem) { setError(problem); return }
      if (!items.length && !window.confirm("Rimuovere tutti i link dal sito? Le recensioni resteranno su Google.")) return
    }
    setBusy(true)
    setError("")
    setNotice("")
    try {
      const result = await request(publish && saved ? {
        revision: saved.revision,
        items: [...items].sort((a, b) => b.date.localeCompare(a.date)),
      } : undefined)
      // On conflict, start with the latest list and keep the previous draft for manual recovery.
      setBackup(conflict ? items : [])
      setConflict(false)
      setSaved(result)
      setRows(result.items.map(makeRow))
      if (publish) setNotice("Elenco salvato. I link sono aggiornati sul sito.")
      else if (conflict && !items.length) setNotice("Elenco aggiornato. Controlla di nuovo i link da rimuovere.")
      scrollArea.current?.scrollTo(0, 0)
    } catch (e) {
      if (e instanceof RevisionConflict) setConflict(true)
      else setError(e instanceof Error ? e.message : "Operazione non riuscita. Riprova.")
    } finally { setBusy(false) }
  }

  function toggle(value: boolean) {
    if (busy) return
    if (!value && unsaved && !window.confirm("Uscire senza salvare? Le modifiche alla bozza andranno perse.")) return
    setOpen(value)
    if (value) void sync()
    else {
      setSaved(null)
      setRows([])
      setConflict(false)
      setBackup([])
    }
  }

  function add(item: ReviewLink = { url: "", date: "" }) {
    if (rows.length >= limit) return
    const row = makeRow(item)
    edit([row, ...rows])
    requestAnimationFrame(() => scrollArea.current?.querySelector<HTMLInputElement>(`#review-url-${row.id}`)?.focus())
  }

  return <Card className="min-w-0 py-4">
    <CardContent className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
      <div className="max-w-2xl space-y-1">
        <h2 className="font-semibold">Recensioni Google</h2>
        <p className="text-sm text-muted-foreground">
          Il sito controlla ogni ora i commenti di Google tramite ReplyOnTheFly e presenta per primi i più recenti disponibili.
          Senza una scheda collegata, Google ne seleziona fino a cinque per pertinenza. “Gestisci link” serve solo
          per le valutazioni in evidenza.
        </p>
        <a href="https://www.replyonthefly.com/tools/google-reviews-widget" target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1 py-1 text-sm underline underline-offset-4">
          Come funziona il carosello <ExternalLink size={14} aria-hidden />
        </a>
        <p className="text-sm text-muted-foreground">
          Per ricevere più commenti in ordine di data, chi gestisce la scheda Google può
          {" "}<a href="https://www.replyonthefly.com/signup?intent=website_widget" target="_blank" rel="noopener noreferrer"
            className="font-medium underline underline-offset-4">collegare AL 22 al piano gratuito</a>.
          Controlla i permessi di gestione richiesti da Google. Per il carosello non servono risposte automatiche.
        </p>
      </div>
      <Dialog open={open} onOpenChange={toggle}>
        <Button asChild className="min-h-11" variant="outline"><DialogTrigger>Gestisci link</DialogTrigger></Button>
        <DialogContent className="flex max-h-[92dvh] w-[95vw] max-w-3xl flex-col gap-0 overflow-hidden rounded-xl p-0">
          <DialogHeader className="border-b p-4 pr-10 text-left">
            <DialogTitle>Valutazioni Google in evidenza</DialogTitle>
            <DialogDescription>Le due più recenti tra quelle inserite appariranno per prime. Questi link sono facoltativi e non cambiano il carosello.</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 space-y-4 overflow-y-auto p-4" ref={scrollArea}>
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li><a href={GOOGLE_REVIEWS_URL} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4">Apri le recensioni su Google</a> e ordina per <strong>Più recenti</strong>.</li>
              <li>Apri il menu della singola recensione e scegli <strong>Condividi</strong>, poi <strong>Copia link</strong>.</li>
              <li>Premi <strong>Aggiungi</strong>, incolla il link e indica la data. Se conosci solo il mese, seleziona “Solo mese”.</li>
              <li>Con <strong>Anteprima</strong> verifica che si apra la recensione di AL 22 Suite &amp; Spa a Polignano a Mare. Riporta solo le stelle che vedi. Se manca il commento, lascia vuoto l’argomento.</li>
            </ol>
            {busy && !saved && <p role="status">Caricamento dei link…</p>}
            {saved && <fieldset disabled={busy || conflict} className="min-w-0 space-y-3">
              {backup.length > 0 && <details open className="rounded-lg border p-3 text-sm">
                <summary className="cursor-pointer font-medium">Bozza precedente</summary>
                <p className="my-2">Sotto trovi l’elenco aggiornato. Recupera le modifiche che vuoi tenere e ripeti le eventuali rimozioni prima di salvare.</p>
                {backup.map(item => {
                  const index = items.findIndex(entry => entry.url === item.url)
                  const same = index >= 0 && items[index].date === item.date && items[index].topic === item.topic &&
                    items[index].rating === item.rating
                  return <div key={item.url} className="flex flex-wrap items-center gap-2 border-t py-1">
                    <span className="break-words">{item.date} {item.rating && `· ${item.rating}/5`} {item.topic}</span>
                    <Preview url={item.url} />
                    <Button type="button" variant="outline" disabled={same || (index < 0 && rows.length >= limit)}
                      onClick={() => index < 0 ? add(item) : edit(rows.map((row, i) => i === index ? makeRow(item) : row))}>
                      {same ? "Presente" : "Recupera"}
                    </Button>
                  </div>
                })}
              </details>}
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm">{rows.length} di {limit} link</p>
                <Button type="button" variant="outline" className="min-h-11" disabled={rows.length >= limit} onClick={() => add()}>
                  <Plus aria-hidden /> Aggiungi
                </Button>
              </div>
              {rows.length === limit && <p className="text-sm">Rimuovi un link per aggiungerne uno nuovo.</p>}
              {rows.map((row, index) => {
                const update = (patch: Partial<Row>) => edit(rows.map(entry => entry.id === row.id ? { ...entry, ...patch } : entry))
                const url = items[index].url
                const invalid = url.length > 0 && !isGoogleReviewLink(url)
                return <fieldset key={row.id} className="min-w-0 space-y-3 rounded-lg border p-3 text-sm">
                  <legend className="px-1 font-semibold">Recensione {index + 1}</legend>
                  <label className="block space-y-1">
                    <span>Link della recensione</span>
                    <Input id={`review-url-${row.id}`} type="url" autoComplete="off" spellCheck={false} aria-invalid={invalid}
                      placeholder="https://maps.app.goo.gl/…" value={row.url} onChange={event => update({ url: event.target.value })} />
                  </label>
                  {invalid && <p className="break-words text-destructive">Usa il link condiviso da maps.app.goo.gl o share.google.</p>}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap justify-between gap-2">
                        <label htmlFor={`review-date-${row.id}`}>Data su Google</label>
                        <label className="flex items-center gap-1.5">
                          <input type="checkbox" checked={row.monthOnly} onChange={event => update({ monthOnly: event.target.checked })} />
                          Solo mese
                        </label>
                      </div>
                      <Input id={`review-date-${row.id}`} type={row.monthOnly ? "month" : "date"}
                        min={row.monthOnly ? "2000-01" : "2000-01-01"} max={row.monthOnly ? today.slice(0, 7) : today}
                        placeholder={row.monthOnly ? "AAAA-MM" : "AAAA-MM-GG"}
                        value={items[index].date} onChange={event => update({ date: event.target.value })} />
                    </div>
                    <label className="block min-w-0 space-y-1">
                      <span>Voto su Google (facoltativo)</span>
                      <select className="block h-10 w-full rounded-md border border-input bg-background px-2 text-base sm:text-sm"
                        value={row.rating ?? ""} onChange={event => update({ rating: event.target.value ? Number(event.target.value) : undefined })}>
                        <option value="">Nessun voto indicato</option>
                        {[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value} {value === 1 ? "stella" : "stelle"}</option>)}
                      </select>
                    </label>
                    <label className="block min-w-0 space-y-1 sm:col-span-2">
                      <span>Argomento facoltativo</span>
                      <Input maxLength={48} placeholder="Senza nomi o testi copiati" value={row.topic ?? ""}
                        onChange={event => update({ topic: event.target.value })} />
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Preview url={url} />
                    <Button type="button" variant="ghost" className="ml-auto min-h-11" aria-label={`Rimuovi recensione ${index + 1}`}
                      onClick={() => {
                        if ((!url && !row.date && !row.topic && !row.rating) || window.confirm("Rimuovere questo link dalla bozza?")) {
                          edit(rows.filter(entry => entry.id !== row.id))
                        }
                      }}>
                      <Trash2 aria-hidden /> Rimuovi
                    </Button>
                  </div>
                </fieldset>
              })}
            </fieldset>}
          </div>
          <div className="space-y-2 border-t p-4 text-sm">
            {error && <p role="alert" className="break-words text-destructive">{error}</p>}
            {conflict && <p role="alert">Un altro amministratore ha aggiornato l’elenco. Ricaricalo per confrontare le modifiche. La tua bozza resterà disponibile.</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p role="status">{busy ? (saved && !conflict ? "Salvataggio…" : "") : notice || (dirty ? "Modifiche non salvate" : "")}</p>
              <div className="ml-auto flex flex-wrap gap-2">
                <Button type="button" variant="ghost" className="min-h-11" disabled={busy} onClick={() => toggle(false)}>Chiudi</Button>
                {!saved || conflict
                  ? <Button type="button" className="min-h-11" disabled={busy} onClick={() => void sync()}>
                      {busy ? "Caricamento…" : conflict ? "Ricarica e confronta" : "Riprova"}
                    </Button>
                  : <Button type="button" className="min-h-11" disabled={!dirty || busy} onClick={() => void sync(true)}>Salva sul sito</Button>}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </CardContent>
  </Card>
}
