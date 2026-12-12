import { BOOKING_LINK } from '@/app/components/site-config';
import { getVisitAttribution } from './visit-attribution';

/**
 * Reserva de Vyva embebida en la web (iframe de `vyvapos.com/a/glowskinbq?embed=1`).
 *
 * Vyva avisa con `postMessage` de cada paso y de la cita creada; aquí se escuchan esos
 * mensajes para medir la conversión con el Pixel de Meta y la etiqueta de Google.
 * Contrato del lado de Vyva: vyvaweb/src/reserva/lib/booking-embed.ts
 */
export const VYVA_BOOKING_URL = (
  process.env.NEXT_PUBLIC_VYVA_BOOKING_URL?.trim() || BOOKING_LINK
).replace(/\/$/, '');

export const VYVA_BOOKING_ORIGIN = new URL(VYVA_BOOKING_URL).origin;

/**
 * Orígenes de los que se aceptan los avisos de la reserva. La reserva vive en
 * `vyvapos.com/a/:slug`; `app.vyvapos.com/a/:slug` (el enlace viejo) redirige allá, así que
 * se aceptan ambos: si un aviso se descartara, la cita creada no se mediría (ni en Meta ni
 * en Google).
 */
export const VYVA_BOOKING_ORIGINS = new Set([
  VYVA_BOOKING_ORIGIN,
  'https://vyvapos.com',
  'https://www.vyvapos.com',
  'https://app.vyvapos.com',
]);

/**
 * Servicio de Vyva que queda elegido según la página desde la que se abre la reserva.
 * Si el servicio no está publicado en la reserva en línea, Vyva lo ignora y la clienta
 * elige desde la lista completa.
 */
const SERVICE_BY_CONTEXT: Record<string, string> = {
  'limpieza-facial': 'fd5feb2b-de9d-4f91-8f42-40f3e63c9bbd', // Limpieza Facial Glow Skin
  'limpieza-anti-acne': '7b2fb297-15ad-4aae-84e5-42c82c34cc7a', // Limpieza Facial Anti-Acne
  'anti-acne': '7b2fb297-15ad-4aae-84e5-42c82c34cc7a',
  'limpieza-anti-acne-seborreguladora': '6af93343-fbb4-47a0-b947-be94023e2c38',
  'antiox-peel-pro': 'e9d25272-521d-443b-8c8d-babe6933c6fa', // AntioxPeelPro
  microneedling: 'e848eb8e-2e7f-4fbe-b997-bb9bbf202335', // Microneedling 1 sesión
  'porcelanizacion-facial': '30e45591-3560-4436-92b7-f5b4a5d136c7',
};

/**
 * Aspecto que se le pide a la reserva: blanca con botones y acentos negros, como el modal.
 * Solo colores: la letra es la propia de Vyva, que la reserva sí descarga (las de esta web no
 * viajan al iframe y en el celular salían en una genérica delgada). Desde el 12 dic 2026.
 * Ver vyvaweb/src/reserva/lib/booking-theme.ts
 */
const BOOKING_THEME: Record<string, string> = {
  fondo: 'ffffff',
  texto: '29292e',
  acento: '000000',
};

/**
 * URL del iframe: modo embebido, precargado (se abre después, con `bookingOpenMessage`), con el
 * aspecto del modal y de dónde llegó la visita (UTMs, clic de Google o Meta, referente y página
 * de llegada) para que Vyva lo guarde en la cita.
 */
export function buildVyvaBookingUrl(): string {
  const url = new URL(VYVA_BOOKING_URL);
  url.searchParams.set('embed', '1');
  url.searchParams.set('precarga', '1');
  for (const [key, value] of Object.entries(BOOKING_THEME)) url.searchParams.set(key, value);
  for (const [key, value] of Object.entries(getVisitAttribution())) {
    if (value) url.searchParams.set(key, value);
  }
  return url.toString();
}

/** Mensaje para la reserva cuando la clienta abre el modal: deja elegido el servicio de la página. */
export function bookingOpenMessage(context?: string) {
  const serviceId = context ? SERVICE_BY_CONTEXT[context] : undefined;
  return {
    source: 'vyva-booking-host',
    type: 'open',
    services: serviceId ? [serviceId] : [],
  };
}

export type VyvaBookedService = { id: string; name: string; price: number };

export type VyvaBookingMessage =
  | { source: 'vyva-booking'; type: 'ready'; slug: string }
  | { source: 'vyva-booking'; type: 'step'; slug: string; step: number }
  | {
      source: 'vyva-booking';
      type: 'booked';
      slug: string;
      appointmentId?: string;
      startDate: string;
      endDate: string;
      services: VyvaBookedService[];
      total: number;
      currency: string;
    };

/** Acepta solo mensajes de la reserva de Vyva (origen y forma correctos). */
export function readVyvaBookingMessage(event: MessageEvent): VyvaBookingMessage | null {
  if (!VYVA_BOOKING_ORIGINS.has(event.origin)) return null;
  const data = event.data as Partial<VyvaBookingMessage> | null;
  if (!data || typeof data !== 'object' || data.source !== 'vyva-booking') return null;
  if (data.type !== 'ready' && data.type !== 'step' && data.type !== 'booked') return null;
  return data as VyvaBookingMessage;
}
