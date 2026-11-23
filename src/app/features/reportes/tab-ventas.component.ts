import { Component, DestroyRef, Input, OnChanges, SimpleChanges, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgIcon } from '@ng-icons/core';
import { ChartConfiguration, TooltipItem } from 'chart.js';
import { Subscription } from 'rxjs';

import { PanelVentas, ReportesService } from './reportes.service';
import { Periodo, hoyChile } from './reportes.util';
import {
  etiquetaEvolucion,
  etiquetaHora,
  nombreDia,
  participacion,
  recortarExtremos,
  textoPeriodo,
  textoPorcentaje,
  tickEvolucion,
} from './panel.util';
import { TablaOrdenable } from './tabla-ordenable';
import { colores, tooltipBase } from './graficos-panel';
import { IndicadorComponent } from './indicador.component';
import { GraficoComponent } from '../../shared/components/grafico.component';
import { SelectComponent, SelectOption } from '../../shared/components/select.component';
import { montoCompacto } from '../../shared/graficos/paleta';
import { ClpPipe } from '../../shared/pipes/clp.pipe';

const CLP = new ClpPipe();
const ENTERO = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });
const GRANULARIDAD: Record<PanelVentas['periodo']['granularidad'], string> = {
  hora: 'por hora',
  dia: 'por día',
  semana: 'por semana',
  mes: 'por mes',
};

type Garzon = PanelVentas['garzones'][number] & { pos: number };
type Anulacion = PanelVentas['anulaciones'][number];
interface FilaLeyenda {
  nombre: string;
  monto: number;
  porcentaje: number | null;
}

function capitalizar(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

function leyenda(filas: { nombre: string; monto: number }[]): FilaLeyenda[] {
  const total = filas.reduce((s, f) => s + f.monto, 0);
  return filas.map((f) => ({ ...f, porcentaje: participacion(f.monto, total) }));
}

// ---------- Configuración de gráficos (paleta de la app) ----------

const lineaVentas = (n: number) => `${ENTERO.format(n)} ${n === 1 ? 'venta' : 'ventas'}`;

/** Barras navy verticales de monto (por día de la semana, por hora). La cantidad de ventas va en el tooltip. */
function barrasMonto(labels: string[], montos: number[], cantidades: number[]): ChartConfiguration {
  const c = colores();
  return {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Ventas netas', data: montos, backgroundColor: c.navy, borderRadius: 4, borderSkipped: 'start', maxBarThickness: 24 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      locale: 'es-CL',
      plugins: {
        legend: { display: false },
        tooltip: {
          ...tooltipBase(c.tinta),
          displayColors: false,
          callbacks: {
            label: (ctx: TooltipItem<'bar'>) => CLP.transform(ctx.parsed.y),
            afterLabel: (ctx: TooltipItem<'bar'>) => lineaVentas(cantidades[ctx.dataIndex]),
          },
        },
      },
      scales: {
        x: { grid: { display: false }, border: { color: c.grilla }, ticks: { maxRotation: 0, autoSkip: true } },
        y: {
          beginAtZero: true,
          grid: { color: c.grilla },
          border: { display: false },
          ticks: { maxTicksLimit: 5, callback: (v) => montoCompacto(Number(v)) },
        },
      },
    },
  } as ChartConfiguration;
}

/** Barras navy horizontales (medios de pago, zonas). */
function barrasHorizontales(labels: string[], montos: number[], cantidades: number[]): ChartConfiguration {
  const c = colores();
  return {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Monto', data: montos, backgroundColor: c.navy, borderRadius: 4, borderSkipped: 'start', maxBarThickness: 24 },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      locale: 'es-CL',
      plugins: {
        legend: { display: false },
        tooltip: {
          ...tooltipBase(c.tinta),
          displayColors: false,
          callbacks: {
            label: (ctx: TooltipItem<'bar'>) => CLP.transform(ctx.parsed.x),
            afterLabel: (ctx: TooltipItem<'bar'>) => lineaVentas(cantidades[ctx.dataIndex]),
          },
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          grid: { color: c.grilla },
          border: { display: false },
          ticks: { maxTicksLimit: 5, callback: (v) => montoCompacto(Number(v)) },
        },
        y: { grid: { display: false }, border: { color: c.grilla } },
      },
    },
  } as ChartConfiguration;
}

/** Evolución: barras navy de monto y línea roja de cantidad de ventas en el eje derecho (y1). */
function evolucion(d: PanelVentas): ChartConfiguration {
  const c = colores();
  const g = d.periodo.granularidad;
  const ticks = d.evolucion.map((e) => tickEvolucion(e.etiqueta, g));
  return {
    type: 'bar',
    data: {
      labels: d.evolucion.map((e) => etiquetaEvolucion(e.etiqueta, g)),
      datasets: [
        {
          type: 'bar',
          label: 'Ventas netas',
          data: d.evolucion.map((e) => e.monto),
          backgroundColor: c.navy,
          borderRadius: 4,
          borderSkipped: 'start',
          maxBarThickness: 24,
          yAxisID: 'y',
          pointStyle: 'rect',
          order: 2,
        },
        {
          type: 'line',
          label: 'Cantidad de ventas',
          data: d.evolucion.map((e) => e.cantidad),
          borderColor: c.rojo,
          backgroundColor: c.rojo,
          borderWidth: 2,
          borderCapStyle: 'round',
          borderJoinStyle: 'round',
          pointRadius: d.evolucion.length > 40 ? 0 : 3,
          pointHoverRadius: 5,
          pointBorderColor: '#fff',
          pointBorderWidth: 1,
          pointStyle: 'circle',
          yAxisID: 'y1',
          order: 1,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      locale: 'es-CL',
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          // La línea se dibuja encima (order), pero en la leyenda y el tooltip el monto va primero.
          labels: { usePointStyle: true, boxWidth: 8, boxHeight: 8, padding: 14, sort: (a, b) => (a.datasetIndex ?? 0) - (b.datasetIndex ?? 0) },
        },
        tooltip: {
          ...tooltipBase(c.tinta),
          usePointStyle: true,
          itemSort: (a: TooltipItem<'bar' | 'line'>, b: TooltipItem<'bar' | 'line'>) => a.datasetIndex - b.datasetIndex,
          callbacks: {
            label: (ctx: TooltipItem<'bar' | 'line'>) =>
              ctx.dataset.yAxisID === 'y1' ? ` ${lineaVentas(ctx.parsed.y ?? 0)}` : ` Ventas netas ${CLP.transform(ctx.parsed.y)}`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { color: c.grilla },
          ticks: { maxRotation: 0, autoSkip: true, autoSkipPadding: 12, callback: (v) => ticks[Number(v)] },
        },
        y: {
          beginAtZero: true,
          position: 'left',
          grid: { color: c.grilla },
          border: { display: false },
          ticks: { maxTicksLimit: 5, callback: (v) => montoCompacto(Number(v)) },
        },
        y1: {
          beginAtZero: true,
          position: 'right',
          grid: { display: false },
          border: { display: false },
          ticks: { maxTicksLimit: 5, precision: 0 },
          title: { display: true, text: 'N° de ventas' },
        },
      },
    },
  } as ChartConfiguration;
}

/**
 * Pestaña Ventas: indicadores con su variación, evolución, día de la semana, hora,
 * medios de pago, zonas, ranking de garzones e histórico de anulaciones.
 */
@Component({
  selector: 'app-tab-ventas',
  standalone: true,
  imports: [CommonModule, NgIcon, ClpPipe, IndicadorComponent, GraficoComponent, SelectComponent],
  template: `
    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

    <section class="ui-card" *ngIf="!datos() && cargando()">
      <p class="muted">Cargando…</p>
    </section>

    <div class="panel" *ngIf="datos() as d" [class.actualizando]="cargando()" [attr.aria-busy]="cargando()">
      <div class="ui-tiles indicadores">
        <app-indicador etiqueta="Ventas brutas" [kpi]="d.indicadores.ventas_brutas"
          ayuda="Suma de cantidad × precio de lo vendido, antes de descuentos. No incluye propina."></app-indicador>
        <app-indicador etiqueta="Ventas netas" [kpi]="d.indicadores.ventas_netas"
          ayuda="Ventas brutas menos descuentos."></app-indicador>
        <app-indicador etiqueta="Descuentos" [kpi]="d.indicadores.descuentos"
          ayuda="Descuentos por producto más el descuento por tipo de cliente."></app-indicador>
        <app-indicador etiqueta="Cantidad de ventas" tipo="entero" [kpi]="d.indicadores.cantidad_ventas"></app-indicador>
        <app-indicador etiqueta="Promedio por venta" [kpi]="d.indicadores.promedio_venta"
          ayuda="Ventas netas divididas por la cantidad de ventas."></app-indicador>
      </div>

      <section class="ui-card">
        <header class="card-head">
          <div>
            <h3>Evolución de ventas</h3>
            <p class="sub">{{ subtitulo() }} · {{ granularidad() }}</p>
          </div>
        </header>
        <app-grafico [config]="cfgEvolucion()" [alto]="300" vacio="Sin ventas en este período."></app-grafico>
      </section>

      <div class="fila">
        <section class="ui-card">
          <header class="card-head">
            <div>
              <h3>Ventas por día de la semana</h3>
              <p class="sub">{{ subtitulo() }}</p>
            </div>
          </header>
          <app-grafico [config]="cfgDia()" vacio="Sin ventas en este período."></app-grafico>
        </section>
        <section class="ui-card">
          <header class="card-head">
            <div>
              <h3>Ventas por hora</h3>
              <p class="sub">{{ subtitulo() }} · sin las horas extremas sin ventas</p>
            </div>
          </header>
          <app-grafico [config]="cfgHora()" vacio="Sin ventas en este período."></app-grafico>
        </section>
      </div>

      <div class="fila par">
        <section class="ui-card">
          <header class="card-head">
            <div>
              <h3>Medios de pago</h3>
              <p class="sub">{{ subtitulo() }}</p>
            </div>
            <span class="ayuda" role="img" title="Suma de los pagos por medio de pago, sin propina."
              aria-label="Suma de los pagos por medio de pago, sin propina.">
              <ng-icon name="matInfoOutline" size="18"></ng-icon>
            </span>
          </header>
          <app-grafico [config]="cfgMedios()" [alto]="altoBarras(d.medios_pago.length)" vacio="Sin pagos en este período."></app-grafico>
          <ng-container *ngTemplateOutlet="tablaLeyenda; context: { $implicit: leyendaMedios(), titulo: 'Medio de pago' }"></ng-container>
        </section>
        <section class="ui-card">
          <header class="card-head">
            <div>
              <h3>Ventas por zona</h3>
              <p class="sub">{{ subtitulo() }}</p>
            </div>
            <span class="ayuda" role="img" title="Ventas netas según la zona de la mesa."
              aria-label="Ventas netas según la zona de la mesa.">
              <ng-icon name="matInfoOutline" size="18"></ng-icon>
            </span>
          </header>
          <app-grafico [config]="cfgZonas()" [alto]="altoBarras(d.por_zona.length)" vacio="Sin ventas en este período."></app-grafico>
          <ng-container *ngTemplateOutlet="tablaLeyenda; context: { $implicit: leyendaZonas(), titulo: 'Zona' }"></ng-container>
        </section>
      </div>

      <section class="ui-card">
        <header class="card-head">
          <div>
            <h3>Ranking de garzones</h3>
            <p class="sub">{{ subtitulo() }} · ventas netas de sus comandas</p>
          </div>
          <label class="top" *ngIf="garzones.total > 0">
            <span class="visually-hidden">Cantidad a mostrar</span>
            <app-select [options]="topOptions" [value]="garzones.top()" (valueChange)="garzones.top.set($any($event))"></app-select>
          </label>
        </header>
        <table class="ui-table ui-table--cards">
          <thead>
            <tr>
              <th class="num c-pos" [attr.aria-sort]="garzones.aria('pos')">
                <button type="button" class="orden" (click)="garzones.ordenar('pos')">
                  # <ng-icon [name]="garzones.icono('pos')" size="16" aria-hidden="true"></ng-icon>
                </button>
              </th>
              <th [attr.aria-sort]="garzones.aria('usuario')">
                <button type="button" class="orden" (click)="garzones.ordenar('usuario')">
                  Garzón <ng-icon [name]="garzones.icono('usuario')" size="16" aria-hidden="true"></ng-icon>
                </button>
              </th>
              <th class="num" [attr.aria-sort]="garzones.aria('cantidad_productos')">
                <button type="button" class="orden" (click)="garzones.ordenar('cantidad_productos')">
                  Productos <ng-icon [name]="garzones.icono('cantidad_productos')" size="16" aria-hidden="true"></ng-icon>
                </button>
              </th>
              <th class="num" [attr.aria-sort]="garzones.aria('monto')">
                <button type="button" class="orden" (click)="garzones.ordenar('monto')">
                  Ventas netas <ng-icon [name]="garzones.icono('monto')" size="16" aria-hidden="true"></ng-icon>
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let g of garzones.filas()">
              <td data-label="Posición" class="mono num c-pos">{{ g.pos }}</td>
              <td data-label="Garzón">{{ g.usuario }}</td>
              <td data-label="Productos" class="mono num">{{ entero(g.cantidad_productos) }}</td>
              <td data-label="Ventas netas" class="mono num">{{ g.monto | clp }}</td>
            </tr>
            <tr *ngIf="garzones.total === 0"><td colspan="4" class="muted ui-cell-full">Sin ventas en este período.</td></tr>
          </tbody>
        </table>
      </section>

      <section class="ui-card">
        <header class="card-head">
          <div>
            <h3>Histórico de anulaciones</h3>
            <p class="sub">{{ subtitulo() }} · comandas anuladas, por quien las anuló</p>
          </div>
          <label class="top" *ngIf="anulaciones.total > 0">
            <span class="visually-hidden">Cantidad a mostrar</span>
            <app-select [options]="topOptions" [value]="anulaciones.top()" (valueChange)="anulaciones.top.set($any($event))"></app-select>
          </label>
        </header>
        <table class="ui-table ui-table--cards">
          <thead>
            <tr>
              <th [attr.aria-sort]="anulaciones.aria('usuario')">
                <button type="button" class="orden" (click)="anulaciones.ordenar('usuario')">
                  Usuario <ng-icon [name]="anulaciones.icono('usuario')" size="16" aria-hidden="true"></ng-icon>
                </button>
              </th>
              <th class="num" [attr.aria-sort]="anulaciones.aria('comandas')">
                <button type="button" class="orden" (click)="anulaciones.ordenar('comandas')">
                  Comandas <ng-icon [name]="anulaciones.icono('comandas')" size="16" aria-hidden="true"></ng-icon>
                </button>
              </th>
              <th class="num" [attr.aria-sort]="anulaciones.aria('cantidad_productos')">
                <button type="button" class="orden" (click)="anulaciones.ordenar('cantidad_productos')">
                  Productos <ng-icon [name]="anulaciones.icono('cantidad_productos')" size="16" aria-hidden="true"></ng-icon>
                </button>
              </th>
              <th class="num" [attr.aria-sort]="anulaciones.aria('monto')">
                <button type="button" class="orden" (click)="anulaciones.ordenar('monto')">
                  Monto <ng-icon [name]="anulaciones.icono('monto')" size="16" aria-hidden="true"></ng-icon>
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let a of anulaciones.filas()">
              <td data-label="Usuario">{{ a.usuario }}</td>
              <td data-label="Comandas" class="mono num">{{ entero(a.comandas) }}</td>
              <td data-label="Productos" class="mono num">{{ entero(a.cantidad_productos) }}</td>
              <td data-label="Monto" class="mono num">{{ a.monto | clp }}</td>
            </tr>
            <tr *ngIf="anulaciones.total === 0"><td colspan="4" class="muted ui-cell-full">Sin anulaciones en este período.</td></tr>
          </tbody>
        </table>
      </section>
    </div>

    <!-- Leyenda en tabla de los gráficos de barras horizontales: monto y % del total. -->
    <ng-template #tablaLeyenda let-filas let-titulo="titulo">
      <table class="leyenda" *ngIf="filas.length">
        <thead>
          <tr><th>{{ titulo }}</th><th class="num">Monto</th><th class="num">%</th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let f of filas">
            <td>{{ f.nombre }}</td>
            <td class="mono num">{{ f.monto | clp }}</td>
            <td class="mono num">{{ porcentaje(f.porcentaje) }}</td>
          </tr>
        </tbody>
      </table>
    </ng-template>
  `,
  styleUrls: ['./panel.scss'],
  styles: [
    `
      // Día de la semana angosto y hora ancha; medios de pago y zonas a la par (.fila.par, en panel.scss).
      @media (min-width: 761px) {
        .fila:not(.par) { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); }
      }
    `,
  ],
})
export class TabVentasComponent implements OnChanges {
  private readonly service = inject(ReportesService);

  @Input({ required: true }) periodo!: Periodo;

  readonly datos = signal<PanelVentas | null>(null);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);

  readonly topOptions: SelectOption[] = [
    { value: 5, label: 'Top 5' },
    { value: 10, label: 'Top 10' },
    { value: 20, label: 'Top 20' },
    { value: null, label: 'Todos' },
  ];

  // El backend entrega garzones y anulaciones ordenados por monto (de mayor a menor): esa es la posición.
  private readonly listaGarzones = computed<Garzon[]>(() => (this.datos()?.garzones ?? []).map((g, i) => ({ ...g, pos: i + 1 })));
  private readonly listaAnulaciones = computed<Anulacion[]>(() => this.datos()?.anulaciones ?? []);
  readonly garzones = new TablaOrdenable<Garzon>(this.listaGarzones, { col: 'pos', dir: 'asc' }, ['usuario']);
  readonly anulaciones = new TablaOrdenable<Anulacion>(this.listaAnulaciones, { col: 'monto', dir: 'desc' }, ['usuario']);

  readonly subtitulo = computed(() => {
    const p = this.datos()?.periodo;
    return p ? textoPeriodo(p.desde, p.hasta, hoyChile()) : '';
  });
  readonly granularidad = computed(() => {
    const p = this.datos()?.periodo;
    return p ? GRANULARIDAD[p.granularidad] : '';
  });

  readonly cfgEvolucion = computed(() => {
    const d = this.datos();
    return d ? evolucion(d) : null;
  });
  readonly cfgDia = computed(() => {
    const filas = this.datos()?.por_dia_semana ?? [];
    return barrasMonto(filas.map((f) => nombreDia(f.dia)), filas.map((f) => f.monto), filas.map((f) => f.cantidad));
  });
  readonly cfgHora = computed(() => {
    const filas = recortarExtremos(this.datos()?.por_hora ?? []);
    return barrasMonto(filas.map((f) => etiquetaHora(f.hora)), filas.map((f) => f.monto), filas.map((f) => f.cantidad));
  });
  readonly cfgMedios = computed(() => {
    const filas = this.datos()?.medios_pago ?? [];
    return barrasHorizontales(filas.map((f) => capitalizar(f.tipo_pago)), filas.map((f) => f.monto), filas.map((f) => f.cantidad));
  });
  readonly cfgZonas = computed(() => {
    const filas = this.datos()?.por_zona ?? [];
    return barrasHorizontales(filas.map((f) => f.zona), filas.map((f) => f.monto), filas.map((f) => f.cantidad));
  });

  readonly leyendaMedios = computed(() =>
    leyenda((this.datos()?.medios_pago ?? []).map((f) => ({ nombre: capitalizar(f.tipo_pago), monto: f.monto })))
  );
  readonly leyendaZonas = computed(() => leyenda((this.datos()?.por_zona ?? []).map((f) => ({ nombre: f.zona, monto: f.monto }))));

  private consulta?: Subscription;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.consulta?.unsubscribe());
  }

  ngOnChanges(cambios: SimpleChanges): void {
    if (cambios['periodo']) this.cargar();
  }

  /** Alto de las barras horizontales según la cantidad de categorías (sin aplastarlas ni dejar aire de más). */
  altoBarras(n: number): number {
    return Math.max(140, n * 44 + 40);
  }

  entero(n: number): string {
    return ENTERO.format(n);
  }

  porcentaje(p: number | null): string {
    return textoPorcentaje(p);
  }

  private cargar(): void {
    const { desde, hasta } = this.periodo;
    // Un período nuevo reemplaza la consulta anterior: una respuesta lenta no pisa a la última.
    this.consulta?.unsubscribe();
    this.error.set(null);
    this.cargando.set(true);
    this.consulta = this.service.panelVentas({ desde, hasta }).subscribe({
      next: (d) => {
        this.datos.set(d);
        this.cargando.set(false);
      },
      error: (err: { error?: { message?: string } }) => {
        this.cargando.set(false);
        this.datos.set(null);
        this.error.set(err?.error?.message ?? 'No se pudo obtener el panel de ventas.');
      },
    });
  }
}
