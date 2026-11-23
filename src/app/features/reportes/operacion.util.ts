/** Helpers de la pestaña Operación: preparación por área, cantidades de insumos y diferencias de arqueo. */

const UN_DECIMAL = new Intl.NumberFormat('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const HASTA_TRES = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 3 });
const CLP = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });

/** 12.44 → '12,4 min'. */
export function textoMinutos(min: number): string {
  return `${UN_DECIMAL.format(min)} min`;
}

/** 'cocina' → 'Cocina'. */
export function nombreArea(area: string): string {
  return area ? area[0].toUpperCase() + area.slice(1) : area;
}

// Cocina primero y barra después, como en el resto de la app; otra área (si apareciera), al final.
const ORDEN_AREAS = ['cocina', 'barra'];
function ordenArea(area: string): number {
  const i = ORDEN_AREAS.indexOf(area);
  return i < 0 ? ORDEN_AREAS.length : i;
}

export interface SeriePreparacion {
  area: string;
  /** Promedio en minutos por día; null si esa área no tuvo ítems medidos ese día. */
  valores: (number | null)[];
}

/**
 * Pasa el promedio por día y área (una fila por par) a días ordenados y una serie por área.
 * Solo aparecen los días con alguna medición.
 */
export function seriesPreparacion(filas: { etiqueta: string; area: string; promedio_min: number }[]): {
  etiquetas: string[];
  series: SeriePreparacion[];
} {
  const etiquetas = [...new Set(filas.map((f) => f.etiqueta))].sort();
  const areas = [...new Set(filas.map((f) => f.area))].sort((a, b) => ordenArea(a) - ordenArea(b) || a.localeCompare(b));
  const series = areas.map((area) => {
    const porDia = new Map(filas.filter((f) => f.area === area).map((f) => [f.etiqueta, f.promedio_min]));
    return { area, valores: etiquetas.map((e) => porDia.get(e) ?? null) };
  });
  return { etiquetas, series };
}

/** 12.3456 + 'kg' → '12,346 kg' (hasta 3 decimales). */
export function textoCantidad(cantidad: number, unidad: string): string {
  const n = HASTA_TRES.format(cantidad);
  return unidad ? `${n} ${unidad}` : n;
}

/** Diferencia de arqueo con signo: '−$1.500' (falta), '+$2.000' (sobra), '$0'. */
export function textoDiferencia(monto: number): string {
  if (monto === 0) return CLP.format(0);
  return `${monto > 0 ? '+' : '−'}${CLP.format(Math.abs(monto))}`;
}

export function claseDiferencia(monto: number): 'neg' | 'pos' | 'cero' {
  return monto < 0 ? 'neg' : monto > 0 ? 'pos' : 'cero';
}

export interface Diferencias {
  efectivo: number;
  tarjeta: number;
  transferencia: number;
  total: number;
}

/** Suma de las diferencias de todas las sesiones, por tipo de pago y total. */
export function totalDiferencias(filas: Diferencias[]): Diferencias {
  return filas.reduce(
    (t, d) => ({
      efectivo: t.efectivo + d.efectivo,
      tarjeta: t.tarjeta + d.tarjeta,
      transferencia: t.transferencia + d.transferencia,
      total: t.total + d.total,
    }),
    { efectivo: 0, tarjeta: 0, transferencia: 0, total: 0 }
  );
}

const PARTES_CHILE = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Santiago',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** ISO → 'dd/MM/yyyy HH:mm' en hora de Chile, sin importar la zona del navegador. */
export function fechaHoraChile(iso: string): string {
  const p = Object.fromEntries(PARTES_CHILE.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p['day']}/${p['month']}/${p['year']} ${p['hour']}:${p['minute']}`;
}
