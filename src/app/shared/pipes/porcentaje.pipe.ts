import { Pipe, PipeTransform } from '@angular/core';

/**
 * Redondea un porcentaje a un entero (la BD lo guarda como NUMERIC, ej. "25.00").
 * No se usan decimales de porcentaje en la app.
 */
export function redondearPorcentaje(valor: number | string | null | undefined): number {
  const n = Number(valor);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

/** Uso: {{ tipo.porcentaje_descuento | porcentaje }} -> "25%" */
@Pipe({ name: 'porcentaje', standalone: true })
export class PorcentajePipe implements PipeTransform {
  transform(valor: number | string | null | undefined): string {
    return `${redondearPorcentaje(valor)}%`;
  }
}
