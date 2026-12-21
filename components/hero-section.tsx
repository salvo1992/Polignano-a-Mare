"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react"
import Link from "next/link"
import { useLanguage } from "@/components/language-provider"
import { photoDescriptions, photos } from "@/lib/property-photos"

export function HeroSection() {
  const [currentSlide, setCurrentSlide] = useState(0)
  const { t, language } = useLanguage()
  const alt = photoDescriptions[language]

  const heroImages = [
    {
      src: photos.coast,
      alt: alt.coast,
      subtitleKey: "heroSubtitle",
    },
    {
      src: photos.pool,
      alt: alt.pool,
      subtitleKey: "heroSubtitle2",
    },
  ]

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % heroImages.length)
    }, 6000)
    return () => clearInterval(timer)
  }, [])

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % heroImages.length)
  }

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + heroImages.length) % heroImages.length)
  }

  return (
    <section className="relative min-h-[100svh] flex items-center justify-center overflow-hidden">
      {heroImages.map((image, index) => (
        <div
          key={index}
          aria-hidden={index !== currentSlide}
          className={`absolute inset-0 transition-all duration-2000 ease-in-out ${
            index === currentSlide ? "opacity-100 scale-100" : "opacity-0 scale-105"
          }`}
        >
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes="100vw"
            className="object-cover"
            priority={index === 0}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/50 to-black/45" />
        </div>
      ))}

      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            className="absolute w-2 h-2 bg-white/20 rounded-full animate-float"
            style={{
              left: `${(i * 37 + 13) % 100}%`,
              top: `${(i * 61 + 7) % 100}%`,
              animationDelay: `${i % 5}s`,
              animationDuration: `${3 + i % 4}s`,
            }}
          />
        ))}
      </div>

      <div className="relative z-10 min-w-0 pt-24 pb-28 sm:px-16">
        <div className="text-center text-white px-4 max-w-5xl mx-auto">
          <div>
            <h1 className="font-roman text-4xl sm:text-5xl md:text-6xl lg:text-7xl leading-tight font-bold mb-6 text-balance drop-shadow-lg">
              {t("heroTitle")}
            </h1>
            <p className="text-xl md:text-3xl mb-8 text-balance drop-shadow-md">
              {t(heroImages[currentSlide].subtitleKey)}
            </p>

            <div
              className="flex items-center justify-center gap-2 mb-8 animate-slide-in-up"
              style={{ animationDelay: "0.8s" }}
            >
              <div className="bg-primary/20 backdrop-blur-sm rounded-full p-2">
                <MapPin className="w-6 h-6 text-primary animate-pulse" />
              </div>
              <span className="text-base sm:text-xl font-medium">Polignano a Mare, Puglia, Italia</span>
            </div>

            <div
              className="flex flex-col sm:flex-row gap-6 justify-center animate-slide-in-up"
              style={{ animationDelay: "1s" }}
            >
              <Button
                asChild
                size="lg"
                className="bg-primary hover:bg-primary/90 text-base md:text-lg px-5 md:px-8 py-6 rounded-full shadow-2xl hover:shadow-primary/25 transition-all duration-300 hover:scale-105"
              >
                <Link href="/prenota">{t("bookYourStay")}</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="border-2 border-white text-white hover:bg-white hover:text-foreground text-base md:text-lg px-5 md:px-8 py-6 rounded-full bg-white/10 backdrop-blur-sm transition-all duration-300 hover:scale-105"
              >
                <Link href="/servizi">{t("discoverMore")}</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Button
        variant="ghost"
        size="icon"
        aria-label={t("previousPhoto")}
        className="absolute left-[calc(50%-6rem)] bottom-8 sm:left-3 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-20 text-white hover:bg-white/20 w-11 h-11 rounded-full backdrop-blur-sm border border-white/20 transition-transform duration-300 hover:scale-110"
        onClick={prevSlide}
      >
        <ChevronLeft className="w-8 h-8" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("nextPhoto")}
        className="absolute right-[calc(50%-6rem)] bottom-8 sm:right-3 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-20 text-white hover:bg-white/20 w-11 h-11 rounded-full backdrop-blur-sm border border-white/20 transition-transform duration-300 hover:scale-110"
        onClick={nextSlide}
      >
        <ChevronRight className="w-8 h-8" />
      </Button>

      <div className="absolute bottom-12 left-1/2 -translate-x-1/2 z-20 flex gap-3">
        {heroImages.map((image, index) => (
          <button
            key={index}
            type="button"
            aria-label={image.alt}
            aria-current={index === currentSlide}
            className={`w-4 h-4 rounded-full transition-all duration-300 ${
              index === currentSlide ? "bg-white scale-125 shadow-lg" : "bg-white/50 hover:bg-white/75 hover:scale-110"
            }`}
            onClick={() => setCurrentSlide(index)}
          />
        ))}
      </div>
    </section>
  )
}

