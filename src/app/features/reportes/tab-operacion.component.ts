import { Component, DestroyRef, Input, OnChanges, SimpleChanges, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgIcon } from '@ng-icons/core';
import { ChartConfiguration, TooltipItem } from 'chart.js';
import { Subscription } from 'rxjs';

import { PanelOperacion, ReportesService } from './reportes.service';
import { Periodo, hoyChile } from './reportes.util';
import { etiquetaEvolucion, participacion, textoPeriodo, textoPorcentaje } from './panel.util';
import {
  claseDiferencia,
  fechaHoraChile,
  nombreArea,
  seriesPreparacion,
  textoCantidad,
  textoDiferencia,
  textoMinutos,
  totalDiferencias,
} from './operacion.util';
import { TablaOrdenable } from './tabla-ordenable';
import { colores, tooltipBase } from './graficos-panel';
import { GraficoComponent } from '../../shared/components/grafico.component';
import { SelectComponent, SelectOption } from '../../shared/components/select.component';
import { montoCompacto } from '../../shared/graficos/paleta';
import { ClpPipe } from '../../shared/pipes/clp.pipe';

const CLP = new ClpPipe();
const ENTERO = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });
const UN_DECIMAL = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 });

/** Texto del estado vacío de Preparación (la medición parte con el KDS). */
const SIN_MEDICION = 'La medición comienza cuando cocina y barra marcan listo en su pantalla.';
const AYUDA_PREPARACION =
  'Minutos desde que el ítem se envía a cocina o barra hasta que se marca listo en su pantalla. ' +
  'Solo cuentan los ítems marcados listos desde la pantalla de cocina o barra. ' +
  'P90: 9 de cada 10 ítems estuvieron listos en ese tiempo o menos.';
const AYUDA_INSUMOS =
  'Materias primas descontadas por las recetas de lo vendido (solo ventas pagadas). ' +
  'El costo usa el costo unitario actual de cada materia prima.';
const AYUDA_ARQUEOS = 'Diferencia = contado − esperado en cada cierre de caja. Negativo: faltó dinero; positivo: sobró.';

// Cocina en navy; barra en un tono más claro del mismo navy (no rojo: no es una alerta).
const TONO_BARRA = '#7b8fae';

type Insumo = PanelOperacion['insumos'][number];
type Arqueo = PanelOperacion['arqueos'][number] & { orden: number };

const ventas = (n: number) => `${ENTERO.format(n)} ${n === 1 ? 'venta' : 'ventas'}`;

// ---------- Configuración de gráficos (paleta de la app) ----------

/** Promedio de preparación por día: una línea por área. */
function lineasPreparacion(d: PanelOperacion): ChartConfiguration {
  const c = colores();
  const { etiquetas, series } = seriesPreparacion(d.preparacion.por_dia);
  const muchos = etiquetas.length > 31;
  return {
    type: 'line',
    data: {
      labels: etiquetas.map((e) => etiquetaEvolucion(e, 'dia')),
      datasets: series.map((s) => {
        const color = s.area === 'barra' ? TONO_BARRA : c.navy;
        return {
          label: nombreArea(s.area),
          data: s.valores,
          borderColor: color,
          backgroundColor: color,
          borderWidth: 2,
          borderCapStyle: 'round',
          borderJoinStyle: 'round',
          // Los días en que un área no tuvo ítems medidos se unen con el siguiente que sí tuvo.
          spanGaps: true,
          pointRadius: muchos ? 0 : 4,
          pointHoverRadius: 5,
          pointBorderColor: c.superficie,
          pointBorderWidth: 2,
          // Además del tono, cada área tiene su marca (círculo / cuadrado) en la leyenda y en los puntos.
          pointStyle: s.area === 'barra' ? 'rect' : 'circle',
          tension: 0,
        };
      }),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      locale: 'es-CL',
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: series.length > 1,
          position: 'top',
          align: 'end',
          labels: { usePointStyle: true, boxWidth: 8, boxHeight: 8, padding: 14 },
        },
        tooltip: {
          ...tooltipBase(c.tinta),
          usePointStyle: true,
          filter: (item: TooltipItem<'line'>) => item.parsed.y !== null,
          callbacks: {
            label: (ctx: TooltipItem<'line'>) => ` ${ctx.dataset.label}: ${textoMinutos(ctx.parsed.y ?? 0)}`,
          },
        },
      },
      scales: {
        x: { grid: { display: false }, border: { color: c.grilla }, ticks: { maxRotation: 0, autoSkip: true, autoSkipPadding: 12 } },
        y: {
          beginAtZero: true,
          grid: { color: c.grilla },
          border: { display: false },
          ticks: { maxTicksLimit: 5, callback: (v) => `${UN_DECIMAL.format(Number(v))} min` },
        },
      },
    },
  } as ChartConfiguration;
}

/** Barras navy horizontales de monto; la segunda línea del tooltip la da `detalle`. */
function barrasHorizontales(labels: string[], montos: number[], detalle: (i: number) => string): ChartConfiguration {
  const c = colores();
  return {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: 'Monto', data: montos, backgroundColor: c.navy, borderRadius: 4, borderSkipped: 'start', maxBarThickness: 24 }],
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
            afterLabel: (ctx: TooltipItem<'bar'>) => detalle(ctx.dataIndex),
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

/**
 * Pestaña Operación: tiempo de preparación por área (KDS), propinas por garzón,
 * ventas por tipo de cliente, consumo de insumos y diferencias de arqueo.
 */
@Component({
  selector: 'app-tab-operacion',
  standalone: true,
  imports: [CommonModule, NgIcon, ClpPipe, GraficoComponent, SelectComponent],
  template: `
    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

    <section class="ui-card" *ngIf="!datos() && cargando()">
      <p class="muted">Cargando…</p>
    </section>

    <div class="panel" *ngIf="datos() as d" [class.actualizando]="cargando()" [attr.aria-busy]="cargando()">
      <section class="ui-card">
        <header class="card-head">
          <div>
            <h3>Tiempo de preparación</h3>
            <p class="sub">{{ subtitulo() }} · del envío a cocina o barra hasta que queda listo</p>
          </div>
          <span class="ayuda" role="img" [title]="ayudaPreparacion" [attr.aria-label]="ayudaPreparacion">
            <ng-icon name="matInfoOutline" size="18"></ng-icon>
          </span>
        </header>

        <ng-container *ngIf="d.preparacion.por_area.length; else sinMedicion">
          <div class="ui-tiles areas">
            <div class="ui-tile" *ngFor="let a of d.preparacion.por_area">
              <span class="ui-tile__label">{{ area(a.area) }} · promedio</span>
              <span class="ui-tile__val">{{ minutos(a.promedio_min) }}</span>
              <span class="ui-tile__sub">P90 <span class="mono fuerte">{{ minutos(a.p90_min) }}</span></span>
              <span class="ui-tile__sub">{{ entero(a.items) }} {{ a.items === 1 ? 'ítem medido' : 'ítems medidos' }}</span>
            </div>
          </div>
          <h4 class="sub-titulo">Promedio por día</h4>
          <app-grafico [config]="cfgPreparacion()" [alto]="260" [vacio]="sinMedicionTexto"></app-grafico>
        </ng-container>
        <ng-template #sinMedicion>
          <p class="vacio">
            <ng-icon name="matScheduleOutline" size="20" aria-hidden="true"></ng-icon>
            <span>{{ sinMedicionTexto }}</span>
          </p>
        </ng-template>
      </section>

      <div class="fila par">
        <section class="ui-card">
          <header class="card-head">
            <div>
              <h3>Propinas por garzón</h3>
              <p class="sub">{{ subtitulo() }} · según el garzón de la comanda</p>
            </div>
          </header>
          <app-grafico [config]="cfgPropinas()" [alto]="altoBarras(d.propinas_garzon.length)" vacio="Sin propinas en este período."></app-grafico>
          <table class="leyenda" *ngIf="hayPropinas()">
            <thead>
              <tr><th>Garzón</th><th class="num">Propinas</th><th class="num">Ventas</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let p of d.propinas_garzon">
                <td>{{ p.usuario }}</td>
                <td class="mono num">{{ p.propinas | clp }}</td>
                <td class="mono num">{{ entero(p.ventas) }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="ui-card">
          <header class="card-head">
            <div>
              <h3>Ventas por tipo de cliente</h3>
              <p class="sub">{{ subtitulo() }} · ventas netas</p>
            </div>
            <span class="ayuda" role="img" title="Ventas netas (con todos los descuentos) según el tipo de cliente de la comanda."
              aria-label="Ventas netas (con todos los descuentos) según el tipo de cliente de la comanda.">
              <ng-icon name="matInfoOutline" size="18"></ng-icon>
            </span>
          </header>
          <app-grafico [config]="cfgTipoCliente()" [alto]="altoBarras(d.tipo_cliente.length)" vacio="Sin ventas en este período."></app-grafico>
          <table class="leyenda" *ngIf="leyendaTipoCliente().length">
            <thead>
              <tr><th>Tipo de cliente</th><th class="num">Monto</th><th class="num">%</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let t of leyendaTipoCliente()">
                <td>{{ t.nombre }}</td>
                <td class="mono num">{{ t.monto | clp }}</td>
                <td class="mono num">{{ porcentaje(t.porcentaje) }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>

      <div class="fila insumos-arqueos">
        <section class="ui-card">
          <header class="card-head">
            <div>
              <h3>Consumo de insumos</h3>
              <p class="sub">{{ subtitulo() }} · por recetas de lo vendido</p>
            </div>
            <div class="acciones">
              <span class="ayuda" role="img" [title]="ayudaInsumos" [attr.aria-label]="ayudaInsumos">
                <ng-icon name="matInfoOutline" size="18"></ng-icon>
              </span>
              <label class="top" *ngIf="insumos.total > 5">
                <span class="visually-hidden">Cantidad de insumos a mostrar</span>
                <app-select [options]="topOptions" [value]="insumos.top()" (valueChange)="insumos.top.set($any($event))"></app-select>
              </label>
            </div>
          </header>
          <table class="ui-table ui-table--cards">
            <thead>
              <tr>
                <th [attr.aria-sort]="insumos.aria('nombre')">
                  <button type="button" class="orden" (click)="insumos.ordenar('nombre')">
                    Materia prima <ng-icon [name]="insumos.icono('nombre')" size="16" aria-hidden="true"></ng-icon>
                  </button>
                </th>
                <th class="num" [attr.aria-sort]="insumos.aria('cantidad')">
                  <button type="button" class="orden" (click)="insumos.ordenar('cantidad')">
                    Cantidad <ng-icon [name]="insumos.icono('cantidad')" size="16" aria-hidden="true"></ng-icon>
                  </button>
                </th>
                <th class="num" [attr.aria-sort]="insumos.aria('costo')">
                  <button type="button" class="orden" (click)="insumos.ordenar('costo')">
                    Costo <ng-icon [name]="insumos.icono('costo')" size="16" aria-hidden="true"></ng-icon>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let i of insumos.filas()">
                <td data-label="Materia prima">{{ i.nombre }}</td>
                <td data-label="Cantidad" class="mono num">{{ cantidad(i) }}</td>
                <td data-label="Costo" class="mono num" [class.sin-dato]="i.costo === null">{{ i.costo === null ? '—' : (i.costo | clp) }}</td>
              </tr>
              <tr *ngIf="insumos.total === 0">
                <td colspan="3" class="muted ui-cell-full">Sin insumos descontados en este período.</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="ui-card">
          <header class="card-head">
            <div>
              <h3>Diferencias de arqueo</h3>
              <p class="sub">{{ subtitulo() }} · contado − esperado, por cierre de caja</p>
            </div>
            <div class="acciones">
              <span class="ayuda" role="img" [title]="ayudaArqueos" [attr.aria-label]="ayudaArqueos">
                <ng-icon name="matInfoOutline" size="18"></ng-icon>
              </span>
              <label class="top" *ngIf="arqueos.total > 10">
                <span class="visually-hidden">Cierres a mostrar</span>
                <app-select [options]="ultimosOptions" [value]="arqueos.top()" (valueChange)="arqueos.top.set($any($event))"></app-select>
              </label>
            </div>
          </header>
          <table class="ui-table ui-table--cards tabla-arqueos">
            <thead>
              <tr>
                <th [attr.aria-sort]="arqueos.aria('orden')">
                  <button type="button" class="orden" (click)="arqueos.ordenar('orden')">
                    Cierre <ng-icon [name]="arqueos.icono('orden')" size="16" aria-hidden="true"></ng-icon>
                  </button>
                </th>
                <th class="num">Efectivo</th>
                <th class="num">Tarjeta</th>
                <th class="num">Transferencia</th>
                <th class="num">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let a of arqueos.filas()">
                <td data-label="Cierre">
                  <span class="dato-cierre">
                    <span class="cierre">{{ fechaHora(a.cierre_at) }}</span>
                    <span class="sesion">Caja #{{ a.caja_sesion_id }}</span>
                  </span>
                </td>
                <td data-label="Efectivo" class="mono num" [ngClass]="clase(a.diferencia.efectivo)">{{ diferencia(a.diferencia.efectivo) }}</td>
                <td data-label="Tarjeta" class="mono num" [ngClass]="clase(a.diferencia.tarjeta)">{{ diferencia(a.diferencia.tarjeta) }}</td>
                <td data-label="Transferencia" class="mono num" [ngClass]="clase(a.diferencia.transferencia)">{{ diferencia(a.diferencia.transferencia) }}</td>
                <td data-label="Total" class="mono num total" [ngClass]="clase(a.diferencia.total)">{{ diferencia(a.diferencia.total) }}</td>
              </tr>
              <tr class="fila-total" *ngIf="arqueos.total > 1 && totalArqueos() as t">
                <td data-label="Cierre" class="etiqueta-total">
                  <span class="dato-cierre">
                    <span class="cierre">Total del período</span>
                    <span class="sesion">{{ arqueos.total }} cierres</span>
                  </span>
                </td>
                <td data-label="Efectivo" class="mono num" [ngClass]="clase(t.efectivo)">{{ diferencia(t.efectivo) }}</td>
                <td data-label="Tarjeta" class="mono num" [ngClass]="clase(t.tarjeta)">{{ diferencia(t.tarjeta) }}</td>
                <td data-label="Transferencia" class="mono num" [ngClass]="clase(t.transferencia)">{{ diferencia(t.transferencia) }}</td>
                <td data-label="Total" class="mono num total" [ngClass]="clase(t.total)">{{ diferencia(t.total) }}</td>
              </tr>
              <tr *ngIf="arqueos.total === 0">
                <td colspan="5" class="muted ui-cell-full">Sin cierres de caja en este período.</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
    </div>
  `,
  styleUrls: ['./panel.scss'],
  styles: [
    `
      .acciones { display: flex; align-items: center; gap: 10px; flex: none; }
      .acciones .ayuda { padding-top: 0; }
      .fuerte { color: var(--color-ink-2); font-weight: 600; }

      // Preparación: un cuadro por área, de ancho acotado (son 1 o 2).
      .areas { grid-template-columns: repeat(auto-fill, minmax(180px, 220px)); margin-bottom: 16px; }
      .sub-titulo {
        margin: 0 0 8px;
        font-size: 0.72rem;
        font-weight: 600;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: var(--color-muted);
      }
      .vacio { display: flex; align-items: flex-start; gap: 8px; margin: 0; color: var(--color-muted); font-size: 0.9rem; line-height: 1.45; }
      .vacio ng-icon { flex: none; color: var(--color-muted-2); }

      // Insumos angosto y arqueos ancho; en pantallas medianas, uno bajo el otro.
      @media (min-width: 1101px) {
        .insumos-arqueos { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); align-items: start; }
      }
      td.sin-dato { color: var(--color-muted-2); }

      // Arqueos: faltante en rojo oscuro, sobrante normal y cero tenue.
      .tabla-arqueos th, .tabla-arqueos td.num { white-space: nowrap; }
      .tabla-arqueos td.neg { color: var(--color-danger-strong); font-weight: 600; }
      .tabla-arqueos td.cero { color: var(--color-muted-2); }
      .tabla-arqueos td.total { font-weight: 700; }
      .tabla-arqueos td.total.cero { font-weight: 600; }
      .cierre { display: block; white-space: nowrap; }
      .sesion { display: block; margin-top: 2px; font-size: 0.78rem; color: var(--color-muted); font-weight: 400; }
      .fila-total td { border-top: 2px solid var(--color-border); font-weight: 600; }
      .etiqueta-total { color: var(--color-ink); }

      @media (max-width: 760px) {
        // En la tarjeta la fecha y la caja van juntas en una línea, a la derecha de la etiqueta.
        .tabla-arqueos .dato-cierre { text-align: right; }
        .tabla-arqueos .cierre, .tabla-arqueos .sesion { display: inline; }
        .tabla-arqueos .sesion { margin-left: 8px; }
        .fila-total td { border-top-width: 1px; }
        .fila-total { background: var(--color-canvas); }
      }
      @media (max-width: 480px) {
        // El título se angosta para que el ícono de ayuda suelto quede a su lado;
        // los controles (.acciones) sí bajan a su propia línea.
        .card-head { flex-wrap: wrap; }
        .card-head > div:first-child { flex: 1 1 0; }
        .acciones { flex: 1 1 100%; justify-content: space-between; }
        .areas { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
    `,
  ],
})
export class TabOperacionComponent implements OnChanges {
  private readonly service = inject(ReportesService);

  @Input({ required: true }) periodo!: Periodo;

  readonly sinMedicionTexto = SIN_MEDICION;
  readonly ayudaPreparacion = AYUDA_PREPARACION;
  readonly ayudaInsumos = AYUDA_INSUMOS;
  readonly ayudaArqueos = AYUDA_ARQUEOS;

  readonly datos = signal<PanelOperacion | null>(null);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);

  readonly topOptions: SelectOption[] = [
    { value: 5, label: 'Top 5' },
    { value: 10, label: 'Top 10' },
    { value: 20, label: 'Top 20' },
    { value: null, label: 'Todos' },
  ];
  readonly ultimosOptions: SelectOption[] = [
    { value: 10, label: 'Últimos 10' },
    { value: 20, label: 'Últimos 20' },
    { value: 50, label: 'Últimos 50' },
    { value: null, label: 'Todos' },
  ];

  // El backend entrega los insumos ordenados por cantidad (de mayor a menor): el Top sale de ese orden.
  private readonly listaInsumos = computed<Insumo[]>(() => this.datos()?.insumos ?? []);
  readonly insumos = new TablaOrdenable<Insumo>(this.listaInsumos, { col: 'cantidad', dir: 'desc' }, ['nombre']);

  // Los cierres llegan del más antiguo al más nuevo; se muestran los últimos primero.
  private readonly listaArqueos = computed<Arqueo[]>(() =>
    (this.datos()?.arqueos ?? []).map((a, i) => ({ ...a, orden: i })).reverse()
  );
  readonly arqueos = new TablaOrdenable<Arqueo>(this.listaArqueos, { col: 'orden', dir: 'desc' }, []);
  readonly totalArqueos = computed(() => totalDiferencias((this.datos()?.arqueos ?? []).map((a) => a.diferencia)));

  readonly subtitulo = computed(() => {
    const p = this.datos()?.periodo;
    return p ? textoPeriodo(p.desde, p.hasta, hoyChile()) : '';
  });

  readonly cfgPreparacion = computed(() => {
    const d = this.datos();
    return d ? lineasPreparacion(d) : null;
  });
  readonly cfgPropinas = computed(() => {
    const filas = this.datos()?.propinas_garzon ?? [];
    return barrasHorizontales(
      filas.map((f) => f.usuario),
      filas.map((f) => f.propinas),
      (i) => ventas(filas[i].ventas)
    );
  });
  readonly hayPropinas = computed(() => (this.datos()?.propinas_garzon ?? []).some((p) => p.propinas !== 0));
  readonly cfgTipoCliente = computed(() => {
    const filas = this.datos()?.tipo_cliente ?? [];
    return barrasHorizontales(
      filas.map((f) => f.tipo_cliente),
      filas.map((f) => f.monto),
      (i) => ventas(filas[i].cantidad)
    );
  });
  readonly leyendaTipoCliente = computed(() => {
    const filas = this.datos()?.tipo_cliente ?? [];
    const total = filas.reduce((s, f) => s + f.monto, 0);
    return filas.map((f) => ({ nombre: f.tipo_cliente, monto: f.monto, porcentaje: participacion(f.monto, total) }));
  });

  private consulta?: Subscription;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.consulta?.unsubscribe());
  }

  ngOnChanges(cambios: SimpleChanges): void {
    if (cambios['periodo']) this.cargar();
  }

  /** Alto de las barras horizontales según la cantidad de filas (sin aplastarlas ni dejar aire de más). */
  altoBarras(n: number): number {
    return Math.max(140, n * 44 + 40);
  }

  area(a: string): string {
    return nombreArea(a);
  }

  minutos(m: number): string {
    return textoMinutos(m);
  }

  entero(n: number): string {
    return ENTERO.format(n);
  }

  porcentaje(p: number | null): string {
    return textoPorcentaje(p);
  }

  cantidad(i: Insumo): string {
    return textoCantidad(i.cantidad, i.unidad_medida);
  }

  diferencia(n: number): string {
    return textoDiferencia(n);
  }

  clase(n: number): string {
    return claseDiferencia(n);
  }

  fechaHora(iso: string): string {
    return fechaHoraChile(iso);
  }

  private cargar(): void {
    const { desde, hasta } = this.periodo;
    // Un período nuevo reemplaza la consulta anterior: una respuesta lenta no pisa a la última.
    this.consulta?.unsubscribe();
    this.error.set(null);
    this.cargando.set(true);
    this.consulta = this.service.panelOperacion({ desde, hasta }).subscribe({
      next: (d) => {
        this.datos.set(d);
        this.cargando.set(false);
      },
      error: (err: { error?: { message?: string } }) => {
        this.cargando.set(false);
        this.datos.set(null);
        this.error.set(err?.error?.message ?? 'No se pudo obtener el panel de operación.');
      },
    });
  }
}
