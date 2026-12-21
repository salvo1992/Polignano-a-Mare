import { z } from "zod"
import { ROOMS } from "./rooms-data"
import { initialDescriptions, initialPhotoGalleries, resolvePhotoAlt } from "./room-content-defaults"
import { correctSuiteSpelling, normalizeRoomName } from "./room-names"
import { publicPhoto } from "./property-photos"

export const MAX_ROOM_PHOTOS = 30
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024
export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024
export const ROOM_IDS = ["1", "2"] as const
export type RoomId = (typeof ROOM_IDS)[number]

const text = (max: number) => z.string().trim().max(max)
const fields = {
  name: z.string().transform(normalizeRoomName).pipe(text(120).min(1, "Inserisci il nome della camera")),
  description: text(1200).min(1, "Inserisci una descrizione").transform(correctSuiteSpelling),
  longDescription: text(10000).transform(correctSuiteSpelling),
  beds: z.number().int().min(1).max(10),
  bathrooms: z.number().int().min(1).max(10),
  size: z.number().positive().max(1000),
  amenities: z.array(text(100).min(1).transform(correctSuiteSpelling)).max(40),
}
const caption = text(160).transform(correctSuiteSpelling)
function withPhotoCaption<T extends { src?: string; alt: string }>(photo: T) {
  return { ...photo, alt: resolvePhotoAlt(photo.src, photo.alt) }
}
export const photoSchema = z.object({ src: text(2048).min(1), alt: caption }).strict()
  .transform(withPhotoCaption)
export const roomContentSchema = z.object({
  ...fields,
  revision: z.number().int().nonnegative(),
  photos: z.array(photoSchema).min(1, "Mantieni almeno una foto").max(MAX_ROOM_PHOTOS),
}).strict()
export const roomDraftSchema = z.object({
  ...fields,
  revision: z.number().int().nonnegative(),
  photos: z.array(z.object({
    src: text(2048).min(1).optional(),
    upload: z.string().regex(/^photo-[a-zA-Z0-9-]+$/).optional(),
    alt: caption,
  }).strict().refine(p => Boolean(p.src) !== Boolean(p.upload), "Foto non valida").transform(withPhotoCaption))
    .min(1, "Mantieni almeno una foto").max(MAX_ROOM_PHOTOS),
}).strict()

export type RoomContent = z.infer<typeof roomContentSchema> & { id: RoomId }
export type RoomDraft = z.infer<typeof roomDraftSchema>
export type RoomPhoto = z.infer<typeof photoSchema>

export function isRoomId(id: string): id is RoomId {
  return ROOM_IDS.includes(id as RoomId)
}

export const DEFAULT_ROOM_CONTENT: RoomContent[] = ROOMS.map(room => ({
  id: room.id,
  revision: 0,
  name: room.name,
  description: initialDescriptions[room.id],
  longDescription: initialDescriptions[room.id],
  beds: room.beds,
  bathrooms: room.bathrooms,
  size: room.size,
  amenities: [...room.amenities],
  photos: initialPhotoGalleries[room.id].map(({ src, alt }) => ({ src, alt })),
}))

export function resolveRoomContent(id: RoomId, stored: unknown): RoomContent {
  const parsed = roomContentSchema.safeParse(stored)
  return parsed.success ? { ...parsed.data, id } : DEFAULT_ROOM_CONTENT.find(room => room.id === id)!
}

// Past bookings can contain a previous suite name or only an amenity.
export function getBookingCover(roomName: string) {
  const name = normalizeRoomName(roomName || "")
  const id = /aquarum|idromassaggio|jacuzzi/i.test(name) ? "2" : "1"
  const { src, alt } = DEFAULT_ROOM_CONTENT.find(room => room.id === id)!.photos[0]
  return { src: publicPhoto(src), alt }
}

export function withRoomContent(content: RoomContent) {
  const original = ROOMS.find(room => room.id === content.id)!
  const photos = content.photos.map((photo, index) => ({
    ...photo,
    src: publicPhoto(photo.src),
    alt: photo.alt || `${content.name}, foto ${index + 1}`,
  }))
  return { ...original, ...content, photos, images: photos.map(photo => photo.src), available: true }
}
