'use client';

import { PHONE_WA_DIGITS } from '@/app/components/site-config';
import { trackGoogleAdsWhatsapp, pushDataLayer } from './google-ads';
import {
  buildWaMeUrl,
  fbqTrackDeduped,
  newEventId,
  readFbCookies,
  sendCapiEvent,
} from './tracking';
import { getWhatsappMessage } from './whatsapp-messages';

/**
 * Abre WhatsApp con el mensaje del contexto y deja rastro de la conversión: «Contact» en
 * Meta (navegador + API de Conversiones con el mismo eventId) y «Clic en WhatsApp» en
 * Google Ads. Debe llamarse dentro del clic: si no, el navegador bloquea la pestaña nueva.
 */
export function openWhatsappTracked(context?: string, origin = 'whatsapp-directo'): void {
  const msg = `${getWhatsappMessage(context).trim()}\n\nMi nombre es _____`;
  const url = buildWaMeUrl(PHONE_WA_DIGITS, msg);

  const eventId = newEventId();
  const customData = {
    content_name: 'WhatsApp directo',
    content_category: 'whatsapp',
    page_type: context ?? 'general',
  };
  try {
    fbqTrackDeduped('Contact', customData, eventId);
  } catch {
    /* noop */
  }
  const { fbp, fbc } = readFbCookies();
  void sendCapiEvent({
    eventName: 'Contact',
    eventTime: Math.floor(Date.now() / 1000),
    eventId,
    eventSourceUrl: typeof window !== 'undefined' ? window.location.href : '',
    actionSource: 'website',
    userData: {
      client_user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
      fbp,
      fbc,
    },
    customData,
  });
  trackGoogleAdsWhatsapp();
  pushDataLayer('whatsapp_click', { context: context ?? 'general', origin });

  window.open(url, '_blank', 'noopener,noreferrer');
}
