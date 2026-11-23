/** Presets de período de la barra de filtros. Todos incluyen el día de hoy. */
export type Preset = 'hoy' | '7d' | '30d' | '3m' | '6m' | '12m' | 'personalizado';

/** Pestañas del panel de reportes. */
export type Pestana = 'ventas' | 'productos' | 'operacion' | 'detalle';

/** Rango de días locales de Chile, ambos inclusive ('YYYY-MM-DD'). */
export interface Periodo {
  desde: string;
  hasta: string;
}

// en-CA formatea como YYYY-MM-DD.
const FORMATO_CHILE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Santiago',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Fecha de hoy en Chile ('YYYY-MM-DD'), sin importar la zona del navegador. */
export function hoyChile(ahora: Date = new Date()): string {
  return FORMATO_CHILE.format(ahora);
}

// Aritmética de fechas en UTC para que el horario de verano no corra el día.
function aFecha(iso: string): Date {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}

function aIso(f: Date): string {
  return f.toISOString().slice(0, 10);
}

function sumarDias(iso: string, dias: number): string {
  const f = aFecha(iso);
  f.setUTCDate(f.getUTCDate() + dias);
  return aIso(f);
}

// Resta meses ajustando al último día si el mes de destino es más corto (31/05 − 3m = 28/02).
function restarMeses(iso: string, meses: number): string {
  const f = aFecha(iso);
  const dia = f.getUTCDate();
  f.setUTCDate(1);
  f.setUTCMonth(f.getUTCMonth() - meses);
  const ultimo = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)).getUTCDate();
  f.setUTCDate(Math.min(dia, ultimo));
  return aIso(f);
}

const MESES: Record<'3m' | '6m' | '12m', number> = { '3m': 3, '6m': 6, '12m': 12 };

/**
 * Rango de un preset terminando en `hoy`.
 * 7d = hoy−6..hoy; 30d = hoy−29..hoy; Nm = (hoy − N meses + 1 día)..hoy.
 */
export function resolverPreset(p: Exclude<Preset, 'personalizado'>, hoy: string): Periodo {
  switch (p) {
    case 'hoy':
      return { desde: hoy, hasta: hoy };
    case '7d':
      return { desde: sumarDias(hoy, -6), hasta: hoy };
    case '30d':
      return { desde: sumarDias(hoy, -29), hasta: hoy };
    default:
      return { desde: sumarDias(restarMeses(hoy, MESES[p]), 1), hasta: hoy };
  }
}

/** Nombre del archivo en un encabezado Content-Disposition (con o sin comillas). */
export function nombreArchivo(disposicion: string | null, porDefecto: string): string {
  const m = disposicion?.match(/filename="?([^";]+)"?/i);
  return m ? m[1].trim() : porDefecto;
}
