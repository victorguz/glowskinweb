import type { Metadata } from "next";
import { Cormorant_Garamond, Montserrat, Playfair_Display } from "next/font/google";
import { LimpiezaFacialLanding } from "@/app/components/marketing/LimpiezaFacialLanding";
import { quickLandings } from "@/lib/landings/quick-landings";

const config = quickLandings["limpieza-facial"];

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-montserrat",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-playfair",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500"],
  style: ["italic"],
  variable: "--font-cormorant",
});

export const metadata: Metadata = {
  title: config.metadata.title,
  description: config.metadata.description,
  robots: { index: false, follow: true },
};

export default function LimpiezaFacialLandingPage() {
  return (
    <LimpiezaFacialLanding
      fontClassName={`${montserrat.variable} ${playfair.variable} ${cormorant.variable}`}
    />
  );
}
