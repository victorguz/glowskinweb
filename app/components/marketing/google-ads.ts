'use client';

/**
 * Etiqueta de Google (Google Ads).
 *
 * Todo se activa con variables de entorno de Amplify; sin ellas no se carga nada y estas
 * funciones no hacen nada:
 * - NEXT_PUBLIC_GOOGLE_ADS_ID              «AW-XXXXXXXXX», el ID de la cuenta.
 * - NEXT_PUBLIC_GOOGLE_ADS_WHATSAPP_LABEL  etiqueta de la conversión «Clic en WhatsApp».
 *
 * La cita agendada y la venta NO se marcan aquí: Vyva las sube a Google Ads desde el
 * servidor («Vyva · Cita agendada» y «Vyva · Venta pagada», en Más herramientas › Google
 * Ads), con el gclid que guarda la reserva. Marcarlas también aquí las contaría dos veces.
 */
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export const GOOGLE_ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID?.trim() || '';
const WHATSAPP_LABEL = process.env.NEXT_PUBLIC_GOOGLE_ADS_WHATSAPP_LABEL?.trim() || '';

function gtag(...args: unknown[]): void {
  if (typeof window === 'undefined' || !GOOGLE_ADS_ID) return;
  window.gtag?.(...args);
}

/** Evento para el dataLayer (útil si más adelante se usa Tag Manager o GA4). */
export function pushDataLayer(event: string, params: Record<string, unknown> = {}): void {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, ...params });
}

/** Conversión secundaria: abrió WhatsApp para escribirnos. */
export function trackGoogleAdsWhatsapp(): void {
  if (!WHATSAPP_LABEL) return;
  gtag('event', 'conversion', { send_to: `${GOOGLE_ADS_ID}/${WHATSAPP_LABEL}` });
}
