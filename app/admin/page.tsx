"use client"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar, BarChart3, Home, Settings, Users, Clock, Euro, Sparkles, TestTube } from "lucide-react"
import { RequireAdmin } from "@/components/route-guards"
import { useEffect, useState } from "react"
import { db } from "@/lib/firebase"
import { collection, onSnapshot, orderBy, query, doc, setDoc, getDoc } from "firebase/firestore"
import { BookingCalendar } from "@/components/booking-calendar"
import { RoomContentManagement } from "@/components/room-content-management"
import { OwnerStorageSettings } from "@/components/owner-storage-settings"
import { RoomStatusToggle } from "@/components/room-status-toggle"
import { GuestsTracking } from "@/components/guests-tracking"
import { SmoobuSyncPanel } from "@/components/smoobu-sync-panel"
import { ReviewRequests } from "@/components/review-requests"
import { ReviewLinksEditor } from "@/components/review-links-editor"
import { SmoobuCredentialsSettings } from "@/components/smoobu-credentials-settings"
import { BookingBlockDates } from "@/components/booking-block-dates"
import { BookingCalendarFiltered } from "@/components/booking-calendar-filtered"
import { AdminSecuritySettings } from "@/components/admin-security-settings"
import { ExtraServicesRequestsAdmin } from "@/components/extra-services-requests-admin"
import type { Booking, Room } from "@/lib/booking-utils"
import { useRoomStatuses } from "@/hooks/use-room-statuses"
import { useRoomPrices } from "@/hooks/use-room-prices"
import { normalizeRoomName } from "@/lib/room-names"

interface BnBSettings {
  checkInTime: string
  checkOutTime: string
  cancellationPolicy: string
}

interface BookingCalendarFilteredProps {
  bookings: Booking[]
  roomId: string
  roomName: string
}

export default function AdminPage() {
  return (
    <RequireAdmin>
      <AdminInner />
    </RequireAdmin>
  )
}

function AdminInner() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [bookingsState, setBookingsState] = useState<"loading" | "ready" | "error">("loading")
  const [storedRooms, setRooms] = useState<Room[]>([])
  const getRoomStatus = useRoomStatuses()
  const { prices: livePrices } = useRoomPrices()
  const rooms = storedRooms.map(room => ({ ...room, status: getRoomStatus(room.id) || room.status }))
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null)
  const [bnbSettings, setBnbSettings] = useState<BnBSettings>({
    checkInTime: "15:00",
    checkOutTime: "10:00",
    cancellationPolicy: "free24h",
  })
  const [savingSettings, setSavingSettings] = useState(false)

  // Normalize price: if totalAmount looks like cents (>1000 for a nightly stay), divide by 100
  const getPrice = (b: any): number => {
    const raw = b.total || b.totalAmount || 0
    const num = typeof raw === "string" ? parseFloat(raw) : raw
    if (isNaN(num)) return 0
    // Smoobu bookings use `total` which is already in euros
    if (b.total) return num
    // Site bookings: if totalAmount > 1000, it was stored in cents (legacy bug)
    if (num > 1000) return Math.round(num / 100)
    return num
  }

  useEffect(() => {
    let unsubB: (() => void) | null = null
    let unsubR: (() => void) | null = null

    try {
      const qb = query(collection(db, "bookings"), orderBy("checkIn", "asc"))
      unsubB = onSnapshot(
        qb,
        (snap) => {
          setBookings(snap.docs.map(d => {
            const booking = { id: d.id, ...d.data() } as Booking
            return { ...booking, roomName: normalizeRoomName(booking.roomName ?? "") }
          }))
          setBookingsState("ready")
        },
        (error) => {
          setBookingsState("error")
          console.error("[v0] Error fetching bookings:", error)
        },
      )

      unsubR = onSnapshot(
        collection(db, "rooms"),
        (snap) => setRooms(snap.docs.map(d => {
          const room = { id: d.id, ...d.data() } as Room
          return { ...room, name: normalizeRoomName(room.name ?? "") }
        })),
        (error) => {
          console.error("[v0] Error fetching rooms:", error)
        },
      )
    } catch (error) {
      setBookingsState("error")
      console.error("[v0] Error setting up Firestore listeners:", error)
    }

    return () => {
      if (unsubB) {
        try {
          unsubB()
        } catch (error) {
          console.error("[v0] Error unsubscribing from bookings:", error)
        }
      }
      if (unsubR) {
        try {
          unsubR()
        } catch (error) {
          console.error("[v0] Error unsubscribing from rooms:", error)
        }
      }
    }
  }, [])

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const settingsDoc = await getDoc(doc(db, "settings", "bnb"))
        if (settingsDoc.exists()) {
          setBnbSettings(settingsDoc.data() as BnBSettings)
        }
      } catch (error) {
        console.error("[v0] Error loading settings:", error)
      }
    }
    loadSettings()
  }, [])

  useEffect(() => {
    if (rooms.length > 0 && !selectedRoomId) {
      setSelectedRoomId(rooms[0].id)
    }
  }, [rooms, selectedRoomId])

  const today = new Date().toISOString().split("T")[0]
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId)
  const currentAndUpcoming = bookings.filter((b) => b.checkOut >= today && b.status !== "cancelled")
  const cancelledBookings = bookings.filter((b) => b.status === "cancelled")
  const recent = currentAndUpcoming.slice(0, 5)
  const bookingComBookings = currentAndUpcoming.filter((b) => b.origin === "booking")
  const airbnbBookings = currentAndUpcoming.filter((b) => b.origin === "airbnb")
  const expediaBookings = currentAndUpcoming.filter((b) => b.origin === "expedia")
  const siteAndDirectBookings = currentAndUpcoming.filter((b) => b.origin === "site" || b.origin === "direct")

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString)
      const day = date.getDate().toString().padStart(2, "0")
      const month = (date.getMonth() + 1).toString().padStart(2, "0")
      const year = date.getFullYear()
      return `${day}/${month}/${year}`
    } catch {
      return dateString
    }
  }

  const saveSettings = async () => {
    setSavingSettings(true)
    try {
      await setDoc(doc(db, "settings", "bnb"), bnbSettings)
      alert("Impostazioni salvate con successo!")
    } catch (error) {
      console.error("[v0] Error saving settings:", error)
      alert("Errore nel salvataggio delle impostazioni")
    } finally {
      setSavingSettings(false)
    }
  }

  return (
    <main className="min-h-screen flex flex-col bg-background">
      <Header />
      <div className="flex-1 pt-20 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-4xl font-bold tracking-tight mb-2">Dashboard Amministratore</h1>
              <p className="text-muted-foreground">Gestisci prenotazioni, stanze e servizi</p>
            </div>
            <Button asChild variant="outline">
              <a href="/admin/payments-test" className="flex items-center gap-2">
                <TestTube className="w-4 h-4" />
                Test Pagamenti
              </a>
            </Button>
          </div>
          <Tabs defaultValue="dashboard" className="space-y-4 sm:space-y-6">
            <TabsList className="grid w-full grid-cols-8 h-auto gap-1 p-1">
              <TabsTrigger aria-label="Dashboard" value="dashboard" className="flex-col sm:flex-row gap-1 py-2 text-xs sm:text-sm">
                <BarChart3 className="h-4 w-4" />
                <span className="hidden sm:inline">Dashboard</span>
              </TabsTrigger>
              <TabsTrigger aria-label="Prenotazioni" value="bookings" className="flex-col sm:flex-row gap-1 py-2 text-xs sm:text-sm">
                <Calendar className="h-4 w-4" />
                <span className="hidden sm:inline">Prenotazioni</span>
              </TabsTrigger>
              <TabsTrigger aria-label="Camere" value="rooms" className="flex-col sm:flex-row gap-1 py-2 text-xs sm:text-sm">
                <Home className="h-4 w-4" />
                <span className="hidden sm:inline">Camere</span>
              </TabsTrigger>
              <TabsTrigger aria-label="Ospiti" value="guests" className="flex-col sm:flex-row gap-1 py-2 text-xs sm:text-sm">
                <Users className="h-4 w-4" />
                <span className="hidden sm:inline">Ospiti</span>
              </TabsTrigger>
              <TabsTrigger aria-label="Prezzi" value="pricing" className="flex-col sm:flex-row gap-1 py-2 text-xs sm:text-sm">
                <Euro className="h-4 w-4" />
                <span className="hidden sm:inline">Prezzi</span>
              </TabsTrigger>
              <TabsTrigger aria-label="Servizi" value="services" className="flex-col sm:flex-row gap-1 py-2 text-xs sm:text-sm">
                <Sparkles className="h-4 w-4" />
                <span className="hidden sm:inline">Servizi</span>
              </TabsTrigger>
              <TabsTrigger aria-label="Impostazioni" value="settings" className="flex-col sm:flex-row gap-1 py-2 text-xs sm:text-sm">
                <Settings className="h-4 w-4" />
                <span className="hidden sm:inline">Impostazioni</span>
              </TabsTrigger>
              <TabsTrigger aria-label="Cancellate" value="cancelled" className="flex-col sm:flex-row gap-1 py-2 text-xs sm:text-sm">
                <Clock className="h-4 w-4" />
                <span className="hidden sm:inline">Cancellate</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="dashboard" className="space-y-4 sm:space-y-6">
              <SmoobuSyncPanel />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Prenotazioni Totali</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold">{currentAndUpcoming.length}</div>
                    <p className="text-xs text-muted-foreground mt-1">Correnti e future</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Badge className="bg-blue-600 text-white text-xs">Booking.com</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold">{bookingComBookings.length}</div>
                    <p className="text-xs text-muted-foreground mt-1">Da Booking.com</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Badge className="bg-pink-600 text-white text-xs">Airbnb</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold">{airbnbBookings.length}</div>
                    <p className="text-xs text-muted-foreground mt-1">Da Airbnb</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Badge className="bg-yellow-600 text-white text-xs">Expedia</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold">{expediaBookings.length}</div>
                    <p className="text-xs text-muted-foreground mt-1">Da Expedia</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Badge className="bg-emerald-600 text-white text-xs">Sito / Dirette</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold">{siteAndDirectBookings.length}</div>
                    <p className="text-xs text-muted-foreground mt-1">Dal sito web e dirette</p>
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Prenotazioni Recenti</CardTitle>
                    <CardDescription>Ultime 5 prenotazioni correnti/future</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {recent.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Nessuna prenotazione corrente o futura</p>
                      ) : (
                        recent.map((b) => (
                          <div
                            key={b.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-muted/30 rounded-lg"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate">
                                {b.guestFirst || b.firstName || "Nome"} {b.guestLast || b.lastName || "non disponibile"}
                              </p>
                              <p className="text-xs text-muted-foreground truncate">
                                {b.roomName} • {formatDate(b.checkIn)} → {formatDate(b.checkOut)}
                              </p>
                            </div>
                            <div className="flex items-center justify-between sm:justify-end sm:flex-col sm:items-end gap-2">
                              <Badge
                                className={`text-xs text-white ${
                                  b.origin === "booking"
                                    ? "bg-blue-600"
                                    : b.origin === "airbnb"
                                      ? "bg-pink-600"
                                      : b.origin === "expedia"
                                        ? "bg-yellow-600"
                                        : "bg-emerald-600"
                                }`}
                              >
                                {b.origin === "direct" ? "Diretta" : b.origin}
                              </Badge>
                              <p className="text-sm font-medium">€{getPrice(b)}</p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Stato Camere</CardTitle>
                    <CardDescription>Stato attuale delle camere</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {rooms.map((r) => (
                        <div
                          key={r.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-muted/30 rounded-lg"
                        >
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{r.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {r.capacity} ospiti • {livePrices[r.id] ? `€${livePrices[r.id]}/notte oggi · Smoobu` : "Tariffa da verificare"}
                            </p>
                          </div>
                          <Badge
                            className={
                              r.status === "available"
                                ? "bg-green-600 text-xs"
                                : r.status === "booked"
                                  ? "bg-red-600 text-xs"
                                  : "bg-yellow-600 text-xs"
                            }
                          >
                            {r.status === "available"
                              ? "Disponibile"
                              : r.status === "booked"
                                ? "Prenotata"
                                : "Manutenzione"}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="bookings" className="space-y-4 sm:space-y-6">
              <BookingCalendar />

              <Card>
                <CardHeader>
                  <CardTitle className="font-cinzel text-primary">Tutte le Prenotazioni</CardTitle>
                  <CardDescription>Gestisci tutte le prenotazioni correnti e future</CardDescription>
                </CardHeader>
                <CardContent>
                  <Tabs defaultValue="all" className="space-y-4">
                    <TabsList className="w-full justify-start overflow-x-auto flex-nowrap">
                      <TabsTrigger value="all" className="whitespace-nowrap">
                        Tutte ({currentAndUpcoming.length})
                      </TabsTrigger>
                      <TabsTrigger value="booking" className="whitespace-nowrap">
                        Booking.com ({bookingComBookings.length})
                      </TabsTrigger>
                      <TabsTrigger value="airbnb" className="whitespace-nowrap">
                        Airbnb ({airbnbBookings.length})
                      </TabsTrigger>
                      <TabsTrigger value="expedia" className="whitespace-nowrap">
                        Expedia ({expediaBookings.length})
                      </TabsTrigger>
                      <TabsTrigger value="site" className="whitespace-nowrap">
                        Sito / Dirette ({siteAndDirectBookings.length})
                      </TabsTrigger>
                      <TabsTrigger aria-label="Cancellate" value="cancelled" className="whitespace-nowrap">
                        Cancellate ({cancelledBookings.length})
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="all" className="space-y-3">
                      {currentAndUpcoming.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Nessuna prenotazione corrente o futura</p>
                      ) : (
                        currentAndUpcoming.map((b) => (
                          <div
                            key={b.id}
                            className="flex flex-col gap-2 p-3 sm:p-4 border rounded-lg hover:bg-muted/30 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">
                                  {b.guestFirst || b.firstName || "Nome non disponibile"}{" "}
                                  {b.guestLast || b.lastName || ""}
                                </p>
                                <p className="text-sm text-muted-foreground truncate">
                                  {b.email} • {b.phone}
                                </p>
                              </div>
                              <div className="flex gap-2 flex-shrink-0">
                                <Badge
                                  className={`text-xs text-white ${
                                    b.origin === "booking"
                                      ? "bg-blue-600"
                                      : b.origin === "airbnb"
                                        ? "bg-pink-600"
                                        : b.origin === "expedia"
                                          ? "bg-yellow-600"
                                          : "bg-emerald-600"
                                  }`}
                                >
                                  {b.origin === "direct" ? "Diretta" : b.origin}
                                </Badge>
                                <Badge className="text-xs">€{getPrice(b)}</Badge>
                              </div>
                            </div>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-sm text-muted-foreground">
                              <span className="truncate">{b.roomName}</span>
                              <span className="text-xs sm:text-sm">
                                {formatDate(b.checkIn)} → {formatDate(b.checkOut)}
                              </span>
                              {b.origin === "site" && b.services && b.services.length > 0 && (
                                <span className="text-xs text-primary">+ {b.services.join(", ")}</span>
                              )}
                              {b.origin === "site" && (!b.services || b.services.length === 0) && (
                                <span className="text-xs text-muted-foreground">Senza servizi aggiuntivi</span>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </TabsContent>

                    <TabsContent value="booking" className="space-y-3">
                      {bookingComBookings.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Nessuna prenotazione da Booking.com</p>
                      ) : (
                        bookingComBookings.map((b) => (
                          <div
                            key={b.id}
                            className="flex flex-col gap-2 p-3 sm:p-4 border rounded-lg hover:bg-muted/30 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">
                                  {b.guestFirst || b.firstName || "Nome non disponibile"}{" "}
                                  {b.guestLast || b.lastName || ""}
                                </p>
                                <p className="text-sm text-muted-foreground truncate">
                                  {b.email} • {b.phone}
                                </p>
                              </div>
                              <div className="flex gap-2 flex-shrink-0">
                                <Badge className="bg-blue-600 text-xs">Booking.com</Badge>
                                <Badge className="text-xs">€{getPrice(b)}</Badge>
                              </div>
                            </div>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-sm text-muted-foreground">
                              <span className="truncate">{b.roomName}</span>
                              <span className="text-xs sm:text-sm">
                                {formatDate(b.checkIn)} → {formatDate(b.checkOut)}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </TabsContent>

                    <TabsContent value="airbnb" className="space-y-3">
                      {airbnbBookings.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Nessuna prenotazione da Airbnb</p>
                      ) : (
                        airbnbBookings.map((b) => (
                          <div
                            key={b.id}
                            className="flex flex-col gap-2 p-3 sm:p-4 border rounded-lg hover:bg-muted/30 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">
                                  {b.guestFirst || b.firstName || "Nome non disponibile"}{" "}
                                  {b.guestLast || b.lastName || ""}
                                </p>
                                <p className="text-sm text-muted-foreground truncate">
                                  {b.email} • {b.phone}
                                </p>
                              </div>
                              <div className="flex gap-2 flex-shrink-0">
                                <Badge className="bg-pink-600 text-xs">Airbnb</Badge>
                                <Badge className="text-xs">€{getPrice(b)}</Badge>
                              </div>
                            </div>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-sm text-muted-foreground">
                              <span className="truncate">{b.roomName}</span>
                              <span className="text-xs sm:text-sm">
                                {formatDate(b.checkIn)} → {formatDate(b.checkOut)}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </TabsContent>

                    <TabsContent value="expedia" className="space-y-3">
                      {expediaBookings.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Nessuna prenotazione da Expedia</p>
                      ) : (
                        expediaBookings.map((b) => (
                          <div
                            key={b.id}
                            className="flex flex-col gap-2 p-3 sm:p-4 border rounded-lg hover:bg-muted/30 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">
                                  {b.guestFirst || (b as any).firstName || "Nome non disponibile"}{" "}
                                  {b.guestLast || (b as any).lastName || ""}
                                </p>
                                <p className="text-sm text-muted-foreground truncate">
                                  {b.email} • {b.phone}
                                </p>
                              </div>
                              <div className="flex gap-2 flex-shrink-0">
                                <Badge className="bg-yellow-600 text-white text-xs">Expedia</Badge>
                                <Badge className="text-xs">€{getPrice(b)}</Badge>
                              </div>
                            </div>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-sm text-muted-foreground">
                              <span className="truncate">{b.roomName}</span>
                              <span className="text-xs sm:text-sm">
                                {formatDate(b.checkIn)} → {formatDate(b.checkOut)}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </TabsContent>

                    <TabsContent value="site" className="space-y-3">
                      {siteAndDirectBookings.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Nessuna prenotazione dal sito web o diretta</p>
                      ) : (
                        siteAndDirectBookings.map((b) => (
                          <div
                            key={b.id}
                            className="flex flex-col gap-2 p-3 sm:p-4 border rounded-lg hover:bg-muted/30 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">
                                  {b.guestFirst || (b as any).firstName || "Nome non disponibile"}{" "}
                                  {b.guestLast || (b as any).lastName || ""}
                                </p>
                                <p className="text-sm text-muted-foreground truncate">
                                  {b.email} • {b.phone}
                                </p>
                              </div>
                              <div className="flex gap-2 flex-shrink-0">
                                <Badge className="bg-emerald-600 text-white text-xs">
                                  {b.origin === "direct" ? "Diretta" : "Sito Web"}
                                </Badge>
                                <Badge className="text-xs">€{getPrice(b)}</Badge>
                              </div>
                            </div>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-sm text-muted-foreground">
                              <span className="truncate">{b.roomName}</span>
                              <span className="text-xs sm:text-sm">
                                {formatDate(b.checkIn)} → {formatDate(b.checkOut)}
                              </span>
                              {b.services && b.services.length > 0 && (
                                <span className="text-xs text-primary">+ {b.services.join(", ")}</span>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </TabsContent>

                    <TabsContent value="cancelled" className="space-y-3">
                      {cancelledBookings.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Nessuna prenotazione cancellata</p>
                      ) : (
                        cancelledBookings.map((b) => (
                          <div
                            key={b.id}
                            className="flex flex-col gap-2 p-3 sm:p-4 border border-destructive/30 rounded-lg bg-destructive/5 hover:bg-destructive/10 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">
                                  {b.firstName || b.guestFirst || "Nome non disponibile"}{" "}
                                  {b.lastName || b.guestLast || ""}
                                </p>
                                <p className="text-sm text-muted-foreground truncate">
                                  {b.email} • {b.phone}
                                </p>
                              </div>
                              <div className="flex gap-2 flex-shrink-0 flex-wrap">
                                <Badge variant="destructive" className="text-xs">
                                  CANCELLATA
                                </Badge>
                                <Badge
                                  className={`text-xs text-white ${
                                    b.origin === "booking"
                                      ? "bg-blue-600"
                                      : b.origin === "airbnb"
                                        ? "bg-pink-600"
                                        : b.origin === "expedia"
                                          ? "bg-yellow-600"
                                          : "bg-emerald-600"
                                  }`}
                                >
                                  {b.origin === "direct" ? "Diretta" : b.origin}
                                </Badge>
                                <Badge className="text-xs line-through">€{getPrice(b)}</Badge>
                              </div>
                            </div>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 text-sm text-muted-foreground">
                              <span className="truncate">{b.roomName}</span>
                              <span className="text-xs sm:text-sm">
                                {formatDate(b.checkIn)} → {formatDate(b.checkOut)}
                              </span>
                            </div>
                            {b.refundAmount !== undefined && b.refundAmount > 0 && (
                              <div className="text-xs text-green-600 font-semibold">
                                Rimborso da elaborare: €{Number.parseFloat(b.refundAmount.toString()).toFixed(2)}
                              </div>
                            )}
                            {b.penalty !== undefined && b.penalty > 0 && (
                              <div className="text-xs text-destructive font-semibold">
                                Penale applicata: €{Number.parseFloat(b.penalty.toString()).toFixed(2)}
                              </div>
                            )}
                            <div className="text-xs text-muted-foreground">
                              Cancellata il:{" "}
                              {b.cancelledAt ? new Date(b.cancelledAt.toDate()).toLocaleDateString("it-IT") : "N/A"}
                            </div>
                          </div>
                        ))
                      )}
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="rooms" className="space-y-4 sm:space-y-6">
              <RoomContentManagement />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                {rooms.map((room) => (
                  <RoomStatusToggle key={room.id} room={room} />
                ))}
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="font-cinzel text-primary">Calendario Camere</CardTitle>
                  <CardDescription>Visualizza le prenotazioni per camera</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex gap-2 flex-wrap">
                      <Button
                        variant={selectedRoomId === null ? "default" : "outline"}
                        onClick={() => setSelectedRoomId(null)}
                        className="flex-1 sm:flex-none"
                      >
                        Tutte le Camere
                      </Button>
                      {rooms.map((room) => (
                        <Button
                          key={room.id}
                          variant={selectedRoomId === room.id ? "default" : "outline"}
                          onClick={() => setSelectedRoomId(room.id)}
                          className="flex-1 sm:flex-none"
                        >
                          {room.name}
                        </Button>
                      ))}
                    </div>

                    {selectedRoomId && selectedRoom ? (
                      <BookingCalendarFiltered
                        bookings={bookings}
                        roomId={selectedRoomId}
                        roomName={selectedRoom.name}
                      />
                    ) : (
                      <BookingCalendar />
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="guests" className="space-y-4 sm:space-y-6">
              <GuestsTracking />
            </TabsContent>

            <TabsContent value="pricing" className="space-y-4 sm:space-y-6">
              <Card><CardHeader><CardTitle>Tariffe gestite da Smoobu</CardTitle></CardHeader><CardContent>Modifica prezzi e soggiorno minimo nella sezione Prezzi di Smoobu. Il sito legge le tariffe per ogni notte del soggiorno; stagioni e sconti del vecchio listino locale non vengono più applicati. I supplementi già previsti dal sito restano separati.</CardContent></Card>
            </TabsContent>

            <TabsContent value="services" className="space-y-4 sm:space-y-6">
              <ExtraServicesRequestsAdmin />
            </TabsContent>

            <TabsContent value="settings" className="space-y-4 sm:space-y-6">
              <OwnerStorageSettings />
              <SmoobuCredentialsSettings />

              <SmoobuSyncPanel />
              <ReviewLinksEditor />
              <ReviewRequests bookings={bookings} bookingsState={bookingsState} />

              <BookingBlockDates />

              <AdminSecuritySettings />

              <Card>
                <CardHeader>
                  <CardTitle className="font-cinzel text-primary">Impostazioni B&B</CardTitle>
                  <CardDescription>Configura le impostazioni dinamiche del B&B</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-4 pb-6 border-b">
                    <h3 className="text-sm font-semibold text-muted-foreground">Informazioni Fisse</h3>
                    <div>
                      <Label className="text-muted-foreground">Nome (fisso)</Label>
                      <Input
                        className="mt-2 bg-muted/50 cursor-not-allowed"
                        value="AL 22 Suite & SPA LUXURY EXPERIENCE"
                        disabled
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <Label className="text-muted-foreground">Indirizzo</Label>
                        <Input className="mt-2 bg-muted/50 cursor-not-allowed" value="Vico Gelso I n 22" disabled />
                      </div>
                      <div>
                        <Label className="text-muted-foreground">Telefono</Label>
                        <Input className="mt-2 bg-muted/50 cursor-not-allowed" value="+39 375 701 7689" disabled />
                      </div>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">Email</Label>
                      <Input className="mt-2 bg-muted/50 cursor-not-allowed" value="progetlocale@gmail.com" disabled />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-primary">Impostazioni Dinamiche</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="checkIn">
                          <Clock className="w-4 h-4 inline mr-2" />
                          Check-in
                        </Label>
                        <Input
                          id="checkIn"
                          type="time"
                          className="mt-2"
                          value={bnbSettings.checkInTime}
                          onChange={(e) => setBnbSettings({ ...bnbSettings, checkInTime: e.target.value })}
                        />
                      </div>
                      <div>
                        <Label htmlFor="checkOut">
                          <Clock className="w-4 h-4 inline mr-2" />
                          Check-out
                        </Label>
                        <Input
                          id="checkOut"
                          type="time"
                          className="mt-2"
                          value={bnbSettings.checkOutTime}
                          onChange={(e) => setBnbSettings({ ...bnbSettings, checkOutTime: e.target.value })}
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="cancellation">Politica di Cancellazione</Label>
                      <Select
                        value={bnbSettings.cancellationPolicy}
                        onValueChange={(value) => setBnbSettings({ ...bnbSettings, cancellationPolicy: value })}
                      >
                        <SelectTrigger id="cancellation" className="mt-2">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="free24h">Cancellazione gratuita fino a 24h</SelectItem>
                          <SelectItem value="free48h">Cancellazione gratuita fino a 48h</SelectItem>
                          <SelectItem value="free7days">Cancellazione gratuita fino a 7 giorni</SelectItem>
                          <SelectItem value="nonRefundable">Non rimborsabile</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button onClick={saveSettings} disabled={savingSettings} className="w-full sm:w-auto">
                      {savingSettings ? "Salvataggio..." : "Salva Impostazioni"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
      <Footer />
    </main>
  )
}

