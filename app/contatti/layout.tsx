import { LodgingJsonLd } from "@/components/lodging-json-ld"
import { pageMetadata } from "@/lib/seo"

export const metadata = pageMetadata("/contatti")

export default function ContactsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LodgingJsonLd />
      {children}
    </>
  )
}
