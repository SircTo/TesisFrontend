import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Chart } from 'chart.js/auto';

import {
  IngresosReporte,
  MovimientoReporte,
  ProductoVendido,
  ReportesService,
  ReporteVenta,
  ResumenPeriodo,
  StockItem,
} from './reportes.service';
import { InventarioService } from '../inventario/inventario.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import { ClpPipe } from '../../shared/pipes/clp.pipe';
import { SelectComponent, SelectOption } from '../../shared/components/select.component';
import { DatePickerComponent } from '../../shared/components/date-picker.component';
import { PaginacionComponent } from '../../shared/components/paginacion.component';

type TipoReporte = 'ventas' | 'mas-vendidos' | 'ingresos' | 'stock' | 'movimientos' | 'resumen';

const MONTO_COMPACTO = new Intl.NumberFormat('es-CL', { notation: 'compact', maximumFractionDigits: 1 });

@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ClpPipe, SelectComponent, DatePickerComponent, PaginacionComponent],
  template: `
    <div class="head">
      <h2>Reportes</h2>
      <p class="sub">Elige el tipo de reporte y aplica los filtros que necesites.</p>
    </div>

    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

    <!-- Selector + filtros -->
    <section class="ui-card panel">
      <label class="ui-field tipo">
        Tipo de reporte
        <app-select [options]="tipoOptions" [value]="tipo()" (valueChange)="cambiarTipo($any($event))"></app-select>
      </label>

      <form class="filtros" [formGroup]="filtros" (ngSubmit)="buscar()">
        <label class="ui-field campo-select" *ngIf="tipo() !== 'stock'">
          Desde <app-date-picker placeholder="Cualquiera" formControlName="desde"></app-date-picker>
        </label>
        <label class="ui-field campo-select" *ngIf="tipo() !== 'stock'">
          Hasta <app-date-picker placeholder="Cualquiera" formControlName="hasta"></app-date-picker>
        </label>
        <label class="ui-field campo-select" *ngIf="tipo() === 'ventas'">
          Producto
          <app-select [options]="productoOptions()" placeholder="Todos" formControlName="productoId"></app-select>
        </label>
        <label class="ui-field campo-select" *ngIf="tipo() === 'ventas' || tipo() === 'movimientos'">
          Usuario
          <app-select [options]="usuarioOptions()" placeholder="Todos" formControlName="usuarioId"></app-select>
        </label>
        <label class="ui-field campo-select" *ngIf="tipo() === 'stock'">
          Área
          <app-select [options]="areaOptions" formControlName="area"></app-select>
        </label>
        <label class="ui-check chk-bajo" *ngIf="tipo() === 'stock'">
          <input type="checkbox" formControlName="bajoMinimo" /> Solo bajo mínimo
        </label>
        <label class="ui-field campo-select" *ngIf="tipo() === 'resumen'">
          Período
          <app-select [options]="periodoOptions" formControlName="periodo"></app-select>
        </label>

        <button class="ui-btn ui-btn--primary" type="submit" [disabled]="cargando()">
          {{ cargando() ? 'Consultando…' : 'Consultar' }}
        </button>
      </form>
    </section>

    <!-- Resultados -->
    <section class="ui-card">
      <!-- Ventas -->
      <table class="ui-table ui-table--cards" *ngIf="tipo() === 'ventas'">
        <thead>
          <tr>
            <th>Fecha</th><th>Mesa</th><th>Usuario</th><th>Tipo cliente</th>
            <th>Total</th><th>Propina</th><th>Pagos</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let v of ventas()">
            <td data-label="Fecha">{{ v.fecha | date: 'dd/MM/yyyy' }}</td>
            <td data-label="Mesa">{{ v.mesa_numero }}</td>
            <td data-label="Usuario">{{ v.usuario }}</td>
            <td data-label="Tipo cliente">{{ v.tipo_cliente ?? '—' }}</td>
            <td data-label="Total" class="mono">{{ v.total | clp }}</td>
            <td data-label="Propina" class="mono">{{ v.propina | clp }}</td>
            <td data-label="Pagos">{{ v.tipos_pago ?? '—' }}</td>
          </tr>
          <tr *ngIf="ventas().length === 0"><td colspan="7" class="muted ui-cell-full">{{ vacio() }}</td></tr>
        </tbody>
      </table>

      <!-- Productos más vendidos -->
      <table class="ui-table ui-table--cards" *ngIf="tipo() === 'mas-vendidos'">
        <thead><tr><th>Producto</th><th>Cantidad vendida</th><th>Total bruto</th></tr></thead>
        <tbody>
          <tr *ngFor="let p of masVendidos()">
            <td data-label="Producto">{{ p.nombre }}</td>
            <td data-label="Cantidad vendida" class="mono">{{ p.cantidad_vendida }}</td>
            <td data-label="Total bruto" class="mono">{{ p.total_bruto | clp }}</td>
          </tr>
          <tr *ngIf="masVendidos().length === 0"><td colspan="3" class="muted ui-cell-full">{{ vacio() }}</td></tr>
        </tbody>
      </table>

      <!-- Ingresos -->
      <div *ngIf="tipo() === 'ingresos'">
        <div class="tiles" *ngIf="ingresos() as ing">
          <div class="tile">
            <span class="t-label">Ventas</span>
            <strong class="t-val mono">{{ ing.resumen.cantidad_ventas }}</strong>
          </div>
          <div class="tile">
            <span class="t-label">Ingresos totales</span>
            <strong class="t-val mono">{{ ing.resumen.ingresos_totales | clp }}</strong>
          </div>
          <div class="tile">
            <span class="t-label">Propinas</span>
            <strong class="t-val mono">{{ ing.resumen.propinas_totales | clp }}</strong>
          </div>
        </div>
        <table class="ui-table ui-table--cards" *ngIf="ingresos() as ing">
          <thead><tr><th>Tipo de pago</th><th>Monto</th></tr></thead>
          <tbody>
            <tr *ngFor="let t of ing.por_tipo_pago">
              <td data-label="Tipo de pago">{{ t.tipo_pago }}</td>
              <td data-label="Monto" class="mono">{{ t.monto | clp }}</td>
            </tr>
            <tr *ngIf="ing.por_tipo_pago.length === 0"><td colspan="2" class="muted ui-cell-full">Sin pagos.</td></tr>
          </tbody>
        </table>

        <h3 class="subtitulo" *ngIf="ingresos()">Propinas por garzón</h3>
        <table class="ui-table ui-table--cards" *ngIf="ingresos() as ing">
          <thead><tr><th>Usuario</th><th>Ventas</th><th>Propinas</th></tr></thead>
          <tbody>
            <tr *ngFor="let u of ing.por_usuario">
              <td data-label="Usuario">{{ u.usuario }}</td>
              <td data-label="Ventas" class="mono">{{ u.cantidad_ventas }}</td>
              <td data-label="Propinas" class="mono">{{ u.propinas | clp }}</td>
            </tr>
            <tr *ngIf="ing.por_usuario.length === 0"><td colspan="3" class="muted ui-cell-full">Sin propinas.</td></tr>
          </tbody>
        </table>
        <p class="muted" *ngIf="!ingresos()">{{ vacio() }}</p>
      </div>

      <!-- Stock actual -->
      <table class="ui-table ui-table--cards" *ngIf="tipo() === 'stock'">
        <thead>
          <tr><th>Producto</th><th>Categoría</th><th>Stock</th><th>Mínimo</th><th>Área</th><th>Bajo mínimo</th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let s of stock()">
            <td data-label="Producto">{{ s.nombre }}</td>
            <td data-label="Categoría">{{ s.categoria ?? '—' }}</td>
            <td data-label="Stock" class="mono" [class.bajo]="s.bajo_minimo">{{ s.stock }}</td>
            <td data-label="Mínimo" class="mono">{{ s.stock_minimo }}</td>
            <td data-label="Área">{{ s.area === 'barra' ? 'Barra' : 'Cocina' }}</td>
            <td data-label="Bajo mínimo">
              <span class="ui-badge" [ngClass]="s.bajo_minimo ? 'ui-badge--muted' : ''">
                {{ s.bajo_minimo ? 'Sí' : 'No' }}
              </span>
            </td>
          </tr>
          <tr *ngIf="stock().length === 0"><td colspan="6" class="muted ui-cell-full">{{ vacio() }}</td></tr>
        </tbody>
      </table>

      <!-- Historial de movimientos -->
      <table class="ui-table ui-table--cards" *ngIf="tipo() === 'movimientos'">
        <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Entidad</th><th>Detalle</th></tr></thead>
        <tbody>
          <tr *ngFor="let m of movimientos()">
            <td data-label="Fecha">{{ m.created_at | date: 'dd/MM/yyyy HH:mm' }}</td>
            <td data-label="Usuario">{{ m.usuario ?? '—' }}</td>
            <td data-label="Acción">{{ m.accion }}</td>
            <td data-label="Entidad">{{ m.entidad }}</td>
            <td data-label="Detalle" class="c-detalle">{{ m.detalle }}</td>
          </tr>
          <tr *ngIf="movimientos().length === 0"><td colspan="5" class="muted ui-cell-full">{{ vacio() }}</td></tr>
        </tbody>
      </table>

      <!-- Resumen por período -->
      <div *ngIf="tipo() === 'resumen'">
        <!-- El gráfico va primero: en celular la tabla en tarjetas es larga. -->
        <div class="grafico-wrap" [class.oculto]="resumen().length === 0">
          <canvas #canvasResumen></canvas>
        </div>
        <table class="ui-table ui-table--cards">
          <thead><tr><th>Período</th><th>Ventas</th><th>Ingresos</th><th>Propinas</th></tr></thead>
          <tbody>
            <tr *ngFor="let r of resumen()">
              <td data-label="Período">{{ r.etiqueta }}</td>
              <td data-label="Ventas" class="mono">{{ r.cantidad_ventas }}</td>
              <td data-label="Ingresos" class="mono">{{ r.ingresos_totales | clp }}</td>
              <td data-label="Propinas" class="mono">{{ r.propinas_totales | clp }}</td>
            </tr>
            <tr *ngIf="resumen().length === 0"><td colspan="4" class="muted ui-cell-full">{{ vacio() }}</td></tr>
          </tbody>
        </table>
      </div>

      <app-paginacion
        *ngIf="esPaginado() && consultado() && total() > 0"
        [page]="page()"
        [total]="total()"
        [pageSize]="pageSize()"
        [pageSizeOptions]="tipo() === 'movimientos' ? porPaginaNumeros : null"
        (pageChange)="irAPagina($event)"
        (pageSizeChange)="cambiarTamanoPagina($event)"
      ></app-paginacion>
    </section>
  `,
  styles: [
    `
      .head { margin-bottom: 14px; }
      h2 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
      .sub { margin: 4px 0 0; color: var(--color-muted); font-size: 0.9rem; }

      .panel { margin-bottom: 16px; }
      .tipo { max-width: 320px; margin-bottom: 14px; }
      .filtros { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; }
      // Los campos crecen hasta llenar la fila (sin huecos al apilarse en celular).
      .filtros .ui-field { flex: 1 1 180px; min-width: 0; max-width: 280px; }
      .chk-bajo { align-self: flex-end; min-height: 46px; }
      @media (max-width: 480px) {
        .filtros .ui-field { max-width: none; }
        .filtros > .ui-btn { flex: 1 1 100%; }
      }

      .muted { color: var(--color-muted); font-size: 0.9rem; }
      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
      td.bajo { color: var(--color-danger-strong); font-weight: 700; }

      .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-bottom: 16px; }
      .tile { border: 1px solid var(--color-border); border-radius: var(--radius-sm); padding: 12px 14px; }
      .t-label { display: block; font-size: 0.78rem; color: var(--color-muted); font-weight: 600; }
      .t-val { display: block; margin-top: 4px; font-size: 1.25rem; }

      .subtitulo { font-size: 0.95rem; font-weight: 700; margin: 18px 0 10px; }
      // Alto fijo (Chart.js pide un contenedor relativo propio): en celular no queda aplastado.
      .grafico-wrap { position: relative; height: 280px; max-width: 720px; margin-bottom: 16px; }
      .grafico-wrap.oculto { display: none; }
      @media (max-width: 480px) { .grafico-wrap { height: 240px; } }

      // Detalle de movimientos (texto largo): en tarjeta va bajo su etiqueta, alineado a la izquierda.
      @media (max-width: 760px) {
        .ui-table--cards td.c-detalle { flex-direction: column; align-items: flex-start; gap: 4px; text-align: left; }
      }
    `,
  ],
})
export class ReportesComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ReportesService);
  private readonly inventario = inject(InventarioService);
  private readonly usuariosService = inject(UsuariosService);

  readonly tipo = signal<TipoReporte>('ventas');
  readonly cargando = signal(false);
  readonly consultado = signal(false);
  readonly error = signal<string | null>(null);
  readonly page = signal(1);
  readonly total = signal(0);
  // Tamaño de página: 20 por defecto; en Movimientos arranca en 10 y es configurable.
  readonly pageSize = signal(20);

  readonly porPaginaNumeros = [10, 20, 50, 100];

  readonly ventas = signal<ReporteVenta[]>([]);
  readonly masVendidos = signal<ProductoVendido[]>([]);
  readonly ingresos = signal<IngresosReporte | null>(null);
  readonly stock = signal<StockItem[]>([]);
  readonly movimientos = signal<MovimientoReporte[]>([]);
  readonly resumen = signal<ResumenPeriodo[]>([]);

  private readonly productos = signal<SelectOption[]>([{ value: null, label: 'Todos los productos' }]);
  private readonly usuarios = signal<SelectOption[]>([{ value: null, label: 'Todos los usuarios' }]);

  @ViewChild('canvasResumen') private canvasResumen?: ElementRef<HTMLCanvasElement>;
  private grafico?: Chart;

  readonly tipoOptions: SelectOption[] = [
    { value: 'ventas', label: 'Ventas' },
    { value: 'mas-vendidos', label: 'Productos más vendidos' },
    { value: 'ingresos', label: 'Ingresos' },
    { value: 'stock', label: 'Stock actual' },
    { value: 'movimientos', label: 'Historial de movimientos' },
    { value: 'resumen', label: 'Resumen por período' },
  ];
  readonly areaOptions: SelectOption[] = [
    { value: null, label: 'Todas' },
    { value: 'cocina', label: 'Cocina' },
    { value: 'barra', label: 'Barra' },
  ];
  readonly periodoOptions: SelectOption[] = [
    { value: 'diario', label: 'Diario' },
    { value: 'semanal', label: 'Semanal' },
    { value: 'mensual', label: 'Mensual' },
  ];

  readonly filtros = this.fb.group({
    desde: [''],
    hasta: [''],
    productoId: [null as number | null],
    usuarioId: [null as number | null],
    area: [null as string | null],
    bajoMinimo: [false],
    periodo: ['diario'],
  });

  ngOnInit(): void {
    this.inventario.listarProductos().subscribe({
      next: (l) => this.productos.set([{ value: null, label: 'Todos los productos' }, ...l.map((p) => ({ value: p.id, label: p.nombre }))]),
      error: () => {},
    });
    this.usuariosService.listar().subscribe({
      next: (l) => this.usuarios.set([{ value: null, label: 'Todos los usuarios' }, ...l.map((u) => ({ value: u.id, label: u.nombre }))]),
      error: () => {},
    });
  }

  ngOnDestroy(): void {
    this.grafico?.destroy();
  }

  productoOptions(): SelectOption[] {
    return this.productos();
  }
  usuarioOptions(): SelectOption[] {
    return this.usuarios();
  }

  vacio(): string {
    return this.consultado() ? 'Sin resultados.' : 'Aplica un filtro y presiona Consultar.';
  }

  // Reportes con paginación del lado del servidor.
  esPaginado(): boolean {
    return this.tipo() === 'ventas' || this.tipo() === 'stock' || this.tipo() === 'movimientos';
  }

  cambiarTipo(t: TipoReporte): void {
    this.tipo.set(t);
    this.consultado.set(false);
    this.page.set(1);
    this.total.set(0);
    this.pageSize.set(t === 'movimientos' ? 10 : 20);
    this.error.set(null);
  }

  cambiarTamanoPagina(n: number): void {
    this.pageSize.set(Number(n));
    this.buscar();
  }

  // Botón Consultar / cambio de filtros: siempre vuelve a la página 1.
  buscar(): void {
    this.page.set(1);
    this.cargar();
  }

  irAPagina(n: number): void {
    this.page.set(n);
    this.cargar();
  }

  private cargar(): void {
    const f = this.filtros.getRawValue();
    const pag = { page: this.page(), pageSize: this.pageSize() };
    this.error.set(null);
    this.cargando.set(true);
    const fin = () => {
      this.cargando.set(false);
      this.consultado.set(true);
    };
    const fallo = (msg: string) => (err: { error?: { message?: string } }) => {
      this.cargando.set(false);
      this.error.set(err?.error?.message ?? msg);
    };

    switch (this.tipo()) {
      case 'ventas':
        this.service
          .ventas({ desde: f.desde, hasta: f.hasta, producto_id: f.productoId, usuario_id: f.usuarioId, ...pag })
          .subscribe({ next: (r) => { this.ventas.set(r.data); this.total.set(r.total); fin(); }, error: fallo('No se pudo obtener el reporte de ventas.') });
        break;
      case 'mas-vendidos':
        this.service
          .productosMasVendidos({ desde: f.desde, hasta: f.hasta })
          .subscribe({ next: (l) => { this.masVendidos.set(l); fin(); }, error: fallo('No se pudo obtener el reporte de productos más vendidos.') });
        break;
      case 'ingresos':
        this.service
          .ingresos({ desde: f.desde, hasta: f.hasta })
          .subscribe({ next: (r) => { this.ingresos.set(r); fin(); }, error: fallo('No se pudo obtener el reporte de ingresos.') });
        break;
      case 'stock':
        this.service
          .stock({ area: f.area, bajo_minimo: f.bajoMinimo ? 'true' : '', ...pag })
          .subscribe({ next: (r) => { this.stock.set(r.data); this.total.set(r.total); fin(); }, error: fallo('No se pudo obtener el reporte de stock.') });
        break;
      case 'movimientos':
        this.service
          .movimientos({ usuario_id: f.usuarioId, desde: f.desde, hasta: f.hasta, ...pag })
          .subscribe({ next: (r) => { this.movimientos.set(r.data); this.total.set(r.total); fin(); }, error: fallo('No se pudo obtener el historial de movimientos.') });
        break;
      case 'resumen':
        this.service
          .resumen({ periodo: f.periodo, desde: f.desde, hasta: f.hasta })
          .subscribe({
            next: (data) => {
              this.resumen.set(data);
              this.dibujarGrafico(data);
              fin();
            },
            error: fallo('No se pudo obtener el reporte de resumen.'),
          });
        break;
    }
  }

  private dibujarGrafico(data: ResumenPeriodo[]): void {
    if (!this.canvasResumen) return;
    this.grafico?.destroy();
    this.grafico = new Chart(this.canvasResumen.nativeElement, {
      type: 'bar',
      data: {
        labels: data.map((d) => d.etiqueta),
        datasets: [{ label: 'Ingresos', data: data.map((d) => d.ingresos_totales), backgroundColor: '#0f172a' }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { autoSkip: true, maxRotation: 45 } },
          // Montos compactos en el eje ("$1,5 M") para no quitarle ancho a las barras.
          y: { ticks: { callback: (v) => '$' + MONTO_COMPACTO.format(Number(v)) } },
        },
      },
    });
  }
}
