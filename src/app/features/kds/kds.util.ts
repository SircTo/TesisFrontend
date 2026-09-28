// Cálculos puros de la pantalla KDS.

export const ESPERA_AMBAR_MIN = 10;
export const ESPERA_ROJA_MIN = 20;
export const KDS_INTERVALO_MS = 5000;

export type ColorEspera = 'normal' | 'ambar' | 'rojo';

export function minutosDesde(fecha: string, ahora: number): number {
  return Math.max(0, Math.floor((ahora - new Date(fecha).getTime()) / 60000));
}

export function colorEspera(fecha: string, ahora: number): ColorEspera {
  const min = minutosDesde(fecha, ahora);
  if (min >= ESPERA_ROJA_MIN) return 'rojo';
  if (min >= ESPERA_AMBAR_MIN) return 'ambar';
  return 'normal';
}

// Envíos que aparecen por primera vez (para el aviso sonoro).
export function enviosNuevos(anteriores: number[], actuales: number[]): number[] {
  const vistos = new Set(anteriores);
  return actuales.filter((id) => !vistos.has(id));
}

// Qué mostrar cuando falla la carga de pedidos. null = nada (el 401 lo maneja el
// interceptor volviendo al login). Solo status 0 (o sin status) es falta de red;
// cualquier otra respuesta del servidor muestra su mensaje.
export function errorDeCarga(
  err: { status?: number; error?: { message?: string } | null } | null | undefined
): { sinConexion: boolean; mensaje: string | null } | null {
  const status = err?.status;
  if (status === 401) return null;
  if (!status) return { sinConexion: true, mensaje: null };
  return { sinConexion: false, mensaje: err?.error?.message ?? 'No se pudieron cargar los pedidos.' };
}
