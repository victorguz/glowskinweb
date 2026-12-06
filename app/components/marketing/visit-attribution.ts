'use client';

/**
 * De dónde llegó la visita, para que la cita que se agenda en la reserva de Vyva quede con su
 * campaña, su anuncio o su canal orgánico.
 *
 * En cada carga de página se mira la URL (UTMs, `gclid`/`gbraid`/`wbraid`, `fbclid`, ValueTrack
 * de Google Ads y parámetros de anuncio de Meta) y el referente. Si la visita trae campaña o
 * viene de otra web, se guarda como «último origen» por 90 días (la ventana de Google y Meta);
 * si entra directa o navega dentro del sitio, se conserva el anterior. Así, quien hizo clic en
 * un anuncio y vuelve días después escribiendo la dirección sigue contando para ese anuncio.
 *
 * La reserva lo recibe en la URL del iframe (ver `buildVyvaBookingUrl`) y Vyva lo guarda en la
 * cita. Contrato del lado de Vyva: vyva-frontend/.../book-appointment/booking-attribution.ts
 */

/** Parámetros de la URL que se conservan tal cual y se pasan a la reserva. */
export const ATTRIBUTION_URL_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'gclid',
  'gbraid',
  'wbraid',
  'fbclid',
  // ValueTrack de Google Ads (sufijo de URL final de la cuenta).
  'campaignid',
  'adgroupid',
  'creative',
  'keyword',
  'matchtype',
  'network',
  'device',
  // Parámetros de URL de Meta ({{campaign.id}}, {{adset.id}}, {{ad.id}}).
  'campaign_id',
  'adset_id',
  'ad_id',
] as const;

export type VisitAttribution = Partial<Record<(typeof ATTRIBUTION_URL_PARAMS)[number], string>> & {
  /** Referente de la visita (de dónde venía). */
  ref?: string;
  /** Primera página que vio en esta visita. */
  lp?: string;
  /** Cuándo llegó (ISO). */
  at?: string;
};

const STORAGE_KEY = 'glow-visit-attribution';
const MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_LENGTH = 500;

const clip = (v: string) => v.trim().slice(0, MAX_LENGTH);

function readStored(): VisitAttribution | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as VisitAttribution;
    const at = Date.parse(data.at ?? '');
    if (!Number.isFinite(at) || Date.now() - at > MAX_AGE_MS) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function externalReferrer(): string | undefined {
  const ref = document.referrer;
  if (!ref) return undefined;
  try {
    return new URL(ref).host === window.location.host ? undefined : clip(ref);
  } catch {
    return undefined;
  }
}

/** Página de llegada sin el `#` y recortada. */
function landingPage(): string {
  return clip(window.location.href.split('#')[0]);
}

/**
 * Registra el origen de esta visita. Se llama una vez por carga de página (las navegaciones
 * internas de Next no recargan, así que no cuentan como visita nueva).
 */
export function captureVisitAttribution(): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  const fromUrl: VisitAttribution = {};
  for (const key of ATTRIBUTION_URL_PARAMS) {
    const value = params.get(key);
    if (value && clip(value)) fromUrl[key] = clip(value);
  }
  const ref = externalReferrer();
  const isNewTouch = Object.keys(fromUrl).length > 0 || !!ref;
  const stored = readStored();

  // Directa o interna con un origen guardado: se queda el que ya había.
  if (!isNewTouch && stored) return;

  const visit: VisitAttribution = {
    ...fromUrl,
    ...(ref ? { ref } : {}),
    lp: landingPage(),
    at: new Date().toISOString(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(visit));
  } catch {
    /* sin localStorage */
  }
}

/** Origen vigente para pasar a la reserva (vacío si no hay). */
export function getVisitAttribution(): VisitAttribution {
  if (typeof window === 'undefined') return {};
  return readStored() ?? {};
}

/** El origen con los nombres de campo de Vyva (`attribution` de citas y clientes). */
export type VyvaAttribution = Partial<
  Record<
    | 'source'
    | 'medium'
    | 'campaign'
    | 'campaignId'
    | 'adGroupId'
    | 'adId'
    | 'term'
    | 'content'
    | 'matchType'
    | 'network'
    | 'device'
    | 'gclid'
    | 'gbraid'
    | 'wbraid'
    | 'fbclid'
    | 'fbp'
    | 'fbc'
    | 'externalId'
    | 'referrer'
    | 'landingPage'
    | 'site'
    | 'capturedAt',
    string
  >
>;

/**
 * Mismo mapeo que hace la reserva de Vyva con los parámetros de su URL
 * (vyva-frontend/.../book-appointment/booking-attribution.ts), para mandar el origen al
 * registrar el contacto del formulario. `undefined` si no hay nada guardado.
 */
export function toVyvaAttribution(visit: VisitAttribution): VyvaAttribution | undefined {
  const pick = (...keys: (keyof VisitAttribution)[]) =>
    keys.map((k) => visit[k]?.trim()).find((v) => !!v);
  const out: VyvaAttribution = {
    source: pick('utm_source'),
    medium: pick('utm_medium'),
    campaign: pick('utm_campaign'),
    campaignId: pick('utm_id', 'campaignid', 'campaign_id'),
    adGroupId: pick('adgroupid', 'adset_id'),
    adId: pick('creative', 'ad_id'),
    term: pick('utm_term', 'keyword'),
    content: pick('utm_content'),
    matchType: pick('matchtype'),
    network: pick('network'),
    device: pick('device'),
    gclid: pick('gclid'),
    gbraid: pick('gbraid'),
    wbraid: pick('wbraid'),
    fbclid: pick('fbclid'),
    referrer: pick('ref'),
    landingPage: pick('lp'),
    capturedAt: pick('at'),
  };
  const clean = Object.fromEntries(
    Object.entries(out).filter(([, v]) => !!v),
  ) as VyvaAttribution;
  if (!Object.keys(clean).length) return undefined;
  if (typeof window !== 'undefined') clean.site = window.location.origin;
  return clean;
}
