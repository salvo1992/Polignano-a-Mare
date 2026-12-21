export const initialDescriptions = {
  "1": "Immergiti nel lusso della nostra Suite Acies con Balcone Vista Mare, dove l'eleganza incontra il comfort. Perfetta per famiglie o gruppi, questa spaziosa suite di 35m² offre una vista mozzafiato sul mare e sui luoghi storici di Polignano. Rilassati sul tuo balcone privato mentre ammiri il tramonto sulla costa pugliese, o goditi un momento di relax nella piscina panoramica all'ultimo piano. Ogni dettaglio è stato curato per offrirti un'esperienza indimenticabile.",
  "2": "Scopri il paradiso del relax nella nostra Suite Aquarum con Jacuzzi e Sauna Private. Questa elegante suite di 33m² è un'oasi di tranquillità, dotata di una lussuosa vasca idromassaggio privata e sauna per momenti di puro benessere. La vista panoramica sul mare e sulla città vecchia ti lascerà senza fiato, mentre gli arredi raffinati e i servizi premium garantiscono un soggiorno da sogno. Perfetta per coppie in cerca di romanticismo e relax assoluto.",
}

// Keep the original file order and recognize only the previous captions of these exact assets.
export const initialPhotoGalleries = {
  "1": [
    { src: "/images/room-1.jpg", alt: "Letto matrimoniale della Suite Acies sotto un arco in pietra, con pavimento in cementine", previousAlt: "Suite Acies con Balcone" },
    { src: "/camera/camera4.jpg", alt: "Piscina sul terrazzo al tramonto, con i tetti di Polignano a Mare sullo sfondo", previousAlt: "Vista mare dal balcone" },
    { src: "/polignano-old-town-view.jpg", alt: "Veduta aerea del centro storico di Polignano a Mare sulla scogliera", previousAlt: "Vista centro storico" },
    { src: "/camera/camera1.jpg", alt: "Piscina all’aperto sul terrazzo accanto alla chiesa di Polignano a Mare", previousAlt: "Piscina panoramica" },
    { src: "/polignano-sunset-terrace.jpg", alt: "Case a picco sul mare a Polignano a Mare al tramonto", previousAlt: "Terrazza al tramonto" },
    { src: "/polignano-beach-cliffs.jpg", alt: "Scogliere, barche e case bianche lungo la costa di Polignano a Mare", previousAlt: "Spiaggia e scogliere" },
    { src: "/polignano-historic-center.jpg", alt: "Vicolo tra le case bianche del centro storico di Polignano a Mare con vista sul mare", previousAlt: "Centro storico" },
    { src: "/polignano-adriatic-coast.jpg", alt: "Passeggiata lungo le scogliere affacciate sull’Adriatico", previousAlt: "Costa adriatica" },
    { src: "/camera/camera6.jpg", alt: "Salotto all’aperto con divani sul terrazzo panoramico", previousAlt: "Camera spaziosa" },
    { src: "/camera/camera8.jpg", alt: "Bagno con due lavabi, specchio illuminato e parete in pietra", previousAlt: "Camera spaziosa" },
    { src: "/camera/camera9.jpg", alt: "Accappatoi accanto alla porta in vetro della sauna", previousAlt: "Camera spaziosa" },
    { src: "/camera/camera11.jpg", alt: "Zona notte con soffitto a volta, letto matrimoniale e soggiorno", previousAlt: "Camera spaziosa" },
    { src: "/camera/camera15.jpg", alt: "Bagno con sanitari sospesi e doccia rivestita di piastrelle verdi", previousAlt: "Camera con vista" },
  ],
  "2": [
    { src: "/images/room-2.jpg", alt: "Letto matrimoniale della Suite Aquarum sotto la volta in pietra", previousAlt: "Suite Aquarum con Idromassaggio" },
    { src: "/images/spa.jpg", alt: "Vasca idromassaggio privata illuminata di blu nella Suite Aquarum", previousAlt: "Vasca idromassaggio" },
    { src: "/camera/camera18.jpg", alt: "Interno della sauna in legno della Suite Aquarum", previousAlt: "Sauna privata" },
    { src: "/camera/camera17.jpg", alt: "Getti d’acqua nella vasca idromassaggio illuminata", previousAlt: "Camera romantica" },
    { src: "/polignano-sea-panorama.jpg", alt: "Vista sul mare tra le case sulla scogliera di Polignano a Mare", previousAlt: "Panorama sul mare" },
    { src: "/polignano-cala-porto.jpg", alt: "Barche ormeggiate tra le case del borgo", previousAlt: "Cala Porto" },
    { src: "/polignano-lama-monachile.jpg", alt: "Belvedere sul mare tra le case di Polignano a Mare", previousAlt: "Lama Monachile" },
    { src: "/camera/camera5.jpg", alt: "Salottino con divano verde, archi in pietra e pavimento in cementine", previousAlt: "Polignano di notte" },
    { src: "/camera/camera.jpg", alt: "Camera matrimoniale con arco in pietra e appendiabiti dorato", previousAlt: "Camera con vista" },
    { src: "/camera/camera3.jpg", alt: "Bagno della Suite Aquarum con vasca idromassaggio e doppio lavabo", previousAlt: "Camera con vista" },
    { src: "/camera/camera6.jpg", alt: "Salotto all’aperto con divani sul terrazzo panoramico", previousAlt: "Camera con vista" },
    { src: "/camera/camera7.jpg", alt: "Zona notte con TV nella nicchia in pietra e appendiabiti dorato", previousAlt: "Camera con vista" },
    { src: "/camera/camera16.jpg", alt: "Doccia con parete in vetro e sanitari sospesi", previousAlt: "Camera con vista" },
  ],
}

const originalPhotos = Object.values(initialPhotoGalleries).flat()

export function resolvePhotoAlt(src: string | undefined, alt: string) {
  const match = originalPhotos.find(photo => photo.src === src && (!alt || photo.previousAlt === alt))
  return match?.alt ?? alt
}
