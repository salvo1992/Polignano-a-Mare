import { Header } from "@/components/header"
import { HeroSection } from "@/components/hero-section"
import { ServicesSection } from "@/components/services-section"
import { RoomsPreview } from "@/components/rooms-preview"
import { StorySection } from "@/components/story-section"
import ReviewsSection from "@/components/ReviewsSection"
import { Footer } from "@/components/footer"
import { LodgingJsonLd } from "@/components/lodging-json-ld"
import { pageMetadata } from "@/lib/seo"
import { getPublicReviewLinks } from "@/lib/review-links-server"
import { getPublicReviews } from "@/lib/public-reviews-server"

export const metadata = pageMetadata("/")

export default async function HomePage() {
  const [items, reviews] = await Promise.all([getPublicReviewLinks(), getPublicReviews()])
  return (
    <main className="min-h-screen">
      <LodgingJsonLd />
      <Header />
      <HeroSection />
      <StorySection />
      <ServicesSection />
      <RoomsPreview />
      <ReviewsSection items={items} reviews={reviews} className="mb-16" />
      <Footer />
    </main>
  )
}
