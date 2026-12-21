import type { Metadata } from "next"
import { PROPERTY } from "./property"

export const SITE_ORIGIN = new URL(PROPERTY.url).origin

const pool = {
  url: `${SITE_ORIGIN}/images/pool.jpg`,
  width: 1024,
  height: 683,
  alt: "Piscina sul terrazzo di AL 22 Suite & Spa a Polignano a Mare",
}

// Keep the sitemap and each page's canonical/social URLs on the same origin.
export const publicPages = {
  "/": {
    title: "Suite con jacuzzi e spa privata a Polignano a Mare | AL 22 Suite & Spa",
    description: `${PROPERTY.name} a Polignano a Mare: suite con jacuzzi e sauna private, piscina sul terrazzo vista mare. Prenota diretto su WhatsApp ${PROPERTY.whatsapp}.`,
    image: pool,
    changeFrequency: "weekly",
    priority: 1,
  },
  "/camere": {
    title: "Le suite a Polignano a Mare | AL 22 Suite & Spa",
    description: "Due suite a Polignano a Mare fino a 4 ospiti: Aquarum con jacuzzi e sauna private, Acies con balcone e 2 bagni. Piscina sul terrazzo vista mare.",
    image: pool,
    changeFrequency: "weekly",
    priority: 0.9,
  },
  "/camere/1": {
    title: "Suite Acies con balcone a Polignano a Mare | AL 22",
    description: "Suite Acies di 35 m² a Polignano a Mare, fino a 4 ospiti, balcone privato e 2 bagni, con piscina panoramica sul terrazzo. Prenota diretto.",
    image: {
      url: `${SITE_ORIGIN}/images/room-1.jpg`,
      width: 1024,
      height: 683,
      alt: "Camera della Suite Acies con volta in pietra e pavimento in cementine",
    },
    changeFrequency: "weekly",
    priority: 0.8,
  },
  "/camere/2": {
    title: "Suite Aquarum con jacuzzi e sauna private | AL 22 Polignano",
    description: "Suite Aquarum di 33 m² a Polignano a Mare con jacuzzi e sauna private, fino a 4 ospiti. La spa privata nel cuore di Polignano: prenota diretto.",
    image: {
      url: `${SITE_ORIGIN}/images/room-2.jpg`,
      width: 576,
      height: 768,
      alt: "Letto matrimoniale sotto la volta in pietra della Suite Aquarum",
    },
    changeFrequency: "weekly",
    priority: 0.8,
  },
  "/servizi": {
    title: "Piscina vista mare, jacuzzi e sauna private | Servizi AL 22",
    description: "Piscina sul terrazzo vista mare, jacuzzi e sauna private, Wi-Fi, concierge e consigli locali a Polignano a Mare. Scopri i servizi di AL 22 Suite & Spa.",
    image: pool,
    changeFrequency: "monthly",
    priority: 0.8,
  },
  "/prenota": {
    title: "Prenota diretto la tua suite a Polignano | AL 22 Suite & Spa",
    description: `Prenota diretto ${PROPERTY.name} a Polignano a Mare e parla con Angelo su WhatsApp ${PROPERTY.whatsapp}. Suite con spa privata e piscina vista mare.`,
    image: pool,
    changeFrequency: "weekly",
    priority: 0.9,
  },
  "/recensioni": {
    title: "Recensioni degli ospiti | AL 22 Suite & Spa Polignano",
    description: "Leggi cosa dicono gli ospiti di AL 22 Suite & Spa a Polignano a Mare: accoglienza, jacuzzi privata, piscina sul terrazzo e posizione centrale.",
    image: pool,
    changeFrequency: "monthly",
    priority: 0.7,
  },
  "/contatti": {
    title: "Contatti e come arrivare | AL 22 Suite & Spa Polignano a Mare",
    description: `${PROPERTY.name}, ${PROPERTY.streetAddress}, 70044 Polignano a Mare. WhatsApp ${PROPERTY.whatsapp}, cellulare ${PROPERTY.telephone}.`,
    image: pool,
    changeFrequency: "monthly",
    priority: 0.7,
  },
  "/cosa-vedere": {
    title: "Cosa vedere a Polignano a Mare e dintorni | AL 22 Suite & Spa",
    description: "Dal centro storico di Polignano a Mare a Lama Monachile, scopri le grotte in barca e i borghi della Costa dei Trulli con la guida di AL 22 Suite & Spa.",
    image: {
      url: `${SITE_ORIGIN}/images/cosa-vedere/lama-monachile.jpg`,
      width: 1200,
      height: 1600,
      alt: "La spiaggia di Lama Monachile tra le scogliere di Polignano a Mare",
    },
    changeFrequency: "monthly",
    priority: 0.7,
  },
} as const

export function pageMetadata(path: keyof typeof publicPages): Metadata {
  const { title, description, image } = publicPages[path]
  const canonical = `${SITE_ORIGIN}${path}`
  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: PROPERTY.name,
      images: [image],
      locale: "it_IT",
      type: "website",
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  }
}
