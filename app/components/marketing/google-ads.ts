'use client';

/**
 * Etiqueta de Google (Google Ads).
 *
 * Todo se activa con variables de entorno de Amplify; sin ellas no se carga nada y estas
 * funciones no hacen nada:
 * - NEXT_PUBLIC_GOOGLE_ADS_ID              «AW-XXXXXXXXX», el ID de la cuenta.
 * - NEXT_PUBLIC_GOOGLE_ADS_BOOKING_LABEL   etiqueta de la conversión «Cita agendada».
 * - NEXT_PUBLIC_GOOGLE_ADS_WHATSAPP_LABEL  etiqueta de la conversión «Clic en WhatsApp».
 *
 * La atribución al clic del anuncio (gclid) la lleva la propia etiqueta en su cookie, así
 * que basta con disparar la conversión en esta web.
 */
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export const GOOGLE_ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID?.trim() || '';
const BOOKING_LABEL = process.env.NEXT_PUBLIC_GOOGLE_ADS_BOOKING_LABEL?.trim() || '';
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

/** Conversión principal: la cita quedó creada en Vyva. */
export function trackGoogleAdsBooking(params: {
  value: number;
  currency: string;
  transactionId?: string;
}): void {
  if (!BOOKING_LABEL) return;
  gtag('event', 'conversion', {
    send_to: `${GOOGLE_ADS_ID}/${BOOKING_LABEL}`,
    value: params.value,
    currency: params.currency,
    // Evita contar dos veces la misma cita si el mensaje llegara repetido.
    transaction_id: params.transactionId,
  });
}

/** Conversión secundaria: abrió WhatsApp para escribirnos. */
export function trackGoogleAdsWhatsapp(): void {
  if (!WHATSAPP_LABEL) return;
  gtag('event', 'conversion', { send_to: `${GOOGLE_ADS_ID}/${WHATSAPP_LABEL}` });
}
