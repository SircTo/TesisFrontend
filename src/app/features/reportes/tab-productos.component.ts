import { Component, DestroyRef, Input, OnChanges, SimpleChanges, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { ChartConfiguration, ScriptableContext, TooltipItem } from 'chart.js';
import { Subscription } from 'rxjs';

import { PanelProductos, ReportesService } from './reportes.service';
import { Periodo, hoyChile } from './reportes.util';
import { Granularidad, etiquetaEvolucion, textoPeriodo, textoPorcentaje, tickEvolucion } from './panel.util';
import {
  MAX_PRODUCTOS,
  ProductoCatalogo,
  agregarSeleccion,
  coloresSeries,
  depurarSeleccion,
  filasEvolucion,
  productosDeCategoria,
  recortarEvolucion,
  textoCobertura,
  topeSegmentos,
} from './productos.util';
import { TablaOrdenable } from './tabla-ordenable';
import { colores, tooltipBase } from './graficos-panel';
import { IndicadorComponent } from './indicador.component';
import { InventarioService } from '../inventario/inventario.service';
import { GraficoComponent } from '../../shared/components/grafico.component';
import { SelectComponent, SelectOption } from '../../shared/components/select.component';
import { ClpPipe } from '../../shared/pipes/clp.pipe';

const CLP = new ClpPipe();
const ENTERO = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });
const GRANULARIDAD: Record<PanelProductos['periodo']['granularidad'], string> = {
  hora: 'por hora',
  dia: 'por día',
  semana: 'por semana',
  mes: 'por mes',
};
// Va en el ícono de info de la tabla de productos, la evolución y las categorías.
const AYUDA_MONTOS = 'Montos con el descuento de cada línea; no incluye el descuento por tipo de cliente.';
const AYUDA_CMV =
  'Costo de los productos vendidos, según el costo guardado al registrar cada venta. ' +
  'El % y la cobertura se calculan sobre las ventas de cada línea (con su descuento, sin el descuento por tipo de cliente), ' +
  'por eso no cuadran exacto con "Ventas netas" de la pestaña Ventas. ' +
  'La cobertura es la parte de esas ventas que tiene costo registrado.';

type FilaProducto = PanelProductos['productos'][number] & { pos: number };
type Evolucion = PanelProductos['evolucion_productos'];
type Serie = Evolucion['series'][number];

const unidades = (n: number) => `${ENTERO.format(n)} ${n === 1 ? 'unidad' : 'unidades'}`;

// ---------- Configuración de gráficos (paleta de la app) ----------

/**
 * Evolución por producto: barras apiladas de cantidad. Escala de navy para los productos y gris
 * para "Otros"; un espacio de 2px del color de la superficie separa los tramos de la pila y solo
 * la punta de la pila va redondeada.
 */
function evolucionApilada(evo: Evolucion, g: Granularidad, tonos: string[]): ChartConfiguration {
  const c = colores();
  const { etiquetas, series } = evo;
  const ticks = etiquetas.map((e) => tickEvolucion(e, g));
  const topes = topeSegmentos(series, etiquetas.length);
  return {
    type: 'bar',
    data: {
      labels: etiquetas.map((e) => etiquetaEvolucion(e, g)),
      datasets: series.map((s, i) => ({
        label: s.nombre,
        data: s.cantidades,
        backgroundColor: tonos[i],
        borderColor: c.superficie,
        borderWidth: { top: 2, right: 0, bottom: 0, left: 0 },
        borderSkipped: 'start',
        borderRadius: (ctx: ScriptableContext<'bar'>) => (topes[ctx.dataIndex] === ctx.datasetIndex ? 4 : 0),
        maxBarThickness: 28,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      locale: 'es-CL',
      interaction: { mode: 'index', intersect: false },
      plugins: {
        // La leyenda va en una tabla bajo el gráfico, con cantidad y monto.
        legend: { display: false },
        tooltip: {
          ...tooltipBase(c.tinta),
          // De arriba hacia abajo, como se ve la pila; sin los productos en 0 en ese tramo.
          itemSort: (a: TooltipItem<'bar'>, b: TooltipItem<'bar'>) => b.datasetIndex - a.datasetIndex,
          filter: (item: TooltipItem<'bar'>) => (item.parsed.y ?? 0) > 0,
          callbacks: {
            label: (ctx: TooltipItem<'bar'>) => ` ${ctx.dataset.label}: ${ENTERO.format(ctx.parsed.y ?? 0)}`,
            // La muestra del tooltip con el color lleno (el borde del tramo es el espacio blanco de la pila).
            labelColor: (ctx: TooltipItem<'bar'>) => ({
              borderColor: tonos[ctx.datasetIndex],
              backgroundColor: tonos[ctx.datasetIndex],
              borderWidth: 0,
              borderRadius: 2,
            }),
            footer: (items: TooltipItem<'bar'>[]) => {
              const i = items[0]?.dataIndex;
              if (i === undefined) return '';
              return `Total: ${unidades(series.reduce((s, x) => s + (x.cantidades[i] ?? 0), 0))}`;
            },
          },
        },
      },
      scales: {
        x: {
          stacked: true,
          grid: { display: false },
          border: { color: c.grilla },
          ticks: { maxRotation: 0, autoSkip: true, autoSkipPadding: 12, callback: (v) => ticks[Number(v)] },
        },
        y: {
          stacked: true,
          beginAtZero: true,
          grid: { color: c.grilla },
          border: { display: false },
          ticks: { maxTicksLimit: 5, precision: 0 },
        },
      },
    },
  } as ChartConfiguration;
}

/** Ventas por categoría: barras horizontales navy en % del total; el monto va en el tooltip y en la leyenda. */
function barrasPorcentaje(filas: PanelProductos['por_categoria']): ChartConfiguration {
  const c = colores();
  return {
    type: 'bar',
    data: {
      labels: filas.map((f) => f.categoria),
      datasets: [
        {
          label: '% de las ventas',
          data: filas.map((f) => (f.porcentaje ?? 0) * 100),
          backgroundColor: c.navy,
          borderRadius: 4,
          borderSkipped: 'start',
          maxBarThickness: 24,
        },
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
            label: (ctx: TooltipItem<'bar'>) => textoPorcentaje(filas[ctx.dataIndex].porcentaje),
            afterLabel: (ctx: TooltipItem<'bar'>) => `${CLP.transform(filas[ctx.dataIndex].monto)} · ${unidades(filas[ctx.dataIndex].cantidad)}`,
          },
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          grid: { color: c.grilla },
          border: { display: false },
          ticks: { maxTicksLimit: 5, callback: (v) => `${ENTERO.format(Number(v))}%` },
        },
        y: { grid: { display: false }, border: { color: c.grilla } },
      },
    },
  } as ChartConfiguration;
}

/**
 * Pestaña Productos: indicadores (vendidos, Top 3 y CMV), tabla de productos, ventas por categoría
 * y evolución por producto. El filtro de categoría lo pone la barra del contenedor y no aplica a
 * "Ventas por categoría".
 */
@Component({
  selector: 'app-tab-productos',
  standalone: true,
  imports: [CommonModule, RouterLink, NgIcon, ClpPipe, IndicadorComponent, GraficoComponent, SelectComponent],
  template: `
    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

    <section class="ui-card" *ngIf="!datos() && cargando()">
      <p class="muted">Cargando…</p>
    </section>

    <div class="panel" *ngIf="datos() as d" [class.actualizando]="cargando()" [attr.aria-busy]="cargando()">
      <div class="ui-tiles indicadores">
        <app-indicador etiqueta="Productos vendidos" tipo="entero" [kpi]="d.indicadores.productos_vendidos"
          ayuda="Unidades vendidas en ventas pagadas."></app-indicador>

        <div class="ui-tile">
          <span class="ui-tile__label etiqueta">
            Top 3 productos
            <span class="ayuda-tile" role="img" title="Parte de las ventas por producto que suman los 3 productos con más ventas en pesos."
              aria-label="Parte de las ventas por producto que suman los 3 productos con más ventas en pesos.">
              <ng-icon name="matInfoOutline" size="15"></ng-icon>
            </span>
          </span>
          <span class="ui-tile__val">{{ porcentaje(d.indicadores.top3_porcentaje) }}</span>
          <span class="ui-tile__sub">{{ d.indicadores.top3_porcentaje === null ? 'sin ventas en el período' : 'de las ventas por producto' }}</span>
          <span class="ui-tile__sub nombres" *ngIf="top3()" [title]="top3()">{{ top3() }}</span>
        </div>

        <div class="ui-tile cmv" *ngIf="d.indicadores.cmv as cmv">
          <span class="ui-tile__label etiqueta">
            Costo de lo vendido (CMV)
            <span class="ayuda-tile" role="img" [title]="ayudaCmv" [attr.aria-label]="ayudaCmv">
              <ng-icon name="matInfoOutline" size="15"></ng-icon>
            </span>
          </span>
          <ng-container *ngIf="cmv.hay_costos; else sinCostos">
            <span class="ui-tile__val">{{ (cmv.monto ?? 0) | clp }}</span>
            <span class="ui-tile__sub" *ngIf="cmv.porcentaje_ventas !== null">
              <span class="mono fuerte">{{ porcentaje(cmv.porcentaje_ventas) }}</span> de las ventas netas
            </span>
            <span class="ui-tile__sub">{{ cobertura(cmv.cobertura) }}</span>
          </ng-container>
          <ng-template #sinCostos>
            <p class="sin-costos">Ingresa costos en <a routerLink="/inventario">inventario</a> para ver este indicador</p>
          </ng-template>
        </div>
      </div>

      <div class="fila par productos-categorias">
        <section class="ui-card">
          <header class="card-head">
            <div>
              <h3>Productos por cantidad vendida</h3>
              <p class="sub">{{ subtitulo() }} · {{ categoriaNombre ?? 'todas las categorías' }}</p>
            </div>
            <div class="acciones">
              <span class="ayuda" role="img" [title]="ayudaMontos" [attr.aria-label]="ayudaMontos">
                <ng-icon name="matInfoOutline" size="18"></ng-icon>
              </span>
              <label class="top" *ngIf="productos.total > 0">
                <span class="visually-hidden">Cantidad de productos a mostrar</span>
                <app-select [options]="topProductos" [value]="productos.top()" (valueChange)="productos.top.set($any($event))"></app-select>
              </label>
            </div>
          </header>
          <table class="ui-table ui-table--cards tabla-productos">
            <thead>
              <tr>
                <th class="num c-pos" [attr.aria-sort]="productos.aria('pos')">
                  <button type="button" class="orden" (click)="productos.ordenar('pos')">
                    # <ng-icon [name]="productos.icono('pos')" size="16" aria-hidden="true"></ng-icon>
                  </button>
                </th>
                <th [attr.aria-sort]="productos.aria('nombre')">
                  <button type="button" class="orden" (click)="productos.ordenar('nombre')">
                    Producto <ng-icon [name]="productos.icono('nombre')" size="16" aria-hidden="true"></ng-icon>
                  </button>
                </th>
                <th class="num" [attr.aria-sort]="productos.aria('cantidad')">
                  <button type="button" class="orden" (click)="productos.ordenar('cantidad')">
                    Cantidad <ng-icon [name]="productos.icono('cantidad')" size="16" aria-hidden="true"></ng-icon>
                  </button>
                </th>
                <th class="num" [attr.aria-sort]="productos.aria('monto')">
                  <button type="button" class="orden" (click)="productos.ordenar('monto')">
                    Venta $ <ng-icon [name]="productos.icono('monto')" size="16" aria-hidden="true"></ng-icon>
                  </button>
                </th>
                <th class="num" [attr.aria-sort]="productos.aria('porcentaje')">
                  <button type="button" class="orden" (click)="productos.ordenar('porcentaje')">
                    Venta % <ng-icon [name]="productos.icono('porcentaje')" size="16" aria-hidden="true"></ng-icon>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let p of productos.filas()">
                <td data-label="Posición" class="mono num c-pos">{{ p.pos }}</td>
                <td data-label="Producto">
                  <span class="prod">
                    <span class="nombre">{{ p.nombre }}</span>
                    <span class="cat" *ngIf="categoriaId === null">{{ p.categoria }}</span>
                  </span>
                </td>
                <td data-label="Cantidad" class="mono num">{{ entero(p.cantidad) }}</td>
                <td data-label="Venta $" class="mono num">{{ p.monto | clp }}</td>
                <td data-label="Venta %" class="mono num">{{ porcentaje(p.porcentaje) }}</td>
              </tr>
              <tr *ngIf="productos.total === 0">
                <td colspan="5" class="muted ui-cell-full">Sin productos vendidos en este período.</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="ui-card">
          <header class="card-head">
            <div>
              <h3>Ventas por categoría</h3>
              <p class="sub">{{ subtitulo() }} · % de las ventas{{ categoriaId !== null ? ' · no depende del filtro de categoría' : '' }}</p>
            </div>
            <div class="acciones">
              <span class="ayuda" role="img" [title]="ayudaMontos" [attr.aria-label]="ayudaMontos">
                <ng-icon name="matInfoOutline" size="18"></ng-icon>
              </span>
              <label class="top" *ngIf="d.por_categoria.length > 5">
                <span class="visually-hidden">Cantidad de categorías a mostrar</span>
                <app-select [options]="topCategorias" [value]="topCategoria()" (valueChange)="topCategoria.set($any($event))"></app-select>
              </label>
            </div>
          </header>
          <app-grafico [config]="cfgCategorias()" [alto]="altoBarras(categorias().length)" vacio="Sin ventas en este período."></app-grafico>
          <table class="leyenda" *ngIf="categorias().length">
            <thead>
              <tr><th>Categoría</th><th class="num">Monto</th><th class="num">%</th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let c of categorias()">
                <td>{{ c.categoria }}</td>
                <td class="mono num">{{ c.monto | clp }}</td>
                <td class="mono num">{{ porcentaje(c.porcentaje) }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>

      <section class="ui-card">
        <header class="card-head">
          <div>
            <h3>Evolución de ventas por producto</h3>
            <p class="sub">{{ subtitulo() }} · {{ granularidad() }} · unidades vendidas</p>
          </div>
          <div class="acciones">
            <span class="ayuda" role="img" [title]="ayudaMontos" [attr.aria-label]="ayudaMontos">
              <ng-icon name="matInfoOutline" size="18"></ng-icon>
            </span>
            <div class="vista" role="group" aria-label="Ver como">
              <button type="button" class="ui-pill" [class.on]="vista() === 'grafico'" [attr.aria-pressed]="vista() === 'grafico'"
                (click)="vista.set('grafico')">
                <ng-icon name="matInsertChartOutlinedOutline" size="18" aria-hidden="true"></ng-icon> Gráfico
              </button>
              <button type="button" class="ui-pill" [class.on]="vista() === 'tabla'" [attr.aria-pressed]="vista() === 'tabla'"
                (click)="vista.set('tabla')">
                <ng-icon name="matTableRowsOutline" size="18" aria-hidden="true"></ng-icon> Tabla
              </button>
            </div>
          </div>
        </header>

        <!-- Buscador: sin selección se ven los 5 más vendidos y el resto como "Otros". -->
        <div class="eleccion">
          <label class="buscar" *ngIf="seleccion().length < maxProductos; else lleno">
            <span class="visually-hidden">Agregar un producto a la evolución</span>
            <!-- Tras elegir, el select vuelve a mostrar el texto de ayuda: el elegido pasa a la lista de abajo. -->
            <app-select #buscador [options]="opcionesBuscador()" [value]="null" [buscable]="true" textoBuscar="Buscar producto…"
              placeholder="Elegir productos…" (valueChange)="agregar($any($event)); buscador.writeValue(null)"></app-select>
          </label>
          <ng-template #lleno><p class="nota">Máximo {{ maxProductos }} productos.</p></ng-template>
          <ul class="chips" *ngIf="seleccion().length; else notaTop" aria-label="Productos elegidos">
            <li class="chip" *ngFor="let id of seleccion()">
              <span>{{ nombreProducto(id) }}</span>
              <button type="button" class="quitar" (click)="quitar(id)" [attr.aria-label]="'Quitar ' + nombreProducto(id)">
                <ng-icon name="matCloseOutline" size="16" aria-hidden="true"></ng-icon>
              </button>
            </li>
            <li><button type="button" class="ver-top" (click)="verTop()">Ver los más vendidos</button></li>
          </ul>
          <ng-template #notaTop><p class="nota">Los 5 más vendidos y el resto como "Otros".</p></ng-template>
        </div>

        <ng-container *ngIf="vista() === 'grafico'; else vistaTabla">
          <app-grafico [config]="cfgEvolucion()" [alto]="300" [vacio]="vacioEvolucion()"></app-grafico>
        </ng-container>

        <ng-template #vistaTabla>
          <p class="muted" *ngIf="filasTabla().length === 0">{{ vacioEvolucion() }}</p>
          <div class="tabla-scroll" *ngIf="filasTabla().length">
            <table class="ui-table ui-table--cards tabla-evolucion">
              <thead>
                <tr>
                  <th>{{ columnaTramo() }}</th>
                  <th class="num" *ngFor="let s of evolucion().series">{{ s.nombre }}</th>
                  <th class="num">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let f of filasTabla()">
                  <td [attr.data-label]="columnaTramo()" class="tramo">{{ tramo(f.etiqueta) }}</td>
                  <td *ngFor="let n of f.cantidades; let i = index" [attr.data-label]="evolucion().series[i].nombre"
                    class="mono num" [class.cero]="n === 0">{{ entero(n) }}</td>
                  <td data-label="Total" class="mono num total">{{ entero(f.total) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </ng-template>

        <!-- Leyenda: cada producto con su color, la cantidad y el monto del período. -->
        <table class="leyenda" *ngIf="leyendaEvolucion().length">
          <thead>
            <tr><th>Producto</th><th class="num">Cantidad</th><th class="num">Monto</th></tr>
          </thead>
          <tbody>
            <tr *ngFor="let s of leyendaEvolucion()">
              <td><span class="muestra" [style.background]="s.color" aria-hidden="true"></span>{{ s.nombre }}</td>
              <td class="mono num">{{ entero(s.cantidad) }}</td>
              <td class="mono num">{{ s.monto | clp }}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  `,
  styleUrls: ['./panel.scss'],
  styles: [
    `
      .acciones { display: flex; align-items: center; gap: 10px; flex: none; }

      // La tabla de productos necesita algo más de ancho que el gráfico de categorías.
      @media (min-width: 761px) {
        .productos-categorias { grid-template-columns: minmax(0, 6fr) minmax(0, 5fr); align-items: start; }
      }
      // La categoría va bajo el nombre del producto (una columna menos en la tabla).
      .prod { display: block; min-width: 0; }
      .tabla-productos th { white-space: nowrap; }
      .prod .nombre, .prod .cat { display: block; }
      .cat { margin-top: 2px; font-size: 0.78rem; color: var(--color-muted); }
      .acciones .ayuda { padding-top: 0; }

      // Cuadros de indicadores propios (Top 3 y CMV), con la misma forma que app-indicador.
      .etiqueta { display: flex; align-items: center; gap: 4px; }
      .ayuda-tile { display: inline-flex; color: var(--color-muted-2); cursor: help; }
      .fuerte { color: var(--color-ink-2); font-weight: 600; }
      .nombres { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .sin-costos { margin: 8px 0 0; font-size: 0.85rem; color: var(--color-muted); line-height: 1.4; }
      .sin-costos a { color: var(--color-navy); font-weight: 600; }
      @media (max-width: 760px) {
        .cmv { grid-column: 1 / -1; }
      }

      // Conmutador Gráfico / Tabla.
      .vista { display: flex; gap: 6px; }
      .vista .ui-pill { display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 12px; font-size: 0.85rem; }

      // Buscador de productos y los elegidos.
      .eleccion { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-bottom: 14px; }
      .buscar { flex: 0 1 280px; min-width: 0; }
      .nota { margin: 0; color: var(--color-muted); font-size: 0.85rem; }
      .chips { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0; padding: 0; list-style: none; min-width: 0; }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        max-width: 100%;
        min-height: 32px;
        padding: 0 4px 0 12px;
        border: 1px solid var(--color-border);
        border-radius: var(--radius-pill);
        background: var(--color-canvas);
        color: var(--color-ink-2);
        font-size: 0.85rem;
        font-weight: 600;
      }
      .chip span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .quitar {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: 26px;
        height: 26px;
        border: 0;
        border-radius: 50%;
        background: none;
        color: var(--color-muted);
        cursor: pointer;
      }
      .quitar:hover { background: var(--color-border); color: var(--color-ink); }
      .quitar:focus-visible, .ver-top:focus-visible { outline: 2px solid var(--color-navy); outline-offset: 2px; }
      .ver-top {
        min-height: 32px;
        padding: 0 6px;
        border: 0;
        background: none;
        color: var(--color-navy);
        font: inherit;
        font-size: 0.85rem;
        font-weight: 600;
        text-decoration: underline;
        text-underline-offset: 3px;
        cursor: pointer;
      }

      // Vista de tabla: en escritorio se desliza si hay muchas columnas; en celular cada tramo es una tarjeta.
      @media (min-width: 761px) {
        .tabla-scroll { overflow-x: auto; }
        .tabla-evolucion th, .tabla-evolucion td { white-space: nowrap; }
      }
      .tabla-evolucion td.tramo { font-weight: 600; color: var(--color-ink); }
      .tabla-evolucion td.cero { color: var(--color-muted-2); }
      .tabla-evolucion td.total { font-weight: 600; color: var(--color-ink); }

      .muestra { display: inline-block; width: 10px; height: 10px; margin-right: 8px; border-radius: 2px; vertical-align: -1px; }

      @media (max-width: 480px) {
        // En celular el título va arriba y los controles debajo, a lo ancho.
        .card-head { flex-wrap: wrap; }
        .acciones { flex: 1 1 100%; justify-content: space-between; }
        .buscar { flex: 1 1 100%; }
      }
    `,
  ],
})
export class TabProductosComponent implements OnChanges {
  private readonly service = inject(ReportesService);
  private readonly inventario = inject(InventarioService);

  @Input({ required: true }) periodo!: Periodo;
  /** Categoría elegida en la barra (null = todas). */
  @Input() categoriaId: number | null = null;
  @Input() categoriaNombre: string | null = null;

  readonly ayudaMontos = AYUDA_MONTOS;
  readonly ayudaCmv = AYUDA_CMV;
  readonly maxProductos = MAX_PRODUCTOS;

  readonly datos = signal<PanelProductos | null>(null);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly vista = signal<'grafico' | 'tabla'>('grafico');
  /** Productos elegidos para la evolución (vacío = Top 5 + Otros). */
  readonly seleccion = signal<number[]>([]);
  readonly topCategoria = signal<number | null>(10);

  private readonly categoria = signal<number | null>(null);
  private readonly catalogo = signal<ProductoCatalogo[]>([]);

  readonly topProductos: SelectOption[] = [
    { value: 10, label: 'Top 10' },
    { value: 20, label: 'Top 20' },
    { value: 50, label: 'Top 50' },
    { value: null, label: 'Todos' },
  ];
  readonly topCategorias: SelectOption[] = [
    { value: 5, label: 'Top 5' },
    { value: 10, label: 'Top 10' },
    { value: null, label: 'Todas' },
  ];

  // El backend entrega los productos ordenados por cantidad vendida: esa es la posición.
  private readonly listaProductos = computed<FilaProducto[]>(() => (this.datos()?.productos ?? []).map((p, i) => ({ ...p, pos: i + 1 })));
  readonly productos = new TablaOrdenable<FilaProducto>(this.listaProductos, { col: 'pos', dir: 'asc' }, ['nombre', 'categoria']);

  readonly subtitulo = computed(() => {
    const p = this.datos()?.periodo;
    return p ? textoPeriodo(p.desde, p.hasta, hoyChile()) : '';
  });
  readonly granularidad = computed(() => {
    const p = this.datos()?.periodo;
    if (!p) return '';
    return p.granularidad === 'hora' ? 'por hora, sin las horas extremas sin ventas' : GRANULARIDAD[p.granularidad];
  });

  /** Los 3 productos con más ventas en $ (el Top 3 del indicador). */
  readonly top3 = computed(() =>
    [...(this.datos()?.productos ?? [])]
      .sort((a, b) => b.monto - a.monto)
      .slice(0, 3)
      .map((p) => p.nombre)
      .join(', ')
  );

  readonly categorias = computed(() => {
    const filas = this.datos()?.por_categoria ?? [];
    const n = this.topCategoria();
    return n === null ? filas : filas.slice(0, n);
  });
  readonly cfgCategorias = computed(() => barrasPorcentaje(this.categorias()));

  /** Evolución a mostrar; por hora, sin las horas extremas sin ventas (como "Ventas por hora"). */
  readonly evolucion = computed<Evolucion>(() => {
    const d = this.datos();
    if (!d) return { etiquetas: [], series: [] };
    return d.periodo.granularidad === 'hora' ? recortarEvolucion(d.evolucion_productos) : d.evolucion_productos;
  });
  private readonly tonos = computed(() => coloresSeries(this.evolucion().series));
  readonly cfgEvolucion = computed(() => {
    const d = this.datos();
    return d ? evolucionApilada(this.evolucion(), d.periodo.granularidad, this.tonos()) : null;
  });
  readonly leyendaEvolucion = computed(() => this.evolucion().series.map((s: Serie, i) => ({ ...s, color: this.tonos()[i] })));
  readonly filasTabla = computed(() => {
    const e = this.evolucion();
    if (e.series.every((s) => s.cantidad === 0)) return [];
    return filasEvolucion(e.etiquetas, e.series);
  });
  readonly vacioEvolucion = computed(() =>
    this.seleccion().length ? 'Los productos elegidos no tienen ventas en este período.' : 'Sin ventas en este período.'
  );
  readonly columnaTramo = computed(() => {
    const g = this.datos()?.periodo.granularidad;
    return g === 'hora' ? 'Hora' : g === 'semana' ? 'Semana' : g === 'mes' ? 'Mes' : 'Día';
  });

  /** Opciones del buscador: productos de la categoría activa que aún no se eligieron. */
  readonly opcionesBuscador = computed<SelectOption[]>(() => {
    const elegidos = new Set(this.seleccion());
    return productosDeCategoria(this.catalogo(), this.categoria())
      .filter((p) => !elegidos.has(p.id))
      .map((p) => ({ value: p.id, label: p.nombre }));
  });

  private consulta?: Subscription;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.consulta?.unsubscribe());
    // Catálogo para el buscador. Si falla, el buscador queda vacío y el panel sigue funcionando.
    this.inventario.listarProductos().subscribe({
      next: (l) => {
        this.catalogo.set(l.map((p) => ({ id: p.id, nombre: p.nombre, categoria_id: p.categoria_id ?? null })));
        this.depurar();
      },
      error: () => this.catalogo.set([]),
    });
  }

  ngOnChanges(cambios: SimpleChanges): void {
    if (cambios['categoriaId']) {
      this.categoria.set(this.categoriaId);
      this.depurar();
    }
    if (cambios['periodo'] || cambios['categoriaId']) this.cargar();
  }

  agregar(id: number | null): void {
    if (id === null) return;
    const antes = this.seleccion();
    this.seleccion.set(agregarSeleccion(antes, id));
    if (this.seleccion() !== antes) this.cargar();
  }

  quitar(id: number): void {
    this.seleccion.update((ids) => ids.filter((x) => x !== id));
    this.cargar();
  }

  verTop(): void {
    this.seleccion.set([]);
    this.cargar();
  }

  nombreProducto(id: number): string {
    return (
      this.catalogo().find((p) => p.id === id)?.nombre ??
      this.datos()?.evolucion_productos.series.find((s) => s.producto_id === id)?.nombre ??
      `Producto ${id}`
    );
  }

  /** Alto de las barras horizontales según la cantidad de categorías (sin aplastarlas ni dejar aire de más). */
  altoBarras(n: number): number {
    return Math.max(140, n * 34 + 40);
  }

  tramo(etiqueta: string): string {
    const g = this.datos()?.periodo.granularidad ?? 'dia';
    return etiquetaEvolucion(etiqueta, g);
  }

  entero(n: number): string {
    return ENTERO.format(n);
  }

  porcentaje(p: number | null): string {
    return textoPorcentaje(p);
  }

  cobertura(c: number | null): string {
    return textoCobertura(c);
  }

  // Un producto de otra categoría vendría en 0: al cambiar la categoría se quita de la selección.
  private depurar(): void {
    if (!this.catalogo().length) return;
    const ids = depurarSeleccion(this.seleccion(), this.catalogo(), this.categoria());
    if (ids.length !== this.seleccion().length) this.seleccion.set(ids);
  }

  private cargar(): void {
    const { desde, hasta } = this.periodo;
    // Una consulta nueva reemplaza a la anterior: una respuesta lenta no pisa a la última.
    this.consulta?.unsubscribe();
    this.error.set(null);
    this.cargando.set(true);
    this.consulta = this.service
      .panelProductos({ desde, hasta, categoria_id: this.categoriaId, producto_ids: this.seleccion() })
      .subscribe({
        next: (d) => {
          this.datos.set(d);
          this.cargando.set(false);
        },
        error: (err: { error?: { message?: string } }) => {
          this.cargando.set(false);
          this.datos.set(null);
          this.error.set(err?.error?.message ?? 'No se pudo obtener el panel de productos.');
        },
      });
  }
}
