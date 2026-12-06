"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import {
  X,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { PHONE_TEL, PHONE_WA_DIGITS } from "@/app/components/site-config";
import {
  buildWaMeUrl,
  fbqTrackDeduped,
  newEventId,
  readFbCookies,
  sendCapiEvent,
  sendWebLead,
  splitFullName,
} from "./tracking";
import { getOrCreateExternalId, setIdentity } from "../../utilities/secureStorage";
import { getWhatsappMessage, pickBookingWhatsappContext } from "./whatsapp-messages";
import {
  bookingOpenMessage,
  buildVyvaBookingUrl,
  readVyvaBookingMessage,
  type VyvaBookingMessage,
} from "./vyva-booking";
import { pushDataLayer, trackGoogleAdsWhatsapp } from "./google-ads";
import { getVisitAttribution, toVyvaAttribution } from "./visit-attribution";

export type OpenBookingOptions = {
  suggestedTreatments?: string[];
  whatsappContext?: string;
};

export type OpenBookingArg = string[] | OpenBookingOptions | undefined;

export type OpenContactOptions = {
  /** Tratamiento del que venía: cambia el mensaje con el que se abre WhatsApp. */
  whatsappContext?: string;
  /** Qué botón lo abrió (solo para medir). */
  origin?: string;
  /** Cómo sigue al enviar sus datos. Sin indicar, por WhatsApp. */
  via?: "whatsapp" | "llamada";
};

type Ctx = {
  openBooking: (arg?: OpenBookingArg) => void;
  /**
   * Formulario de contacto. Todo botón de WhatsApp o de llamar pasa por aquí: sin los datos
   * de la persona no hay cómo atribuirle después la cita o la venta al anuncio.
   */
  openContact: (options?: OpenContactOptions) => void;
};

const LeadFormsContext = createContext<Ctx | null>(null);

export function useLeadForms() {
  const c = useContext(LeadFormsContext);
  if (!c)
    throw new Error("useLeadForms debe usarse dentro de LeadFormsProvider");
  return c;
}

/**
 * El mensaje con el que se abre WhatsApp. Vyva lee el bloque «Contacto Glow Skin» para
 * reconocer a quien escribe sin mostrar su número (@usuario): no cambiar esas etiquetas.
 */
function buildContactWaMessage(
  context: string | undefined,
  p: { nombre: string; email: string; cel: string },
) {
  return [
    getWhatsappMessage(context).trim(),
    "",
    "*Contacto Glow Skin*",
    `Nombre: ${p.nombre}`,
    `Email: ${p.email}`,
    `Cel: ${p.cel}`,
  ].join("\n");
}

function modalFontStyles() {
  return (
    <style>{`
      /* Google Fonts import eliminado para optimización. Usa next/font en layout.tsx */
      .lead-modal .font-serif { font-family: 'Playfair Display', serif; }
      .lead-modal .font-sans { font-family: 'Montserrat', sans-serif; }
      .lead-modal .font-script { font-family: 'Cormorant Garamond', serif; font-style: italic; }
    `}</style>
  );
}

const inputCls =
  "w-full px-4 py-3 rounded-xl bg-white border border-[#d4b499]/45 focus:border-[#5c3a21] focus:outline-none text-[#4a3221] placeholder:text-[#7d5a44]/55 transition-colors disabled:opacity-50 disabled:cursor-not-allowed";

const labelCls = "block text-sm font-bold text-[#4a3221] mb-2";

function validateLeadFields({
  nombre,
  email,
  phoneDigits,
}: {
  nombre: string;
  email: string;
  phoneDigits: string;
}): string | null {
  if (nombre.trim().length < 2) {
    return "Ingresa tu nombre completo.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return "Ingresa un correo electrónico válido.";
  }
  if (phoneDigits.length < 10) {
    return "Ingresa un número de WhatsApp válido (mínimo 10 dígitos).";
  }
  return null;
}

/**
 * Envía el evento Lead a la API de Conversiones de Meta.
 *
 * El registro en Vyva Forms NO sale por aquí: ese se dispara antes de abrir
 * WhatsApp porque es el dato del negocio y no puede quedar sujeto a que la
 * pestaña siga viva. Este envío sí puede terminar en segundo plano.
 */
function sendLeadCapi(payload: Record<string, unknown>): void {
  void sendCapiEvent(payload).catch(() => false);
}

function FieldErrorHint({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 text-sm font-medium text-[#b3261e]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </p>
  );
}

function LeadLoadingOverlay({ message }: { message: string }) {
  return (
    <div className="fixed inset-0 z-[210] flex items-center justify-center bg-[#4a3221]/95 backdrop-blur-md">
      <div className="space-y-6 text-center">
        <Loader2
          className="mx-auto h-16 w-16 animate-spin text-[#d4b499]"
          aria-hidden
        />
        <div className="space-y-2">
          <h3 className="font-serif text-2xl font-bold text-[#f7f0eb]">
            {message}
          </h3>
          <p className="text-sm text-[#f7f0eb]/65">
            Por favor espera un momento
          </p>
        </div>
      </div>
    </div>
  );
}

type LeadModalFrameProps = {
  formId: string;
  maxWidthClass: string;
  title: ReactNode;
  subtitle: string;
  onClose: () => void;
  busy: boolean;
  canSubmit: boolean;
  submitLabel: string;
  loadingMessage: string;
  onFormSubmit: (e: React.FormEvent) => void;
  children: ReactNode;
};

function LeadModalFrame({
  formId,
  maxWidthClass,
  title,
  subtitle,
  onClose,
  busy,
  canSubmit,
  submitLabel,
  loadingMessage,
  onFormSubmit,
  children,
}: LeadModalFrameProps) {
  useEffect(() => {
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, busy]);

  return (
    <>
      {busy ? <LeadLoadingOverlay message={loadingMessage} /> : null}

      <div className="lead-modal fixed inset-0 z-[200] flex items-center justify-center p-4 font-sans">
        {modalFontStyles()}

        <div
          className="absolute inset-0 bg-[#ebe3da]/82 backdrop-blur-[2px]"
          onClick={busy ? undefined : onClose}
          aria-hidden
        />

        <div
          className={`relative flex max-h-[90vh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-3xl border-2 border-[#d4b499] bg-gradient-to-b from-[#faf8f5] to-[#f7f0eb] shadow-[0_0_50px_rgba(74,50,33,0.12)]`}
          role="dialog"
          aria-modal="true"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-[#4a3221]/10 p-6 md:p-8">
            <div className="min-w-0 pr-4">
              {title}
              <p className="mt-1 text-sm text-[#7d5a44]">{subtitle}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="shrink-0 rounded-full p-2 text-[#5c3a21] transition-colors hover:bg-[#4a3221]/10 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Cerrar modal"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <div className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto p-6 md:p-8">
              <form
                id={formId}
                onSubmit={onFormSubmit}
                noValidate
                className="space-y-6"
              >
                {children}
              </form>
            </div>

            <div className="shrink-0 border-t border-[#4a3221]/10 bg-gradient-to-b from-[#faf8f5] to-[#f7f0eb] p-6 pt-4 md:p-8 md:pt-4">
              <button
                type="submit"
                form={formId}
                disabled={busy}
                aria-disabled={!canSubmit || busy}
                className={`flex w-full items-center justify-center gap-2 rounded-xl py-5 text-lg font-bold transition-all ${
                  canSubmit && !busy
                    ? "bg-[#4a3221] text-[#f7f0eb] hover:bg-[#5c3a21] shadow-lg"
                    : "cursor-not-allowed bg-[#e8dcd3] text-[#7d5a44]/60"
                }`}
              >
                {busy ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Enviando…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5" />
                    {submitLabel}
                    <ChevronRight className="h-5 w-5" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/** Si la reserva de Vyva no avisa que cargó en este tiempo, se ofrece WhatsApp. */
const BOOKING_LOAD_TIMEOUT_MS = 12000;

/**
 * `true` cuando la página ya cargó y el navegador quedó libre: el momento de precargar la
 * reserva sin competir con lo que la clienta está viendo. Con «ahorro de datos» activado no
 * se precarga: se carga al abrirla.
 */
function useAfterLoad(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;

    let timer: number | undefined;
    let idle: number | undefined;
    const start = () => {
      // Safari no tiene requestIdleCallback.
      if (typeof window.requestIdleCallback === "function") {
        idle = window.requestIdleCallback(() => setReady(true), { timeout: 2000 });
      } else {
        timer = window.setTimeout(() => setReady(true), 300);
      }
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      window.clearTimeout(timer);
      if (idle !== undefined) window.cancelIdleCallback(idle);
    };
  }, []);
  return ready;
}

/**
 * Reserva en vivo: la página de reservas de Vyva en un modal de la web, en un iframe
 * blanco con acentos negros, como el modal. La clienta elige servicio, día y hora y queda agendada sin salir de aquí.
 * Vyva avisa con `postMessage` cuando la cita se crea y en ese momento se miden las
 * conversiones. Quien prefiera conversar tiene WhatsApp al pie.
 *
 * Se monta escondido al terminar de cargar la web (Vyva tarda unos segundos) y se queda
 * montado al cerrarlo: así abre al instante y no se pierde lo ya elegido. Se esconde con
 * `visibility`, no con `display: none`, para que el iframe cargue y mida bien.
 */
function BookingEmbedOverlay({
  open,
  pathname,
  whatsappContext,
  onContact,
  onClose,
}: {
  open: boolean;
  pathname: string;
  whatsappContext?: string;
  onContact: (options: OpenContactOptions) => void;
  onClose: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  const [src] = useState(buildVyvaBookingUrl);
  /** Origen desde el que la reserva avisó que está lista: ahí se le responde. */
  const [readyOrigin, setReadyOrigin] = useState<string | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const trackedRef = useRef(new Set<string>());

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || loaded) return;
    const t = window.setTimeout(() => setSlow(true), BOOKING_LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(t);
  }, [open, loaded]);

  // Le avisa a la reserva que la abrieron, con el servicio de la página.
  useEffect(() => {
    if (!open || !readyOrigin) return;
    frameRef.current?.contentWindow?.postMessage(bookingOpenMessage(whatsappContext), readyOrigin);
  }, [open, readyOrigin, whatsappContext]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const msg = readVyvaBookingMessage(event);
      if (!msg) return;

      if (msg.type === "ready") {
        setReadyOrigin(event.origin);
        setLoaded(true);
        setSlow(false);
        return;
      }

      if (msg.type === "step") {
        // Escondida, retoma sola la reserva que quedó a medias: eso no es un paso de la clienta.
        if (!open) return;
        pushDataLayer("booking_step", { step: msg.step, page_path: pathname });
        return;
      }

      // msg.type === "booked": una sola vez por cita.
      const key = msg.appointmentId || `${msg.startDate}|${msg.total}`;
      if (trackedRef.current.has(key)) return;
      trackedRef.current.add(key);
      trackBooking(msg, pathname);
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [open, pathname]);

  return (
    <div
      className={`lead-modal fixed inset-0 z-[200] flex items-center justify-center p-3 font-sans transition-opacity duration-200 md:p-4 ${
        open ? "opacity-100" : "pointer-events-none invisible opacity-0"
      }`}
      inert={!open}
    >
      {modalFontStyles()}

      <div
        className="absolute inset-0 bg-[#ebe3da]/82 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden
      />

      <div
        className="relative flex h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-[0_0_50px_rgba(0,0,0,0.18)] md:h-[90vh]"
        role="dialog"
        aria-modal="true"
        aria-label="Reserva tu cita en Glow Skin"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-black/10 px-4 py-2 md:px-8 md:py-3">
          <h2 className="min-w-0 pr-4 font-serif text-xl font-bold tracking-tight text-black md:text-2xl">
            RESERVA TU{" "}
            <span className="font-script text-xl font-normal lowercase md:text-2xl">
              cita glow skin
            </span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-full p-2 text-black transition-colors hover:bg-black/5"
            aria-label="Cerrar reserva"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="relative min-h-0 flex-1">
          <iframe
            ref={frameRef}
            src={src}
            title="Reserva tu cita en Glow Skin"
            className="h-full w-full border-0"
            onLoad={() => window.setTimeout(() => setLoaded(true), 4000)}
          />
          {!loaded ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-white p-6 text-center">
              {slow ? (
                <>
                  <AlertCircle className="h-10 w-10 text-black" aria-hidden />
                  <p className="max-w-sm text-sm text-[#29292e]">
                    La agenda está tardando en cargar. Si prefieres, agenda con nosotros por WhatsApp.
                  </p>
                  <button
                    type="button"
                    onClick={() => onContact({ whatsappContext, origin: "reserva-lenta" })}
                    className="rounded-full bg-black px-8 py-4 text-[10px] font-black uppercase tracking-[0.25em] text-white hover:bg-black/80"
                  >
                    Agendar por WhatsApp
                  </button>
                </>
              ) : (
                <>
                  <Loader2 className="h-10 w-10 animate-spin text-black" aria-hidden />
                  <p className="text-sm text-[#65656a]">Cargando la agenda…</p>
                </>
              )}
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-black/10 px-4 py-2.5 text-[11px] text-[#65656a] md:px-8 md:text-sm">
          <p>
            ¿Dudas?{" "}
            <button
              type="button"
              onClick={() => onContact({ whatsappContext, origin: "reserva-pie" })}
              className="font-bold text-black underline underline-offset-2 hover:text-black/70"
            >
              Escríbenos por WhatsApp
            </button>
          </p>
          <a
            href="https://vyvapos.com"
            target="_blank"
            rel="noopener"
            className="shrink-0 hover:text-black"
          >
            Powered by <span className="font-bold text-black">Vyva</span>
          </a>
        </div>
      </div>
    </div>
  );
}

/**
 * Mide la cita creada: «Lead» en Meta (el mismo evento que antes salía del formulario,
 * para que las campañas que optimizan por él sigan funcionando, ahora con el valor de la
 * cita) más «Schedule». «Schedule» lleva el mismo id que le pone Vyva al mandarlo desde el
 * servidor (`vyva-schedule-<cita>`), así Meta junta los dos y no cuenta la cita dos veces.
 * La cita en Google Ads la sube Vyva.
 */
function trackBooking(msg: Extract<VyvaBookingMessage, { type: "booked" }>, pathname: string) {
  const value = Number(msg.total) || 0;
  const currency = msg.currency || "COP";
  const serviceNames = msg.services.map((s) => s.name);
  const { fbp, fbc } = readFbCookies();
  const eventSourceUrl = typeof window !== "undefined" ? window.location.href : "";
  const userData = {
    client_user_agent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
    fbp,
    fbc,
  };

  void getOrCreateExternalId()
    .catch(() => undefined)
    .then((externalId) => {
      for (const eventName of ["Lead", "Schedule"] as const) {
        const eventId =
          eventName === "Schedule" && msg.appointmentId
            ? `vyva-schedule-${msg.appointmentId}`
            : newEventId();
        const customData = {
          content_name: "Reserva Glow Skin",
          content_category: "booking",
          contents: msg.services.map((s) => ({ id: s.id, quantity: 1, item_price: s.price })),
          content_ids: msg.services.map((s) => s.id),
          value,
          currency,
          page_type: pathname,
        };
        try {
          fbqTrackDeduped(eventName, customData, eventId);
        } catch {
          /* noop */
        }
        void sendCapiEvent({
          eventName,
          eventTime: Math.floor(Date.now() / 1000),
          eventId,
          eventSourceUrl,
          actionSource: "website",
          userData: { ...userData, externalId },
          customData,
        }).catch(() => false);
      }
    });

  // La cita va a Google Ads desde Vyva (servidor), no desde aquí: ver google-ads.ts.
  pushDataLayer("booking_completed", {
    value,
    currency,
    services: serviceNames,
    appointment_id: msg.appointmentId,
    page_path: pathname,
  });
}

function ContactLeadOverlay({
  pathname,
  whatsappContext,
  origin = "contacto",
  via = "whatsapp",
  onClose,
}: OpenContactOptions & {
  pathname: string;
  onClose: () => void;
}) {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [cel, setCel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Se resuelve al abrir el modal para que, al enviar, ya esté disponible sin
  // await: así los envíos a Meta y a Vyva se encolan antes de abrir WhatsApp.
  const externalIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    void getOrCreateExternalId()
      .then((id) => {
        if (alive) externalIdRef.current = id;
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const phoneDigits = cel.replace(/\D/g, "");
  const canSubmit =
    nombre.trim().length >= 2 &&
    email.includes("@") &&
    email.length >= 5 &&
    phoneDigits.length >= 10;

  async function onFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;

    const validationError = validateLeadFields({ nombre, email, phoneDigits });
    if (validationError) {
      setError(validationError);
      return;
    }

    const { firstName, lastName } = splitFullName(nombre.trim());
    const eventId = newEventId();
    const { fbp, fbc } = readFbCookies();
    const waUrl = buildWaMeUrl(
      PHONE_WA_DIGITS,
      buildContactWaMessage(whatsappContext, {
        nombre: nombre.trim(),
        email: email.trim(),
        cel: cel.trim(),
      }),
    );

    setError(null);
    setBusy(true);

    // 1. Evento del navegador, con el mismo eventID que viajará a CAPI.
    //    Sin él Meta cuenta la conversión dos veces.
    try {
      fbqTrackDeduped(
        "Lead",
        {
          content_name: "Contacto Glow Skin",
          content_category: "contact",
        },
        eventId,
      );
    } catch {
      /* noop */
    }

    // 2. Los dos envíos que no se pueden perder salen ANTES de abrir WhatsApp
    //    y con keepalive: el evento a Meta y el contacto a Vyva. Ambos se
    //    encolan de forma síncrona, sin esperar nada.
    // Vyva guarda sus datos con el origen de la visita (todavía no es cliente:
    // lo será cuando agende o pague). Cuando escriba por WhatsApp o se cree su
    // ficha, Vyva la reconoce por ellos y le pasa ese origen. Si vino de un
    // anuncio de Google, sube además «Contacto web» con el mismo id.
    const metaIds = Object.fromEntries(
      Object.entries({ fbp, fbc, externalId: externalIdRef.current }).filter(([, v]) => !!v),
    ) as Record<string, string>;
    void sendWebLead({
      name: nombre.trim(),
      phone: cel.trim(),
      email: email.trim(),
      eventId,
      form: "contacto",
      pagePath: pathname,
      attribution: { ...toVyvaAttribution(getVisitAttribution()), ...metaIds },
    });
    const leadEvent = {
      eventName: "Lead",
      eventTime: Math.floor(Date.now() / 1000),
      eventId,
      eventSourceUrl:
        typeof window !== "undefined" ? window.location.href : "",
      actionSource: "website",
      userData: {
        email: email.trim(),
        phone: cel.trim(),
        firstName,
        lastName,
        externalId: externalIdRef.current,
        client_user_agent:
          typeof navigator !== "undefined" ? navigator.userAgent : undefined,
        fbp,
        fbc,
      },
      customData: {
        content_name: "Contacto",
        content_category: "contact",
        page_type: pathname,
      },
    };
    sendLeadCapi(leadEvent);

    if (via === "whatsapp") {
      // El «Contact» que mandaban los botones de WhatsApp, ahora con los datos de la persona.
      const contactEventId = newEventId();
      const contactData = {
        content_name: "WhatsApp",
        content_category: "whatsapp",
        page_type: whatsappContext ?? "general",
      };
      try {
        fbqTrackDeduped("Contact", contactData, contactEventId);
      } catch {
        /* noop */
      }
      sendLeadCapi({
        ...leadEvent,
        eventName: "Contact",
        eventId: contactEventId,
        customData: contactData,
      });
      trackGoogleAdsWhatsapp();
    }
    pushDataLayer("contact_lead", { context: whatsappContext ?? "general", origin, via });

    // 3. WhatsApp se abre de forma síncrona, dentro del gesto del usuario: si
    //    ocurriera después de un await, el navegador lo bloquearía como popup.
    if (via === "llamada") window.location.href = `tel:${PHONE_TEL}`;
    else window.open(waUrl, "_blank", "noopener,noreferrer");
    setBusy(false);
    onClose();

    // 4. Recordar la identidad es una mejora, no un requisito: va al final.
    void setIdentity({ email: email.trim(), phone: cel.trim() }).catch(
      () => undefined,
    );
  }

  return (
    <LeadModalFrame
      formId="glowskin-lead-contact"
      maxWidthClass="max-w-3xl"
      title={
        <h2 className="font-serif text-2xl font-bold tracking-tight text-[#4a3221] md:text-3xl md:leading-tight">
          ESCRÍBENOS —{" "}
          <span className="bg-gradient-to-r from-[#a5846e] to-[#d4b499] bg-clip-text font-script text-2xl font-normal lowercase text-transparent md:text-3xl">
            glow skin
          </span>
        </h2>
      }
      subtitle={
        via === "llamada"
          ? "Déjanos tus datos y te comunicamos por teléfono."
          : "Déjanos tus datos y continuamos por WhatsApp."
      }
      onClose={onClose}
      busy={busy}
      canSubmit={canSubmit}
      submitLabel={via === "llamada" ? "Llamar ahora" : "Continuar a WhatsApp"}
      loadingMessage="Enviando tu mensaje…"
      onFormSubmit={onFormSubmit}
    >
      <div>
        <label htmlFor="lead-contact-nombre" className={labelCls}>
          Nombre completo *
        </label>
        <input
          id="lead-contact-nombre"
          type="text"
          required
          value={nombre}
          onChange={(e) => {
            setNombre(e.target.value);
            setError(null);
          }}
          disabled={busy}
          className={inputCls}
          placeholder="Tu nombre"
        />
      </div>

      <div>
        <label htmlFor="lead-contact-email" className={labelCls}>
          Email *
        </label>
        <input
          id="lead-contact-email"
          type="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
          disabled={busy}
          className={inputCls}
          placeholder="tu@email.com"
        />
      </div>

      <div>
        <label htmlFor="lead-contact-cel" className={labelCls}>
          WhatsApp *
        </label>
        <input
          id="lead-contact-cel"
          type="tel"
          inputMode="tel"
          required
          value={cel}
          onChange={(e) => {
            setCel(e.target.value);
            setError(null);
          }}
          disabled={busy}
          className={inputCls}
          placeholder="+57 300 123 4567"
        />
        <div className="mt-2">
          <FieldErrorHint message={error} />
        </div>
      </div>

      <div className="rounded-2xl border-2 border-[#d4b499] bg-white/90 p-6 shadow-[0_0_24px_rgba(212,180,153,0.2)]">
        <div className="flex items-start gap-3">
          <ShieldCheck
            className="mt-0.5 h-6 w-6 shrink-0 text-[#a5846e]"
            aria-hidden
          />
          <div>
            <p className="mb-2 font-serif text-lg font-bold text-[#4a3221]">
              Respuesta en horario de atención
            </p>
            <p className="text-sm leading-relaxed text-[#7d5a44]">
              {via === "llamada"
                ? "Al enviar tus datos se abre la llamada con nuestro equipo."
                : "Te dirigimos a WhatsApp con un mensaje listo para que solo envíes y nuestro equipo te responda."}
            </p>
          </div>
        </div>
      </div>
    </LeadModalFrame>
  );
}

export function LeadFormsProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const [bookingOpen, setBookingOpen] = useState(false);
  // Va aparte de la reserva para poder abrirse encima sin perder lo ya elegido.
  const [contact, setContact] = useState<OpenContactOptions | null>(null);
  const [bookingWhatsappContext, setBookingWhatsappContext] = useState<
    string | undefined
  >();

  const preloadBooking = useAfterLoad();
  // Una vez abierta se queda montada, aunque no se haya precargado.
  const [bookingOpened, setBookingOpened] = useState(false);

  const openBooking = useCallback(
    (arg?: OpenBookingArg) => {
      let context: string | undefined;
      if (Array.isArray(arg)) {
        context = pickBookingWhatsappContext(undefined, arg);
      } else if (arg !== undefined && arg !== null) {
        context = pickBookingWhatsappContext(arg.whatsappContext, arg.suggestedTreatments);
      }
      pushDataLayer("booking_open", { context: context ?? "general", page_path: pathname });
      setBookingWhatsappContext(context);
      setBookingOpened(true);
      setBookingOpen(true);
    },
    [pathname],
  );

  const openContact = useCallback((options?: OpenContactOptions) => {
    pushDataLayer("contact_open", {
      context: options?.whatsappContext ?? "general",
      origin: options?.origin ?? "contacto",
    });
    setContact(options ?? {});
  }, []);

  const closeContact = useCallback(() => setContact(null), []);

  const contactOpen = contact !== null;
  const closeBooking = useCallback(() => {
    // Con el formulario encima, Escape cierra solo el formulario.
    if (contactOpen) return;
    setBookingOpen(false);
    setBookingWhatsappContext(undefined);
  }, [contactOpen]);

  return (
    <LeadFormsContext.Provider value={{ openBooking, openContact }}>
      {children}
      {preloadBooking || bookingOpened ? (
        <BookingEmbedOverlay
          open={bookingOpen}
          pathname={pathname}
          whatsappContext={bookingWhatsappContext}
          onContact={openContact}
          onClose={closeBooking}
        />
      ) : null}
      {contact ? (
        <ContactLeadOverlay {...contact} pathname={pathname} onClose={closeContact} />
      ) : null}
    </LeadFormsContext.Provider>
  );
}
