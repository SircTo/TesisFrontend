import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgIcon } from '@ng-icons/core';

import { Kpi } from './reportes.service';
import { sentidoVariacion, textoVariacion } from './panel.util';
import { ClpPipe } from '../../shared/pipes/clp.pipe';

const CLP = new ClpPipe();
const ENTERO = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });

/**
 * Cuadro de indicador con su variación contra el período anterior.
 * Sube = verde con flecha arriba, baja = rojo con flecha abajo; sin período anterior, "sin comparación".
 */
@Component({
  selector: 'app-indicador',
  standalone: true,
  imports: [CommonModule, NgIcon],
  host: { class: 'ui-tile' },
  template: `
    <span class="ui-tile__label">
      {{ etiqueta }}
      <span class="ayuda" *ngIf="ayuda" [title]="ayuda" [attr.aria-label]="ayuda" role="img">
        <ng-icon name="matInfoOutline" size="15"></ng-icon>
      </span>
    </span>
    <span class="ui-tile__val">{{ formatear(kpi.actual) }}</span>
    <span class="var" [title]="tituloAnterior()">
      <ng-container *ngIf="texto() as t; else sinComparacion">
        <span class="ui-delta" [class.ui-delta--up]="sentido() === 'up'" [class.ui-delta--down]="sentido() === 'down'">
          <ng-icon *ngIf="sentido() === 'up'" name="matArrowUpwardOutline" size="14" aria-hidden="true"></ng-icon>
          <ng-icon *ngIf="sentido() === 'down'" name="matArrowDownwardOutline" size="14" aria-hidden="true"></ng-icon>
          {{ t }}
        </span>
        <span class="ui-tile__sub vs">vs. período anterior</span>
      </ng-container>
      <ng-template #sinComparacion><span class="ui-tile__sub vs">sin comparación</span></ng-template>
    </span>
  `,
  styles: [
    `
      .ui-tile__label { display: flex; align-items: center; gap: 4px; }
      .ayuda { display: inline-flex; color: var(--color-muted-2); cursor: help; }
      .var { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 6px; margin-top: 6px; }
      .vs { margin: 0; }
    `,
  ],
})
export class IndicadorComponent {
  @Input({ required: true }) etiqueta!: string;
  @Input({ required: true }) kpi!: Kpi;
  @Input() tipo: 'monto' | 'entero' = 'monto';
  @Input() ayuda?: string;

  texto(): string | null {
    return textoVariacion(this.kpi.variacion);
  }

  sentido(): 'up' | 'down' | null {
    return sentidoVariacion(this.kpi.variacion);
  }

  formatear(v: number): string {
    return this.tipo === 'monto' ? CLP.transform(v) : ENTERO.format(v);
  }

  // El valor del período anterior queda a mano al pasar el mouse.
  tituloAnterior(): string {
    return `Período anterior: ${this.formatear(this.kpi.anterior)}`;
  }
}
