import { NextRequest, NextResponse } from "next/server";

/**
 * Contacto web: quien dejó sus datos en el formulario de contacto.
 *
 * Va a Vyva con la API key del negocio (NEXT_FORMS_API_KEY), que nunca sale al navegador:
 * vyva-chat-api `POST whatsapp/conversions/web-lead`. Vyva no lo crea como cliente (no lo es
 * hasta que agenda o paga): lo guarda en su tabla de conversiones, por el teléfono cifrado y con
 * el origen de la visita, para atribuirle la cita o la venta cuando la haga. Si vino de un
 * anuncio de Google, sube además «Contacto web» a Google Ads con el mismo id que el «Lead» de Meta.
 */

const ATTRIBUTION_FIELDS = [
  "source", "medium", "campaign", "campaignId", "adGroupId", "adId", "term", "content",
  "matchType", "network", "device", "gclid", "gbraid", "wbraid", "fbclid", "fbp", "fbc",
  "externalId", "referrer", "landingPage", "site", "capturedAt",
] as const;

/** Base de las APIs de Vyva («…/api»). */
function vyvaApiBase(): string {
  const forms =
    process.env.NEXT_FORMS_API_BASE ||
    process.env.NEXT_PUBLIC_FORMS_API_BASE ||
    "https://kpdlrafaa7.execute-api.us-east-1.amazonaws.com/api/forms";
  return (process.env.NEXT_VYVA_API_BASE || forms.replace(/\/forms\/?$/, "")).replace(/\/$/, "");
}

const text = (v: unknown, max: number) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;

/** Solo lo que Vyva acepta (rechaza cualquier campo de más), recortado. */
function readLead(body: unknown): Record<string, unknown> | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const phone = text(b.phone, 30);
  if (!phone) return null;

  const a = (b.attribution ?? {}) as Record<string, unknown>;
  const attribution: Record<string, string> = {};
  for (const field of ATTRIBUTION_FIELDS) {
    const v = text(a[field], 500);
    if (v) attribution[field] = v;
  }
  const email = text(b.email, 100);
  const out: Record<string, unknown> = {
    phone,
    // Vyva valida el correo: uno mal escrito haría perder todo el contacto.
    ...(email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? { email } : {}),
    ...(text(b.eventId, 100) ? { eventId: text(b.eventId, 100) } : {}),
    ...(text(b.form, 60) ? { form: text(b.form, 60) } : {}),
    ...(text(b.pagePath, 500) ? { pagePath: text(b.pagePath, 500) } : {}),
    ...(Object.keys(attribution).length ? { attribution } : {}),
  };
  return out;
}

export async function POST(request: NextRequest) {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "invalid_json" }, { status: 400 });
  }

  const lead = readLead(parsed);
  if (!lead) {
    return NextResponse.json({ success: false, error: "sin_telefono" }, { status: 400 });
  }
  const apiKey = process.env.NEXT_FORMS_API_KEY?.trim();
  if (!apiKey) {
    console.error("[Contacto web] Falta NEXT_FORMS_API_KEY: el contacto no llega a Vyva");
    return NextResponse.json({ success: false, error: "sin_api_key" }, { status: 200 });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${vyvaApiBase()}/whatsapp/conversions/web-lead`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": apiKey },
      body: JSON.stringify(lead),
      signal: controller.signal,
    });
    const upstream = await res.text().catch(() => "");
    if (!res.ok) {
      console.error(`[Contacto web] Vyva respondió ${res.status}:`, upstream.slice(0, 500));
      return NextResponse.json({ success: false, upstream: { status: res.status } }, { status: 200 });
    }
    console.log("[Contacto web] Registrado en Vyva:", upstream.slice(0, 300));
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error(
      "[Contacto web] Falló:",
      error instanceof Error && error.name === "AbortError" ? "tiempo agotado" : error,
    );
    return NextResponse.json({ success: false }, { status: 200 });
  } finally {
    clearTimeout(timeoutId);
  }
}
