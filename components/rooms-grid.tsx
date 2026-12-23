"use client"

import { useRoomContent } from "@/components/room-content-provider"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Users, Bed, Bath, Mountain, Heart, Share2 } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { useRoomPrices } from "@/hooks/use-room-prices"

const SITE_URL = "https://22suite.ekobit.it" as const

export function RoomsGrid() {
  const { t } = useLanguage()
  const { rooms } = useRoomContent()
  const { prices, loading } = useRoomPrices()

  const [favorites, setFavorites] = useState<string[]>(() => {
    if (typeof window === "undefined") return []
    try {
      const raw = localStorage.getItem("favoritesRooms")
      return raw ? (JSON.parse(raw) as (string | number)[]).map(String) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem("favoritesRooms", JSON.stringify(favorites))
    } catch {}
  }, [favorites])

  const toggleFavorite = (roomId: string) => {
    setFavorites((prev) => (prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId]))
  }

  const getRoomUrl = (roomId: string) => `${SITE_URL}/camere/${roomId}`

  const getWhatsAppHref = (room: (typeof rooms)[number]) => {
    const price = prices[room.id] || 0
    const text = `${t("checkAvailability")}: ${room.name}
${getRoomUrl(room.id)}

${price > 0 ? `${t("pricePerNightLabel")} €${price}${t("perNight")}` : "Verifica tariffa per le date selezionate"}`
    return `https://wa.me/?text=${encodeURIComponent(text)}`
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-10">
      {rooms.map((room) => {
        const isFav = favorites.includes(room.id)
        const waHref = getWhatsAppHref(room)
        const price = prices[room.id] || 0

        return (
          <div
            key={room.id}
            className="card-invisible group overflow-hidden hover:shadow-xl transition-all duration-300"
          >
            <div className="relative overflow-hidden">
              <Image
                src={room.images[0] || "/placeholder.svg"}
                alt={room.photos[0].alt}
                width={400}
                height={300}
                className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-500"
              />

              <div className="absolute top-4 left-4 flex flex-col gap-2">
                {room.featured && <Badge className="bg-primary text-primary-foreground">{t("mostRequested")}</Badge>}
                {!room.available && <Badge variant="destructive">{t("roomNotAvailable")}</Badge>}
                {false /* Smoobu has no comparison price */ && <Badge className="bg-green-600 text-white">{t("specialOffer")}</Badge>}
              </div>

              <div className="absolute top-4 right-4 flex flex-col gap-2">
                <Button
                  size="icon"
                  variant="secondary"
                  className="w-8 h-8 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => toggleFavorite(room.id)}
                  aria-pressed={isFav}
                  aria-label={isFav ? t("removeFromFavorites") : t("addToFavorites")}
                >
                  <Heart className={`w-4 h-4 ${isFav ? "fill-red-500 text-red-500" : ""}`} />
                </Button>

                <Button
                  asChild
                  size="icon"
                  variant="secondary"
                  className="w-8 h-8 opacity-0 group-hover:opacity-100 transition-opacity"
                  aria-label={t("shareOnWhatsApp")}
                >
                  <a href={waHref} target="_blank" rel="noopener noreferrer">
                    <Share2 className="w-4 h-4" />
                  </a>
                </Button>
              </div>

              <div className="absolute bottom-4 right-4 bg-black/80 text-white px-3 py-2 rounded-lg">
                <div className="text-right">
                  {false /* Smoobu has no comparison price */ && (
                    <div className="text-xs line-through opacity-75">€{room.originalPrice}</div>
                  )}
                  <div className="font-bold">
                    {loading ? "..." : price > 0 ? `€${price}` : "Verifica tariffa"}
                    {t("perNight")}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6">
              <h3 className="mb-2 font-display text-xl font-bold text-foreground group-hover:text-primary transition-colors">
                {room.name}
              </h3>

              <p className="text-muted-foreground mb-4 text-sm line-clamp-2">{room.description}</p>

              <div className="grid grid-cols-2 gap-4 mb-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Users className="w-4 h-4" />
                  <span>
                    {room.guests} {t("guests")}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Bed className="w-4 h-4" />
                  <span>
                    {room.beds} {t(room.beds === 1 ? "bed" : "beds")}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Bath className="w-4 h-4" />
                  <span>
                    {room.bathrooms} {t(room.bathrooms === 1 ? "bathroom" : "bathrooms")}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Mountain className="w-4 h-4" />
                  <span>{room.size} m²</span>
                </div>
              </div>

              <div className="flex gap-2">
                <Button asChild className="flex-1" disabled={!room.available}>
                  <Link href={`/camere/${room.id}`}>{room.available ? t("viewDetails") : t("roomNotAvailable")}</Link>
                </Button>
                <Button asChild variant="outline" className="flex-1 bg-transparent" disabled={!room.available}>
                  <Link href={`/prenota?room=${room.id}`}>{t("bookRoom")}</Link>
                </Button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
