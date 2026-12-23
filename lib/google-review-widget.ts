import { GOOGLE_PLACE_ID } from "@/lib/review-links"

// Public carousel generated at https://www.replyonthefly.com/tools/google-reviews-widget
// No static review seed, minimum rating, account credentials or tracking parameters.
// Isolate the vendor script from the site's origin, cookies, Firebase session and DOM.
export const REVIEW_WIDGET_DOCUMENT = `<!doctype html>
<html><head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' https://www.replyonthefly.com/widget/reviews.js; connect-src https://www.replyonthefly.com https://replyonthefly.com; style-src 'unsafe-inline'; img-src data: https://*.googleusercontent.com https://*.gstatic.com https://www.google.com https://www.replyonthefly.com">
  <style>body{margin:0;font:14px system-ui,sans-serif;color:#103e50}main{display:flow-root}</style>
</head><body>
<main>
  <script src="https://www.replyonthefly.com/widget/reviews.js" data-place-id="${GOOGLE_PLACE_ID}" data-layout="carousel" data-theme="light" data-cta="false" async></script>
</main>
<script>
  new ResizeObserver(([entry]) => {
    const height = Math.ceil(entry.contentRect.height)
    if (height >= 120) parent.postMessage({ type: 'al22:reviews-size', height }, '*')
  }).observe(document.querySelector('main'))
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
