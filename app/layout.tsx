import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { SiteHeader } from "@/app/components/SiteHeader";
import { SiteFooter } from "@/app/components/SiteFooter";
import { SiteWhatsappButton } from "@/app/components/SiteWhatsappButton";
import { LeadFormsProvider } from "@/app/components/marketing/LeadFormsProvider";
import { FacebookPixelRoot } from "@/app/components/marketing/FacebookPixelRoot";
import { GoogleAdsTag } from "@/app/components/marketing/GoogleAdsTag";
import { VisitAttributionCapture } from "@/app/components/marketing/VisitAttributionCapture";
import { MicrosoftClarity } from "@/app/utilities/MicrosoftClarity";
import landingPages from "@/app/landing-pages.config";
import {
  INSTAGRAM_URL,
  PHONE_TEL,
  WA_LINK,
} from "@/app/components/site-config";
import {
  DEFAULT_KEYWORDS,
  getSiteUrl,
  LOCAL_SEO,
  SITE_NAME,
  SITE_TAGLINE,
} from "@/lib/seo/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${SITE_NAME} | Limpieza facial y estética en ${LOCAL_SEO.city}`,
    template: `%s | ${SITE_NAME} ${LOCAL_SEO.city}`,
  },
  description: SITE_TAGLINE,
  keywords: [...DEFAULT_KEYWORDS],
  authors: [{ name: "Sofía Nieto", url: siteUrl }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  icons: {
    // Versiones pequeñas: el PNG original pesa 1,25 MB y se bajaba en cada visita.
    icon: { url: "/files/glow-skin-emblem-192.png", sizes: "192x192", type: "image/png" },
    apple: { url: "/files/glow-skin-emblem-180.png", sizes: "180x180", type: "image/png" },
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "es_CO",
    siteName: SITE_NAME,
  },
  twitter: {
    card: "summary_large_image",
  },
  category: "health",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BeautySalon",
      "@id": `${siteUrl}/#local`,
      name: SITE_NAME,
      description: SITE_TAGLINE,
      url: siteUrl,
      telephone: PHONE_TEL,
      image: `${siteUrl}/files/glow-skin-sofia-nieto-aesthetics-logo-square.png`,
      address: {
        "@type": "PostalAddress",
        streetAddress: LOCAL_SEO.addressStreet,
        addressLocality: LOCAL_SEO.city,
        addressRegion: LOCAL_SEO.region,
        postalCode: LOCAL_SEO.postalCode,
        addressCountry: LOCAL_SEO.countryCode,
      },
      geo: {
        "@type": "GeoCoordinates",
        latitude: LOCAL_SEO.latitude,
        longitude: LOCAL_SEO.longitude,
      },
      openingHoursSpecification: [
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
          ],
          opens: "08:00",
          closes: "18:00",
        },
      ],
      sameAs: [INSTAGRAM_URL, WA_LINK],
      areaServed: {
        "@type": "City",
        name: LOCAL_SEO.city,
      },
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      url: siteUrl,
      name: SITE_NAME,
      inLanguage: "es-CO",
      publisher: { "@id": `${siteUrl}/#local` },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Detectar si la ruta actual es una landing page
  // next/navigation sólo funciona en componentes Client, así que necesitamos un wrapper
  // para condicionar el renderizado de header/footer
  return (
    <html
      lang="es-CO"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Script
          id="jsonld-local-business"
          type="application/ld+json"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <LeadFormsProvider>
          <FacebookPixelRoot />
          <GoogleAdsTag />
          <VisitAttributionCapture />
          <MicrosoftClarity />
          <LayoutContent>{children}</LayoutContent>
        </LeadFormsProvider>
      </body>
    </html>
  );
}

// Wrapper Client Component para condicionar header/footer
import React from "react";
function LayoutContent({ children }: { children: React.ReactNode }) {
  // next/navigation sólo en client components
  // fallback: mostrar header/footer si no se puede detectar pathname
  let pathname = "";
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    pathname = typeof window !== "undefined" ? window.location.pathname : "";
  } catch {}
  const isLanding = landingPages.includes(pathname);
  return (
    <>
      {!isLanding && <SiteHeader />}
      <main className="flex-1 w-full min-h-0">{children}</main>
      {!isLanding && <SiteFooter />}
      {!isLanding && <SiteWhatsappButton />}
    </>
  );
}
