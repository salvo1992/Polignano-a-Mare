import { PROPERTY } from "@/lib/property"
import { publicPages } from "@/lib/seo"

const lodging = {
  "@context": "https://schema.org",
  "@type": "LodgingBusiness",
  "@id": `${PROPERTY.url}#lodging`,
  name: PROPERTY.name,
  url: PROPERTY.url,
  image: publicPages["/"].image.url,
  telephone: PROPERTY.telephone,
  email: PROPERTY.email,
  address: {
    "@type": "PostalAddress",
    streetAddress: PROPERTY.streetAddress,
    postalCode: "70044",
    addressLocality: "Polignano a Mare",
    addressRegion: "BA",
    addressCountry: "IT",
  },
  geo: { "@type": "GeoCoordinates", latitude: 40.99593, longitude: 17.21941 },
  sameAs: [
    "https://www.instagram.com/al22suite/",
    "https://www.facebook.com/profile.php?id=61562568800816",
    "https://www.tiktok.com/@al22suite",
  ],
  amenityFeature: [
    "Jacuzzi privata",
    "Sauna privata",
    "Piscina sul terrazzo vista mare",
    "Wi-Fi gratuito",
  ].map(name => ({ "@type": "LocationFeatureSpecification", name, value: true })),
  checkinTime: PROPERTY.checkinTime,
  checkoutTime: PROPERTY.checkoutTime,
}

export function LodgingJsonLd() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(lodging).replace(/</g, "\\u003c") }}
    />
  )
}
