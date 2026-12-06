'use client';

import { useEffect } from 'react';
import { captureVisitAttribution } from './visit-attribution';

/** Registra de dónde llegó la visita (campaña, anuncio u orgánico). Ver `visit-attribution.ts`. */
export function VisitAttributionCapture() {
  useEffect(() => {
    captureVisitAttribution();
  }, []);
  return null;
}
