/** Formatos y operaciones de tabla comunes a las pestañas de paneles (Ventas, Productos, Operación). */

export type Granularidad = 'hora' | 'dia' | 'semana' | 'mes';
export type Direccion = 'asc' | 'desc';

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/** Día ISO (1 = lunes … 7 = domingo) abreviado. */
export function nombreDia(dia: number): string {
  return DIAS[dia - 1] ?? String(dia);
}

/** 13 → '13:00'. */
export function etiquetaHora(hora: number): string {
  return `${String(hora).padStart(2, '0')}:00`;
}

// 'YYYY-MM-DD' o 'YYYY-MM-DD HH:00' (formato del backend) en sus partes.
function partes(etiqueta: string): { anio: string; mes: string; dia: string; hora: string } {
  const [fecha, hora = ''] = etiqueta.split(' ');
  const [anio, mes, dia] = fecha.split('-');
  return { anio, mes, dia, hora };
}

/** Etiqueta completa de un tramo de la evolución (la que va en el tooltip). */
export function etiquetaEvolucion(etiqueta: string, g: Granularidad): string {
  const { anio, mes, dia, hora } = partes(etiqueta);
  const dm = `${dia}/${mes}`;
  switch (g) {
    case 'hora':
      return hora ? `${dm} ${hora}` : dm;
    case 'semana':
      return `Semana del ${dm}`;
    case 'mes':
      return `${MESES[Number(mes) - 1]} ${anio}`;
    default:
      return dm;
  }
}

/** Etiqueta corta del eje X de la evolución. */
export function tickEvolucion(etiqueta: string, g: Granularidad): string {
  const { mes, dia, hora } = partes(etiqueta);
  if (g === 'hora' && hora) return hora;
  if (g === 'semana') return `${dia}/${mes}`;
  return etiquetaEvolucion(etiqueta, g);
}

/** Quita las filas sin ventas (monto y cantidad en 0) del principio y del final; las del medio se mantienen. */
export function recortarExtremos<T extends { monto: number; cantidad: number }>(filas: T[]): T[] {
  const conVentas = (f: T) => f.monto !== 0 || f.cantidad !== 0;
  const ini = filas.findIndex(conVentas);
  if (ini < 0) return [];
  let fin = filas.length - 1;
  while (!conVentas(filas[fin])) fin--;
  return filas.slice(ini, fin + 1);
}

/** Fracción del total (0..1), o null si el total es 0. */
export function participacion(monto: number, total: number): number | null {
  return total > 0 ? monto / total : null;
}

const UN_DECIMAL = new Intl.NumberFormat('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** 0.5878 → '58,8%'; null → '—'. */
export function textoPorcentaje(p: number | null): string {
  return p === null ? '—' : `${UN_DECIMAL.format(p * 100)}%`;
}

// Variación en % redondeada a un decimal (así el signo coincide con lo que se ve).
function variacionRedondeada(v: number): number {
  return Math.round(v * 1000) / 10;
}

/** Variación contra el período anterior: '+12,0%', '−34,4%' (signo menos tipográfico) o null si no hay comparación. */
export function textoVariacion(v: number | null): string | null {
  if (v === null) return null;
  const pct = variacionRedondeada(v);
  if (pct === 0) return `${UN_DECIMAL.format(0)}%`;
  return `${pct > 0 ? '+' : '−'}${UN_DECIMAL.format(Math.abs(pct))}%`;
}

/** 'up' si sube, 'down' si baja, null si no hay comparación o redondea a 0. */
export function sentidoVariacion(v: number | null): 'up' | 'down' | null {
  if (v === null) return null;
  const pct = variacionRedondeada(v);
  return pct > 0 ? 'up' : pct < 0 ? 'down' : null;
}

const COLLATOR = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

/** Copia ordenada por una columna. Estable: en empates se mantiene el orden original. */
export function ordenarPor<T>(filas: T[], col: keyof T, dir: Direccion): T[] {
  const signo = dir === 'asc' ? 1 : -1;
  return filas
    .map((f, i) => ({ f, i }))
    .sort((a, b) => {
      const x = a.f[col];
      const y = b.f[col];
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : COLLATOR.compare(String(x ?? ''), String(y ?? ''));
      return c * signo || a.i - b.i;
    })
    .map(({ f }) => f);
}

/** Los primeros n; null = todos. */
export function tomarTop<T>(filas: T[], n: number | null): T[] {
  return n === null ? filas : filas.slice(0, n);
}

function fechaCorta(iso: string): string {
  const { anio, mes, dia } = partes(iso);
  return `${dia}/${mes}/${anio}`;
}

function diasEntre(desde: string, hasta: string): number {
  const ms = Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`);
  return Math.round(ms / 86_400_000) + 1;
}

/** Subtítulo del período: 'Hoy', 'Últimos 7 días' (hasta 31 días terminando hoy) o el rango de fechas. */
export function textoPeriodo(desde: string, hasta: string, hoy: string): string {
  if (desde === hasta) return desde === hoy ? 'Hoy' : fechaCorta(desde);
  const n = diasEntre(desde, hasta);
  if (hasta === hoy && n <= 31) return `Últimos ${n} días`;
  return `${fechaCorta(desde)} – ${fechaCorta(hasta)}`;
}
