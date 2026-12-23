import { GOOGLE_PLACE_ID } from "@/lib/review-links"

// Public carousel generated at https://www.replyonthefly.com/tools/google-reviews-widget
// No static review seed, minimum rating, account credentials or tracking parameters.
// Isolate the vendor script from the site's origin, cookies, Firebase session and DOM.
export const REVIEW_WIDGET_DOCUMENT = `<!doctype html>
<html><head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <style>body{margin:0;font:14px system-ui,sans-serif;color:#103e50}main{display:flow-root}</style>
</head><body>
<main>
  <script src="https://www.replyonthefly.com/widget/reviews.js" data-place-id="${GOOGLE_PLACE_ID}" data-layout="carousel" data-theme="light" data-cta="false" crossorigin="anonymous" async></script>
</main>
<script>
  const box = document.querySelector('main')
  let last = 0
  function reportSize() {
    // Measure rendered content, excluding the placeholder reserved by the widget.
    const widget = box.querySelector('script + *')
    if (!widget || widget.style.minHeight) return
    const height = Math.ceil(box.getBoundingClientRect().height)
    if (height < 120 || height === last) return
    last = height
    parent.postMessage({ type: 'al22:reviews-size', height }, '*')
  }
  window.addEventListener('load', reportSize)
  new MutationObserver(reportSize).observe(box, { attributes:true, subtree:true, childList:true })
  if ('ResizeObserver' in window) new ResizeObserver(reportSize).observe(box)
  reportSize()
</script>
</body></html>`

export function reviewFrameHeight(data: unknown): number | null {
  if (!data || typeof data !== "object" || !("type" in data) || data.type !== "al22:reviews-size" ||
      !("height" in data) || typeof data.height !== "number" || !Number.isSafeInteger(data.height) || data.height < 120) {
    return null
  }
  return Math.min(data.height + 2, 1200)
}

export function hasReviewConsent(raw: string | null, savedAt: string | null) {
  if (!raw || !savedAt) return false
  const age = Date.now() - Date.parse(savedAt)
  if (!(age >= 0 && age < 360 * 24 * 60 * 60 * 1000)) return false
  try {
    return JSON.parse(raw)?.externalReviews === true
  } catch {
    return false
  }
}
