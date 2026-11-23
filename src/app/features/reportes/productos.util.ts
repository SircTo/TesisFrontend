/** Helpers de la pestaña Productos: catálogo del buscador, colores de la pila y filas de la evolución. */

import { GRIS_OTROS, escalaNavy } from '../../shared/graficos/paleta';
import { textoPorcentaje } from './panel.util';

/** Máximo de productos que se pueden elegir para la evolución (lo mismo acepta el backend). */
export const MAX_PRODUCTOS = 10;

export interface ProductoCatalogo {
  id: number;
  nombre: string;
  categoria_id: number | null;
}

const COLLATOR = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

/** Productos de la categoría (todos si es null), por nombre. */
export function productosDeCategoria<T extends ProductoCatalogo>(productos: T[], categoriaId: number | null): T[] {
  return productos
    .filter((p) => categoriaId === null || p.categoria_id === categoriaId)
    .sort((a, b) => COLLATOR.compare(a.nombre, b.nombre));
}

/**
 * Deja en la selección solo los productos de la categoría. Un producto de otra categoría
 * vendría con su serie en 0, porque el filtro de categoría también aplica a la evolución.
 */
export function depurarSeleccion(ids: number[], productos: ProductoCatalogo[], categoriaId: number | null): number[] {
  if (categoriaId === null) return ids;
  const validos = new Set(productos.filter((p) => p.categoria_id === categoriaId).map((p) => p.id));
  return ids.filter((id) => validos.has(id));
}

/** Agrega un producto al final de la selección, sin repetir ni pasar del máximo. */
export function agregarSeleccion(ids: number[], id: number): number[] {
  if (ids.includes(id) || ids.length >= MAX_PRODUCTOS) return ids;
  return [...ids, id];
}

/** Escala tonal de navy para los productos, en su orden, y gris para "Otros" (producto_id null). */
export function coloresSeries(series: { producto_id: number | null }[]): string[] {
  const escala = escalaNavy(series.filter((s) => s.producto_id !== null).length);
  let i = 0;
  return series.map((s) => (s.producto_id === null ? GRIS_OTROS : escala[i++]));
}

/** Por tramo, el índice de la última serie con cantidad (la de arriba de la pila); -1 si el tramo está vacío. */
export function topeSegmentos(series: { cantidades: number[] }[], tramos: number): number[] {
  return Array.from({ length: tramos }, (_, t) => {
    for (let i = series.length - 1; i >= 0; i--) if (series[i].cantidades[t] > 0) return i;
    return -1;
  });
}

/**
 * Quita los tramos sin ventas (de ninguna serie) del principio y del final; los del medio se mantienen.
 * Se usa por hora, como en "Ventas por hora": las horas con el local cerrado no aportan nada.
 */
export function recortarEvolucion<S extends { cantidades: number[] }>(e: { etiquetas: string[]; series: S[] }): {
  etiquetas: string[];
  series: S[];
} {
  const conVentas = (t: number) => e.series.some((s) => (s.cantidades[t] ?? 0) > 0);
  let ini = 0;
  while (ini < e.etiquetas.length && !conVentas(ini)) ini++;
  let fin = e.etiquetas.length - 1;
  while (fin >= ini && !conVentas(fin)) fin--;
  return {
    etiquetas: e.etiquetas.slice(ini, fin + 1),
    series: e.series.map((s) => ({ ...s, cantidades: s.cantidades.slice(ini, fin + 1) })),
  };
}

export interface FilaEvolucion {
  etiqueta: string;
  cantidades: number[];
  total: number;
}

/** Vista de tabla de la evolución: una fila por tramo, con la cantidad de cada serie y el total. */
export function filasEvolucion(etiquetas: string[], series: { cantidades: number[] }[]): FilaEvolucion[] {
  return etiquetas.map((etiqueta, t) => {
    const cantidades = series.map((s) => s.cantidades[t] ?? 0);
    return { etiqueta, cantidades, total: cantidades.reduce((a, b) => a + b, 0) };
  });
}

/** 'basado en el 64,0% de las ventas'; sin ventas en el período no hay cobertura. */
export function textoCobertura(cobertura: number | null): string {
  return cobertura === null ? 'sin ventas en el período' : `basado en el ${textoPorcentaje(cobertura)} de las ventas`;
}
