"use client"

import { MessageCircle } from "lucide-react"
import { useLanguage } from "./language-provider"
import { PROPERTY } from "@/lib/property"

const labels = {
  it: ["Contattaci su WhatsApp", "Ciao! Vorrei informazioni su AL 22 Suite & Spa."],
  en: ["Contact us on WhatsApp", "Hello! I’d like information about AL 22 Suite & Spa."],
  fr: ["Contactez-nous sur WhatsApp", "Bonjour, je souhaite des informations sur AL 22 Suite & Spa."],
  es: ["Contáctanos por WhatsApp", "¡Hola! Me gustaría recibir información sobre AL 22 Suite & Spa."],
  de: ["Kontakt über WhatsApp", "Hallo! Ich hätte gerne Informationen zu AL 22 Suite & Spa."],
}

export function WhatsAppButton() {
  const { language } = useLanguage()
  const [label, message] = labels[language]

  return (
    <a
      href={`${PROPERTY.whatsappUrl}?text=${encodeURIComponent(message)}`}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-24 right-4 z-40 flex items-center rounded-full bg-[#138747] p-3 text-white shadow-lg transition-shadow hover:shadow-xl md:bottom-8 md:right-8 group"
      aria-label={label}
    >
      <MessageCircle aria-hidden="true" className="size-6 md:size-7" />
      <span className="hidden max-w-0 overflow-hidden whitespace-nowrap text-sm font-medium transition-all duration-300 md:block md:group-hover:max-w-xs md:group-hover:pl-2 md:group-focus-visible:max-w-xs md:group-focus-visible:pl-2">
        {label}
      </span>
    </a>
  )
}
