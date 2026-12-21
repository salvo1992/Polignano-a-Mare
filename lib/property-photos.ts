// Only map bundled photos for public display. Keep the original URLs for
// the editor and leave administrator uploads untouched.
export const photos = {
  coast: "/images/centro-storico-polignano-a-mare.webp",
  pool: "/images/piscina-terrazzo-al22.webp",
  spa: "/images/idromassaggio-al22.webp",
  acies: "/images/camera-suite-acies.webp",
  aquarum: "/images/camera-suite-aquarum.webp",
}

export function publicPhoto(src: string) {
  switch (src) {
    case "/images/room-1.jpg": return photos.acies
    case "/images/room-2.jpg": return photos.aquarum
    case "/images/pool.jpg": return photos.pool
    case "/images/spa1.jpg": return photos.spa
    case "/images/bb-hero.jpg": return photos.coast
    default: return src
  }
}

export const photoDescriptions = {
  it: {
    coast: "Le case del centro storico di Polignano a Mare sulle scogliere dell’Adriatico",
    pool: "Piscina sul terrazzo di AL 22 Suite & Spa tra i tetti di Polignano a Mare",
    spa: "Getti d’acqua e luci blu nella vasca idromassaggio di AL 22 Suite & Spa",
    acies: "Letto matrimoniale sotto la volta in pietra della Suite Acies",
  },
  en: {
    coast: "Houses in the old town of Polignano a Mare on the Adriatic cliffs",
    pool: "Rooftop pool at AL 22 Suite & Spa above the old town of Polignano a Mare",
    spa: "Water jets and blue lighting in the hot tub at AL 22 Suite & Spa",
    acies: "Double bed beneath the vaulted stone ceiling in Suite Acies",
  },
  fr: {
    coast: "Maisons du centre historique de Polignano a Mare sur les falaises de l’Adriatique",
    pool: "Piscine sur le toit d’AL 22 Suite & Spa à Polignano a Mare",
    spa: "Jets d’eau et éclairage bleu dans le bain à remous d’AL 22 Suite & Spa",
    acies: "Lit double sous la voûte en pierre de la suite Acies",
  },
  es: {
    coast: "Casas del casco antiguo de Polignano a Mare sobre los acantilados del Adriático",
    pool: "Piscina en la azotea de AL 22 Suite & Spa en Polignano a Mare",
    spa: "Chorros de agua y luces azules en el jacuzzi de AL 22 Suite & Spa",
    acies: "Cama doble bajo la bóveda de piedra de la suite Acies",
  },
  de: {
    coast: "Häuser der Altstadt von Polignano a Mare auf den Klippen der Adria",
    pool: "Pool auf der Dachterrasse von AL 22 Suite & Spa in Polignano a Mare",
    spa: "Wasserdüsen und blaues Licht im Whirlpool von AL 22 Suite & Spa",
    acies: "Doppelbett unter dem Steingewölbe der Suite Acies",
  },
}
