import { Component, ElementRef, Input, OnChanges, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Chart, ChartConfiguration } from 'chart.js/auto';

import { colorToken } from '../graficos/paleta';

/**
 * Envoltorio de Chart.js con la paleta de la app. Recibe la configuración ya armada;
 * recrea el gráfico cuando cambia y muestra un texto en vez de un canvas en blanco si no hay datos.
 */
@Component({
  selector: 'app-grafico',
  standalone: true,
  imports: [CommonModule],
  template: `
    <p class="muted" *ngIf="sinDatos">{{ vacio }}</p>
    <!-- Chart.js pide un contenedor relativo con alto propio. -->
    <div class="wrap" *ngIf="!sinDatos" [style.--alto.px]="alto ?? null">
      <canvas #canvas></canvas>
    </div>
  `,
  styles: [
    `
      :host { display: block; min-width: 0; }
      .muted { color: var(--color-muted); font-size: 0.9rem; margin: 0; }
      // Sin alto explícito: 280px, y 240px en celular. Un alto explícito se respeta siempre
      // (p. ej. barras horizontales que crecen con la cantidad de categorías).
      .wrap { position: relative; height: var(--alto, 280px); }
      @media (max-width: 480px) { .wrap { height: var(--alto, 240px); } }
    `,
  ],
})
export class GraficoComponent implements OnChanges, OnDestroy {
  @Input() config: ChartConfiguration | null = null;
  /** Alto en px. Si no se da, 280px (240px en celular). */
  @Input() alto?: number;
  @Input() vacio = 'Sin datos para este período.';

  @ViewChild('canvas') canvas?: ElementRef<HTMLCanvasElement>;

  sinDatos = true;
  private chart?: Chart;

  ngOnChanges(): void {
    this.destruir();
    this.sinDatos = this.estaVacio(this.config);
    if (this.sinDatos || !this.config) return;
    // El canvas aparece al renderizar el *ngIf: se dibuja en el siguiente microtask.
    queueMicrotask(() => this.dibujar());
  }

  ngOnDestroy(): void {
    this.destruir();
  }

  private dibujar(): void {
    if (!this.canvas || !this.config || this.sinDatos) return;
    this.destruir();
    Chart.defaults.font.family = colorToken('--font-ui') || Chart.defaults.font.family;
    Chart.defaults.color = colorToken('--color-muted') || Chart.defaults.color as string;
    this.chart = new Chart(this.canvas.nativeElement, this.config);
  }

  private destruir(): void {
    this.chart?.destroy();
    this.chart = undefined;
  }

  private estaVacio(c: ChartConfiguration | null): boolean {
    const d = c?.data;
    if (!d || !d.labels?.length) return true;
    return d.datasets.every((ds) => (ds.data as unknown[]).reduce<number>((s, v) => s + (typeof v === 'number' ? v : 0), 0) === 0);
  }
}
