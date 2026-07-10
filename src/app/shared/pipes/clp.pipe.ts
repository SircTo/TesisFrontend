import { Pipe, PipeTransform } from '@angular/core';

/**
 * Formatea un monto en pesos chilenos: 5000 -> "$5.000" (sin decimales).
 * Uso: {{ producto.precio | clp }}
 */
@Pipe({ name: 'clp', standalone: true })
export class ClpPipe implements PipeTransform {
  private readonly fmt = new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  });

  transform(value: number | string | null | undefined): string {
    if (value === null || value === undefined || value === '') return '';
    const n = Number(value);
    if (Number.isNaN(n)) return String(value);
    return this.fmt.format(n);
  }
}
