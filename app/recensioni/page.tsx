import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import ReviewsSection from "@/components/ReviewsSection"

export default function ReviewsPage() {
  return (
    <>
      <Header />
      <main className="pt-24 pb-16 sm:pt-32 sm:pb-24">
        <ReviewsSection standalone />
      </main>
      <Footer />
    </>
  )
}
