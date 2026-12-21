import { notFound } from "next/navigation"
import { isRoomId } from "@/lib/room-content"
import { pageMetadata } from "@/lib/seo"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { RoomDetails } from "@/components/room-details"
import { RoomGallery } from "@/components/room-gallery"
import { BookingWidget } from "@/components/booking-widget"
import { RelatedRooms } from "@/components/related-rooms"

interface RoomPageProps {
  params: {
    id: string
  }
}

export function generateMetadata({ params }: RoomPageProps) {
  if (!isRoomId(params.id)) notFound()
  return pageMetadata(`/camere/${params.id}`)
}

export default function RoomPage({ params }: RoomPageProps) {
  if (!isRoomId(params.id)) notFound()
  return (
    <main className="min-h-screen">
      <Header />

      <div className="pt-20">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 py-12">
            {/* Room Content */}
            <div className="lg:col-span-2">
              <RoomGallery roomId={params.id} />
              <RoomDetails roomId={params.id} />
            </div>

            {/* Booking Sidebar */}
            <div className="lg:col-span-1">
              <div className="sticky top-24">
                <BookingWidget roomId={params.id} />
              </div>
            </div>
          </div>

          <RelatedRooms currentRoomId={params.id} />
        </div>
      </div>

      <Footer />
    </main>
  )
}
