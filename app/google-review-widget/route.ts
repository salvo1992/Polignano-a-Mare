import { REVIEW_WIDGET_DOCUMENT } from "@/lib/google-review-widget"

// Keep the third-party script inside an opaque origin, even on direct navigation.
export function GET() {
  return new Response(REVIEW_WIDGET_DOCUMENT, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": [
        "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox",
        "frame-ancestors 'self'",
        "default-src 'none'",
        "base-uri 'none'",
        "script-src 'unsafe-inline' https://www.replyonthefly.com/widget/reviews.js",
        "connect-src https://www.replyonthefly.com https://replyonthefly.com",
        "style-src 'unsafe-inline'",
        "img-src data: https://*.googleusercontent.com https://*.gstatic.com https://www.google.com https://www.replyonthefly.com",
      ].join("; "),
    },
  })
}
