"use client"

import Link from "next/link"
import { useRoomContent } from "@/components/room-content-provider"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Users, Bed, Bath, Mountain, MessageSquareText, Check, MapPin, Clock } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { PROPERTY } from "@/lib/property"

interface RoomDetailsProps {
  roomId: string
}

export function RoomDetails({ roomId }: RoomDetailsProps) {
  const { t } = useLanguage()

  const { rooms } = useRoomContent()
  const room = rooms.find(item => item.id === roomId)
  if (!room) return null
  const amenities = room.amenities.map(name => ({ icon: Check, name }))

  const policies = {
    checkIn: PROPERTY.checkinWindow,
    checkOut: PROPERTY.checkoutTime,
    cancellation: t("policyCancellation"),
    smoking: t("policyNoSmoking"),
    pets: t("policyNoPets"),
    children: t("policyChildren"),
  }

  const roomName = room.name
  const roomDescription = room.description
  const roomLongDescription = room.longDescription

  return (
    <div className="space-y-8">
      {/* Room Header */}
      <div>
        <h1 className="font-display text-3xl font-bold text-foreground mb-2">{roomName}</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-4 text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <MapPin aria-hidden="true" className="w-4 h-4" />
            {t("room")} {roomId}
          </span>
          <Link
            href="/recensioni"
            className="inline-flex items-center gap-2 py-1 font-medium text-foreground underline underline-offset-4 hover:decoration-2 focus-visible:outline-offset-4 dark:text-cyan-100"
          >
            <MessageSquareText aria-hidden="true" className="w-4 h-4 shrink-0" />
            {t("guestReviewLink")}
          </Link>
        </div>

        <p className="text-muted-foreground text-lg leading-relaxed mb-6">{roomDescription}</p>
      </div>

      {/* Room Specs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mountain className="w-5 h-5" />
            {t("roomDetails")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="text-center">
              <Users className="w-8 h-8 mx-auto mb-2 text-primary" />
              <div className="font-semibold">{room.guests}</div>
              <div className="text-sm text-muted-foreground">{t("guests")}</div>
            </div>
            <div className="text-center">
              <Bed className="w-8 h-8 mx-auto mb-2 text-primary" />
              <div className="font-semibold">{room.beds}</div>
              <div className="text-sm text-muted-foreground">{t(room.beds === 1 ? "bed" : "beds")}</div>
            </div>
            <div className="text-center">
              <Bath className="w-8 h-8 mx-auto mb-2 text-primary" />
              <div className="font-semibold">{room.bathrooms}</div>
              <div className="text-sm text-muted-foreground">{t(room.bathrooms === 1 ? "bathroom" : "bathrooms")}</div>
            </div>
            <div className="text-center">
              <Mountain className="w-8 h-8 mx-auto mb-2 text-primary" />
              <div className="font-semibold">{room.size} m²</div>
              <div className="text-sm text-muted-foreground">{t("size")}</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Amenities */}
      <Card>
        <CardHeader>
          <CardTitle>{t("amenitiesAndComfort")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {amenities.map((amenity, index) => (
              <div key={index} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                <amenity.icon className="w-5 h-5 text-primary mt-0.5" />
                <div>
                  <div className="font-medium">{amenity.name}</div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Policies */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            {t("policiesAndHours")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold mb-2">{t("checkIn")}</h4>
              <p className="text-muted-foreground">{policies.checkIn}</p>
            </div>
            <div>
              <h4 className="font-semibold mb-2">{t("checkOut")}</h4>
              <p className="text-muted-foreground">{policies.checkOut}</p>
            </div>
          </div>

          <Separator />

          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="font-medium">{t("cancellation")}:</span>
              <span className="text-muted-foreground">{policies.cancellation}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-medium">{t("smoking")}:</span>
              <span className="text-muted-foreground">{policies.smoking}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-medium">{t("pets")}:</span>
              <span className="text-muted-foreground">{policies.pets}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-medium">{t("children")}:</span>
              <span className="text-muted-foreground">{policies.children}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Long Description */}
      <Card>
        <CardHeader>
          <CardTitle>{t("fullDescription")}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground leading-relaxed whitespace-pre-line">{roomLongDescription}</p>
        </CardContent>
      </Card>
    </div>
  )
}
