import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import ReviewsSection from "@/components/ReviewsSection"
import { getPublicReviewLinks } from "@/lib/review-links-server"

export default async function ReviewsPage() {
  const items = await getPublicReviewLinks()
  return (
    <>
      <Header />
      <main className="pt-24 pb-16 sm:pt-32 sm:pb-24">
        <ReviewsSection standalone items={items} />
      </main>
      <Footer />
    </>
  )
}
