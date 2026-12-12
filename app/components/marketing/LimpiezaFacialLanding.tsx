"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { BookingCtaButtons } from "@/app/components/marketing/BookingCtaButtons";
import { landingAsset } from "@/lib/landings/cdn";
import { LOCAL_SEO } from "@/lib/seo/site";

const WHATSAPP_CONTEXT = "limpieza-facial";

const GOOGLE_REVIEWS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  "Glow Skin Carrera 50 # 74-120 Barranquilla",
)}`;

/** Fecha que la maqueta tomó como «hoy»: el primer render (servidor) usa esta para no descuadrar la hidratación. */
const REFERENCE_DATE = Date.UTC(2026, 11, 9);

/** Reseñas reales de Google (texto tal cual): primero las de más impacto, luego las más recientes. */
const REVIEWS = [
  {
    name: "Maryuris G.",
    date: "2026-08-09",
    text: "Un lugar excelente. Me he realizado limpiezas antiacné desde el mes de diciembre, todos los meses. Y también me realicé 3 sesiones de ácido seborregulador. He visto cambios fascinantes en mi piel. Deje de tener acné que fue la razón principal por la que vine. Las manchas me han mejorado también. Aparte de todo el trato es excelente.",
  },
  {
    name: "Franchesca R.",
    date: "2026-11-09",
    text: "Para mi tratamiento de acné visité muchos lugares y, sin duda, este ha sido el mejor. El equipo es muy profesional y organizado. Desde que llego, la atención es excelente, me explican cada paso con claridad y he podido ver los resultados de cada procedimiento. Totalmente recomendado",
  },
  {
    name: "Mariabelen G.",
    date: "2026-11-18",
    text: "Fui por una limpieza facial y tuve una experiencia 10/10. En este lugar se esfuerzan mucho por brindar bienestar,  desde el primer momento me atendieron con mucha amabilidad y cuidado. La chica que realizó el procedimiento fue muy delicada con mi piel y, además, me realizó un tratamiento complementario llamado porcelanización. Me encantó que durante todo el proceso me fueran explicando los productos que utilizaban y sus beneficios. Cada detalle suma: la música de fondo, el ambiente relajante y la atención hacen que sea una experiencia realmente agradable. Algo que valoro muchísimo es que la limpieza fue cuidadosa, sin maltratar ni irritar demasiado mi piel, y aun así los resultados fueron impresionantes. Los días siguientes a mi limpieza me sentía la piel con una textura súper linda, una sensación que en otros lugares no me pasaba. ¡Sin duda, un servicio que recomiendo! ✨",
  },
  {
    name: "Luisa B.",
    date: "2026-10-09",
    text: "Yo era muy temerosa de hacerme limpiezas faciales por experiencias no tan buenas que tuve anteriormente, pero definitivamente encontré un excelente lugar, la atención del personal, excelente. Recomendadisimo ✅",
  },
  {
    name: "Andrea R.",
    date: "2026-09-09",
    text: "Fui por una Limpieza Facial me atendió una chica amable, cuidadosa con mi piel y me brindo la información de un procedimiento extra que se llama Antiox Peel Pro que a demás le devolvió a mi piel la hidratación que necesitaba. Los productos que usan son explicados a medida que te los van haciendo, un servicio 10 de 10. La sensación de cuidado al detalle de la música de fondo que relaja y la atención es una experiencia riquísima. A demás te ayudan a preservar la limpieza y cuidar de verdad tu piel. Lo que más me gustó es que no me maltrato mucho la piel en la limpieza y los resultados son impresionantes.",
  },
  {
    name: "Mayra C.",
    date: "2026-11-25",
    text: "Me encantó completamente todo el servicio, los súper recomiendo! Te van a tratar super deli la piel y te hacen excelentes recomendaciones de acuerdo a tu tipo de piel. Regresaré!!",
  },
  {
    name: "María José",
    date: "2026-11-09",
    text: "¡Me encantó la experiencia! ❤️ Desde el primer momento la atención fue excelente. Mi piel quedó súper limpia, fresca y, sobre todo, muy calmada, sin rojeces ni irritaciones. Se nota el cuidado y la dedicación en cada paso del tratamiento. ¡Definitivamente un lugar al que volvería y que recomiendo muchísimo! ✨",
  },
  {
    name: "Victoria L.",
    date: "2026-11-09",
    text: "Excelente servicio! Lavys fue extraordinaria, explicó el procedimiento y estuvo atenta an mis comentarios e inquietudes. Mi piel se siente radiante, and GLOWING! Continuaré viniendo a visitarlas!",
  },
  {
    name: "María G.",
    date: "2026-11-09",
    text: "Fue una experiencia maravillosa, se tuvo cuidado de mi piel en cada instante, me sentí cómoda y mi piel terminó brillante y suave.",
  },
];

const AVATAR_COLORS = [
  "#7b1fa2",
  "#00897b",
  "#c2185b",
  "#5e35b1",
  "#ef6c00",
  "#3949ab",
  "#6d4c41",
  "#00838f",
  "#d81b60",
];

/** A partir de aquí la reseña se corta en 7 líneas y aparece «Leer más». */
const REVIEW_CLAMP_CHARS = 240;

const STAGES = [
  { n: "01", title: "Valoración de tu piel", src: "etapas/01-valoracion-cosmetologa.jpg", alt: "La cosmetóloga, sentada, examina el rostro de la paciente con las manos" },
  { n: "02", title: "Higienización y exfoliación", src: "etapas/02-exfoliacion.jpg", alt: "Brocha de abanico con producto espumoso sobre la mejilla" },
  { n: "03", title: "Extracción de impurezas", src: "etapas/03-extraccion.jpg", alt: "Extracción con gasas bajo la lámpara de arco" },
  { n: "04", title: "Alta frecuencia", src: "etapas/04-alta-frecuencia.jpg", alt: "Electrodo de alta frecuencia sobre la mejilla" },
  { n: "04", title: "Mascarilla personalizada", src: "etapas/04-mascarilla.jpg", alt: "Aplicación de mascarilla azul con espátula" },
  { n: "05", title: "Hidratación y protección solar", src: "etapas/05-hidratacion.jpg", alt: "Crema hidratante en la mano de la cosmetóloga junto al rostro" },
  { n: "Resultado", title: "Glow natural", src: "etapas/06-glow-natural.jpg", alt: "Piel luminosa y pareja al terminar la limpieza facial" },
];

const STEPS = [
  "Valoración de tu piel con la especialista",
  "Higienización y exfoliación",
  "Extracción de impurezas, sin maltratar la piel",
  "Alta frecuencia y mascarilla personalizada",
  "Hidratación y protección solar",
];

const CASES = [
  {
    src: "casos/porcelanizacion.jpg",
    title: "Limpieza Glow Skin + Porcelanización:",
    desc: "limpieza profunda, piel de porcelana y sin maltrato.",
    alt: "Antes y después de limpieza Glow Skin con porcelanización",
  },
  {
    src: "casos/seborregulador-x6.jpg",
    title: "Plan seborregulador de 6 sesiones:",
    desc: "paciente con acné en el cuello después de 6 sesiones en tratamiento.",
    alt: "Antes y después del acné en el cuello tras un plan seborregulador de 6 sesiones",
  },
  {
    src: "casos/seborregulador-microneedling.jpg",
    title: "Tratamiento antimanchas:",
    desc: "eliminamos las secuelas del acné en 6 sesiones.",
    alt: "Antes y después de un tratamiento antimanchas para secuelas del acné",
  },
];

const FAQ = [
  { q: "¿Cada cuánto debo hacérmela?", a: "Cada 30 a 45 días para mantenimiento. Con acné activo, puede ser cada 15 a 21 días." },
  { q: "¿Saldré con la piel hinchada o maltratada?", a: "No, nuestras limpiezas están diseñadas para causar el menor dolor y maltrato posible, luciendo una piel Glow al finalizar la cita." },
  { q: "¿Puedo maquillarme después?", a: "Recomendamos esperar 24 horas." },
  { q: "¿Qué cuidados debo tener?", a: "Evita el sol directo 24 horas, usa protector solar, mantén la piel hidratada y evita alcohol o ácidos fuertes por 48 horas." },
];

const EYEBROW = "m-0 text-[10px] font-extrabold uppercase tracking-[0.3em] text-[#a5846e]";
const H2 = "m-0 font-[family-name:var(--font-playfair)] text-[32px] font-semibold leading-[1.05] text-[#4a3221]";
const H2_ACCENT = "font-[family-name:var(--font-cormorant)] text-[36px] font-medium italic text-[#b8916f]";

const subscribeNever = () => () => {};
const todayStart = () => Math.floor(Date.now() / 86_400_000) * 86_400_000;

function relativeTime(isoDate: string, now: number) {
  const days = Math.max(0, Math.round((now - Date.parse(isoDate)) / 86_400_000));
  if (days < 7) return days <= 1 ? "Hace un día" : `Hace ${days} días`;
  if (days < 30) {
    const weeks = Math.round(days / 7);
    return weeks === 1 ? "Hace una semana" : `Hace ${weeks} semanas`;
  }
  if (days < 365) {
    const months = Math.max(1, Math.round(days / 30));
    return months === 1 ? "Hace un mes" : `Hace ${months} meses`;
  }
  const years = Math.round(days / 365);
  return years === 1 ? "Hace un año" : `Hace ${years} años`;
}

function GoogleMark({ size, label }: { size: number; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      className="shrink-0"
    >
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 2.9-2.2 5.4-4.7 7.1l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z" />
      <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.5 0 20.1 0 24s1 7.5 2.6 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

/** Solo «Reservar mi limpieza» (modal de cita): la reserva por WhatsApp se quitó el 12 dic 2026. */
function CtaPair({ className = "" }: { className?: string }) {
  return (
    <BookingCtaButtons
      className={`flex w-full flex-col gap-3 ${className}`}
      reserveHereClassName="w-full rounded-full bg-[#4a3221] px-4 py-7 text-center text-xs font-black uppercase tracking-[0.35em] text-[#f7f0eb] shadow-2xl transition-all active:scale-95"
      reserveHereText="Reservar mi limpieza"
      showReserveWhatsapp={false}
      whatsappContext={WHATSAPP_CONTEXT}
    />
  );
}

function ReviewsCarousel() {
  // En el servidor y al hidratar vale REFERENCE_DATE; en el navegador, el día de hoy.
  const now = useSyncExternalStore(subscribeNever, todayStart, () => REFERENCE_DATE);
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
  const [active, setActive] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);

  const onScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    setActive(Math.min(REVIEWS.length - 1, Math.round(el.scrollLeft / (290 + 12))));
  };

  const toggle = (index: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  return (
    <>
      <div
        ref={trackRef}
        onScroll={onScroll}
        className="no-scrollbar flex snap-x snap-mandatory items-start gap-3 overflow-x-auto scroll-px-[22px] pt-1 pb-2.5"
      >
        <span aria-hidden="true" className="w-2.5 shrink-0" />
        {REVIEWS.map((review, index) => {
          const isLong = review.text.length > REVIEW_CLAMP_CHARS;
          const isOpen = expanded.has(index);
          return (
            <article
              key={review.name}
              className="flex w-[290px] shrink-0 snap-start flex-col gap-2.5 rounded-[14px] border border-[#dadce0] bg-white p-4 font-[family-name:Arial,Helvetica,sans-serif]"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="grid size-[38px] shrink-0 place-items-center rounded-full text-base font-bold text-white"
                  style={{ background: AVATAR_COLORS[index % AVATAR_COLORS.length] }}
                >
                  {review.name.charAt(0)}
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-bold text-[#202124]">{review.name}</span>
                  <span className="text-xs text-[#5f6368]">{relativeTime(review.date, now)}</span>
                </div>
                <GoogleMark size={18} />
              </div>
              <span className="text-[15px] tracking-[1px] text-[#FBBC04]" aria-label="5 de 5 estrellas">
                ★★★★★
              </span>
              <p
                className={`m-0 text-sm leading-normal text-[#3c4043] ${isOpen ? "" : "line-clamp-7"}`}
              >
                {review.text}
              </p>
              {isLong ? (
                <button
                  type="button"
                  onClick={() => toggle(index)}
                  aria-expanded={isOpen}
                  className="self-start text-[13px] text-[#1a73e8]"
                >
                  {isOpen ? "Leer menos" : "Leer más"}
                </button>
              ) : null}
            </article>
          );
        })}
        <span aria-hidden="true" className="w-2.5 shrink-0" />
      </div>
      <div className="flex justify-center gap-1.5" aria-hidden="true">
        {REVIEWS.map((review, index) => (
          <span
            key={review.name}
            className={`h-1.5 rounded-[3px] transition-all ${
              index === active ? "w-[18px] bg-[#202124]" : "w-1.5 bg-[#dadce0]"
            }`}
          />
        ))}
      </div>
    </>
  );
}

/**
 * Antes y después: al tocar una foto se abre a pantalla completa. Se cierra con la X,
 * tocando fuera de la foto, con Escape o con «atrás» del celular (sin salir de la página).
 */
function CasesGallery() {
  const [open, setOpen] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open === null) return;
    // «Atrás» del celular cierra la foto en vez de sacar a la persona de la landing.
    window.history.pushState({ glowLightbox: true }, "");
    const onPop = () => setOpen(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") window.history.back();
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  const close = () => window.history.back();
  const item = open === null ? null : CASES[open];

  return (
    <>
      {CASES.map((c, index) => (
        <figure key={c.src} className="m-0 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => setOpen(index)}
            aria-label={`Ampliar foto: ${c.alt}`}
            className="relative block h-[600px] w-full cursor-zoom-in overflow-hidden rounded-[18px] p-0"
          >
            <Image
              src={landingAsset(`limpieza-facial/${c.src}`)}
              alt={c.alt}
              fill
              sizes="(max-width: 430px) 100vw, 386px"
              quality={60}
              className="object-cover"
            />
          </button>
          <figcaption className="text-[13px] text-[#7d5a44]">
            <b className="text-[#4a3221]">{c.title}</b> {c.desc} Arriba antes, abajo después.
          </figcaption>
        </figure>
      ))}
      {item ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={item.alt}
          onClick={close}
          className="fixed inset-0 z-[110] flex flex-col bg-[#140d08]"
        >
          <div className="flex items-center justify-between gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3 text-[#f7f0eb]">
            <p className="m-0 text-[13px] leading-snug">
              <b>{item.title}</b> {item.desc} Arriba antes, abajo después.
            </p>
            <button
              ref={closeRef}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                close();
              }}
              aria-label="Cerrar foto"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-[#f7f0eb] text-[#4a3221] shadow-lg"
            >
              <X size={22} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
          <div className="relative min-h-0 flex-1" onClick={(e) => e.stopPropagation()}>
            <Image
              src={landingAsset(`limpieza-facial/${item.src}`)}
              alt={item.alt}
              fill
              sizes="100vw"
              quality={75}
              className="object-contain"
            />
          </div>
          <div className="px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] text-center">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                close();
              }}
              className="rounded-full border border-[#f7f0eb]/40 px-6 py-3 text-xs font-extrabold uppercase tracking-[0.2em] text-[#f7f0eb]"
            >
              Volver
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function Faq() {
  return (
    <div className="flex flex-col gap-3">
      {FAQ.map((item, index) => (
        <details
          key={item.q}
          open={index === 0}
          className="rounded-[14px] border border-[#d4b499]/45 px-4 py-3.5"
        >
          <summary className="cursor-pointer text-sm font-bold">{item.q}</summary>
          <p className="mt-2.5 mb-0 text-sm leading-normal text-[#7d5a44]">{item.a}</p>
        </details>
      ))}
    </div>
  );
}

export function LimpiezaFacialLanding({ fontClassName }: { fontClassName: string }) {
  return (
    <div
      className={`${fontClassName} min-h-screen overflow-x-hidden bg-[#f7f0eb] font-[family-name:var(--font-montserrat)] text-[#4a3221] selection:bg-[#d4b499] selection:text-white`}
    >
      {/* 1 · Portada */}
      <section className="mx-auto flex max-w-[430px] flex-col items-center gap-[18px] px-[22px] pt-7 pb-10 text-center">
        <h1 className="m-0 flex flex-col items-center gap-[18px] font-[family-name:var(--font-playfair)] text-[40px] font-semibold leading-none tracking-[-0.02em] text-[#4a3221]">
          <span className="font-[family-name:var(--font-montserrat)] text-[10px] font-extrabold uppercase leading-normal tracking-[0.3em] text-[#a5846e]">
            Limpieza facial · Barranquilla
          </span>
          <span>
            Piel limpia y con glow
            <span className="mt-1 block font-[family-name:var(--font-cormorant)] text-[46px] font-medium italic tracking-normal text-[#b8916f]">
              desde la primera sesión
            </span>
          </span>
        </h1>
        <p className="m-0 text-[15px] leading-[1.55] text-[#7d5a44]">
          Si tu rostro luce opaco, pesado o sin vida, no necesitas más maquillaje encima. Retiramos lo que lo opaca y te devolvemos una piel más ligera, limpia y viva.
        </p>
        <a
          href="#resenas"
          className="flex items-center gap-2 rounded-full bg-white px-3.5 py-2 shadow-[0_6px_18px_-10px_rgba(74,50,33,0.35)]"
        >
          <GoogleMark size={18} label="Google" />
          <span className="text-sm font-extrabold text-[#202124]">5,0</span>
          <span className="text-sm tracking-[1px] text-[#FBBC04]" aria-hidden="true">
            ★★★★★
          </span>
          <span className="text-xs text-[#5f6368]">110 reseñas en Google</span>
        </a>
        <div className="grid w-full grid-cols-2 gap-2.5">
          <div className="relative h-[210px] overflow-hidden rounded-2xl">
            <Image
              src={landingAsset("limpieza-facial/extraccion/extraccion.jpg")}
              alt="Extracción profesional durante la limpieza facial"
              fill
              priority
              sizes="(max-width: 430px) 45vw, 200px"
              quality={60}
              className="object-cover"
            />
          </div>
          <div className="relative h-[210px] overflow-hidden rounded-2xl">
            <Image
              src={landingAsset("limpieza-facial/extraccion/piel-glow-min.jpg")}
              alt="Piel con glow después de la limpieza facial"
              fill
              priority
              sizes="(max-width: 430px) 45vw, 200px"
              quality={60}
              className="object-cover"
            />
          </div>
        </div>
        <div className="flex w-full flex-col gap-2.5">
          <CtaPair />
          <p className="m-0 text-xs text-[#7d5a44]">
            Valoración + limpieza · 1 h 30 min · Eliges día y hora en línea
          </p>
        </div>
      </section>

      {/* 2 · Reseñas de Google */}
      <section id="resenas" className="scroll-mt-4 bg-white py-10">
        <div className="mx-auto flex max-w-[430px] flex-col gap-5">
          <div className="flex items-center gap-3 px-[22px]">
            <GoogleMark size={34} label="Google" />
            <div className="flex flex-col gap-0.5 font-[family-name:Arial,Helvetica,sans-serif]">
              <span className="text-[17px] font-bold text-[#202124]">Excelente</span>
              <span className="text-[13px] text-[#5f6368]">
                <b className="text-[#202124]">5,0</b>{" "}
                <span className="tracking-[1px] text-[#FBBC04]" aria-hidden="true">
                  ★★★★★
                </span>{" "}
                · 110 reseñas
              </span>
            </div>
          </div>
          <ReviewsCarousel />
          <div className="flex flex-col gap-2.5 px-[22px] text-center">
            <CtaPair />
            <a
              href={GOOGLE_REVIEWS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-[#1a73e8] no-underline"
            >
              Ver las 110 reseñas en Google
            </a>
          </div>
        </div>
      </section>

      {/* 3 · Qué incluye */}
      <section className="mx-auto flex max-w-[430px] flex-col gap-5 px-[22px] py-11">
        <p className={EYEBROW}>Qué incluye</p>
        <h2 className={H2}>
          Un protocolo completo, <span className={H2_ACCENT}>no una limpieza más</span>
        </h2>
        <div className="no-scrollbar -mx-[22px] flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-[22px] pt-0.5 pb-1.5">
          <span aria-hidden="true" className="w-2.5 shrink-0" />
          {STAGES.map((stage) => (
            <figure
              key={stage.src}
              className="relative m-0 h-[330px] w-[230px] shrink-0 snap-start overflow-hidden rounded-[18px]"
            >
              <Image
                src={landingAsset(`limpieza-facial/${stage.src}`)}
                alt={stage.alt}
                fill
                sizes="230px"
                quality={60}
                className="object-cover"
              />
              <figcaption className="absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-gradient-to-t from-[rgba(46,31,20,0.85)] to-[rgba(46,31,20,0)] px-3.5 pt-10 pb-3.5 text-white">
                <b className="font-[family-name:var(--font-playfair)] text-[13px] text-[#e8cdb5]">
                  {stage.n}
                </b>
                <span className="text-sm font-bold leading-[1.25]">{stage.title}</span>
              </figcaption>
            </figure>
          ))}
          <span aria-hidden="true" className="w-2.5 shrink-0" />
        </div>
        <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
          {STEPS.map((step, index) => (
            <li
              key={step}
              className="flex items-baseline gap-3 rounded-[14px] bg-white px-3.5 py-3 text-sm"
            >
              <b className="font-[family-name:var(--font-playfair)] text-[#b8916f]">
                {String(index + 1).padStart(2, "0")}
              </b>
              {step}
            </li>
          ))}
        </ol>
        <p className="m-0 text-sm leading-[1.55] text-[#7d5a44]">
          <b className="text-[#4a3221]">¿Duele?</b> No. Puedes sentir pequeñas molestias en algunas extracciones, pero es un procedimiento bastante cómodo.
        </p>
        <CtaPair />
      </section>

      {/* 4 · Casos */}
      <section className="bg-white">
        <div className="mx-auto flex max-w-[430px] flex-col gap-[22px] px-[22px] py-11">
          <p className={EYEBROW}>Resultados reales</p>
          <h2 className={H2}>
            Antes y después <span className={H2_ACCENT}>en nuestra cabina</span>
          </h2>
          <CasesGallery />
          <CtaPair />
        </div>
      </section>

      {/* 5 · Cómo reservar */}
      <section className="mx-auto flex max-w-[430px] flex-col gap-[18px] px-[22px] py-11">
        <p className={EYEBROW}>Así de fácil</p>
        <h2 className="m-0 font-[family-name:var(--font-playfair)] text-[30px] font-semibold leading-[1.1] text-[#4a3221]">
          Reserva en un minuto
        </h2>
        <div className="flex flex-col gap-3">
          {[
            [<b key="t">Toca «Reservar mi limpieza»</b>, " y elige el día que prefieras."],
            [<b key="t">Escoge tu hora</b>, " y confirma tu cita aquí mismo, en un minuto."],
            [<b key="t">Llegas a tu cita</b>, " y sales con la piel limpia y luminosa."],
          ].map(([title, rest], index) => (
            <div key={index} className="flex items-start gap-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#4a3221] text-sm font-extrabold text-[#f7f0eb]">
                {index + 1}
              </span>
              <p className="m-0 text-sm leading-normal">
                {title}
                {rest}
              </p>
            </div>
          ))}
        </div>
        <CtaPair />
      </section>

      {/* 6 · Preguntas frecuentes */}
      <section className="bg-white">
        <div className="mx-auto flex max-w-[430px] flex-col gap-3 px-[22px] py-11">
          <p className={`${EYEBROW} mb-1.5`}>Preguntas frecuentes</p>
          <Faq />
          <CtaPair className="mt-2.5" />
        </div>
      </section>

      {/* 7 · Cierre */}
      <section className="mx-auto flex max-w-[430px] flex-col items-center gap-[18px] px-[22px] pt-[52px] pb-[120px] text-center md:pb-[52px]">
        <span className="h-px w-14 bg-[#d4b499]" />
        <h2 className="m-0 font-[family-name:var(--font-playfair)] text-4xl font-semibold uppercase leading-none tracking-[-0.02em] text-[#4a3221]">
          Devuélvele
          <span className="block font-[family-name:var(--font-cormorant)] text-[42px] font-medium normal-case italic tracking-normal text-[#b8916f]">
            la luz a tu piel
          </span>
        </h2>
        <p className="m-0 text-sm leading-[1.55] text-[#7d5a44]">
          Cra. 50 #74-120, {LOCAL_SEO.city} · Lunes a sábado, 8:00 a. m. a 6:00 p. m.
        </p>
        <CtaPair />
      </section>

      {/* Barra fija del celular */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#d4b499]/40 bg-[#f7f0eb]/95 px-[22px] py-3 backdrop-blur md:hidden">
        <BookingCtaButtons
          className="mx-auto flex w-full max-w-[386px]"
          reserveHereClassName="w-full flex-1 rounded-full bg-[#4a3221] px-[18px] py-4 text-center text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#f7f0eb] transition-all active:scale-95"
          reserveHereText="Reservar mi limpieza"
          showReserveWhatsapp={false}
          whatsappContext={WHATSAPP_CONTEXT}
        />
      </div>

      <style>{`
        .no-scrollbar { scrollbar-width: none; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        /* El botón flotante de WhatsApp de la web sube por encima de la barra fija. */
        @media (max-width: 767px) { .whatsapp-fab { bottom: 88px; } }
      `}</style>
    </div>
  );
}
