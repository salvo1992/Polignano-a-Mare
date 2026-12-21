import type React from "react"
import type { Metadata } from "next"
import { GeistSans } from "geist/font/sans"
import { GeistMono } from "geist/font/mono"
import { Playfair_Display, Cinzel } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import { LanguageProvider } from "@/components/language-provider"
import { RoomContentProvider } from "@/components/room-content-provider"
import { AuthProvider } from "@/components/auth-provider"
import { CookieConsent } from "@/components/cookie-consent"
import { WhatsAppButton } from "@/components/whatsapp-button"
import { PROPERTY } from "@/lib/property"
import "./globals.css"
export const dynamic = "force-dynamic"
export const revalidate = 0

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
})

const cinzel = Cinzel({
  subsets: ["latin"],
  variable: "--font-cinzel",
  display: "swap",
})

export const metadata: Metadata = {
  metadataBase: new URL(PROPERTY.url),
  title: PROPERTY.name,
  // Only public pages in the sitemap opt in via pageMetadata. This keeps
  // admin, auth, account, checkout and policy pages out of search results.
  robots: { index: false, follow: false },
  icons: {
    icon: { url: "/images/logo22.jpg", type: "image/jpeg" },
    apple: "/images/logo22.jpg",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const gtmId = process.env.NEXT_PUBLIC_GTM_ID?.trim()
  const hasTagManager = /^GTM-(?!X+$)[A-Z0-9]+$/.test(gtmId ?? "")

  return (
    <html lang="it">
      <head>
        {hasTagManager && (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${gtmId}');`,
            }}
          />
        )}
      </head>
      <body
        className={`font-sans ${GeistSans.variable} ${GeistMono.variable} ${playfairDisplay.variable} ${cinzel.variable}`}
      >
        {hasTagManager && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${gtmId}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        )}
        <AuthProvider>
          <LanguageProvider>
            <RoomContentProvider>
              {children}
              <CookieConsent />
              <WhatsAppButton />
            </RoomContentProvider>
          </LanguageProvider>
        </AuthProvider>
        <Analytics />
      </body>
    </html>
  )
}


