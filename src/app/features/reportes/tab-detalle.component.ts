import { Component, DestroyRef, Input, OnChanges, OnInit, SimpleChanges, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';

import { MovimientoReporte, ReportesService, ReporteVenta, StockItem } from './reportes.service';
import { Periodo } from './reportes.util';
import { InventarioService } from '../inventario/inventario.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import { ClpPipe } from '../../shared/pipes/clp.pipe';
import { SelectComponent, SelectOption } from '../../shared/components/select.component';
import { PaginacionComponent } from '../../shared/components/paginacion.component';

export type Listado = 'ventas' | 'stock' | 'movimientos';

/** Pestaña Detalle: listados paginados de ventas, stock y movimientos. Ventas y Movimientos usan el período común. */
@Component({
  selector: 'app-tab-detalle',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ClpPipe, SelectComponent, PaginacionComponent],
  template: `
    <section class="ui-card">
      <form class="filtros" [formGroup]="filtros">
        <label class="ui-field campo">
          Listado
          <app-select [options]="listadoOptions" [value]="listado()" (valueChange)="cambiarListado($any($event))"></app-select>
        </label>
        <label class="ui-field campo" *ngIf="listado() === 'ventas'">
          Producto
          <app-select [options]="productos()" placeholder="Todos" formControlName="productoId"></app-select>
        </label>
        <label class="ui-field campo" *ngIf="listado() !== 'stock'">
          Usuario
          <app-select [options]="usuarios()" placeholder="Todos" formControlName="usuarioId"></app-select>
        </label>
        <label class="ui-field campo" *ngIf="listado() === 'stock'">
          Área
          <app-select [options]="areaOptions" formControlName="area"></app-select>
        </label>
        <label class="ui-check chk-bajo" *ngIf="listado() === 'stock'">
          <input type="checkbox" formControlName="bajoMinimo" /> Solo bajo mínimo
        </label>
      </form>

      <p class="nota">
        <ng-container *ngIf="listado() === 'stock'; else notaPeriodo">Stock actual; no depende del período.</ng-container>
        <ng-template #notaPeriodo>
          {{ periodo.desde === periodo.hasta ? 'Del día' : 'Del' }} {{ periodo.desde | date: 'dd/MM/yyyy' }}
          <ng-container *ngIf="periodo.desde !== periodo.hasta">al {{ periodo.hasta | date: 'dd/MM/yyyy' }}</ng-container>
          <span *ngIf="consultado()"> · {{ total() }} {{ total() === 1 ? 'registro' : 'registros' }}</span>
        </ng-template>
      </p>

      <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

      <table class="ui-table ui-table--cards" *ngIf="listado() === 'ventas'">
        <thead>
          <tr>
            <th>Fecha</th><th>Mesa</th><th>Usuario</th><th>Tipo cliente</th>
            <th class="num">Total</th><th class="num">Propina</th><th>Pagos</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let v of ventas()">
            <td data-label="Fecha">{{ v.fecha | date: 'dd/MM/yyyy' }}</td>
            <td data-label="Mesa">{{ v.mesa_numero }}</td>
            <td data-label="Usuario">{{ v.usuario }}</td>
            <td data-label="Tipo cliente">{{ v.tipo_cliente ?? '—' }}</td>
            <td data-label="Total" class="mono num">{{ v.total | clp }}</td>
            <td data-label="Propina" class="mono num">{{ v.propina | clp }}</td>
            <td data-label="Pagos">{{ v.tipos_pago ?? '—' }}</td>
          </tr>
          <tr *ngIf="ventas().length === 0"><td colspan="7" class="muted ui-cell-full">{{ vacio() }}</td></tr>
        </tbody>
      </table>

      <table class="ui-table ui-table--cards" *ngIf="listado() === 'stock'">
        <thead>
          <tr><th>Producto</th><th>Categoría</th><th class="num">Stock</th><th class="num">Mínimo</th><th>Área</th><th>Bajo mínimo</th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let s of stock()">
            <td data-label="Producto">{{ s.nombre }}</td>
            <td data-label="Categoría">{{ s.categoria ?? '—' }}</td>
            <td data-label="Stock" class="mono num" [class.bajo]="s.bajo_minimo">{{ s.stock }}</td>
            <td data-label="Mínimo" class="mono num">{{ s.stock_minimo }}</td>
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

      <table class="ui-table ui-table--cards" *ngIf="listado() === 'movimientos'">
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

      <app-paginacion
        *ngIf="consultado() && total() > 0"
        [page]="page()"
        [total]="total()"
        [pageSize]="pageSize()"
        [pageSizeOptions]="listado() === 'movimientos' ? porPaginaNumeros : null"
        (pageChange)="irAPagina($event)"
        (pageSizeChange)="cambiarTamanoPagina($event)"
      ></app-paginacion>
    </section>
  `,
  styles: [
    `
      .filtros { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; }
      // Los campos crecen hasta llenar la fila (sin huecos al apilarse en celular).
      .filtros .campo { flex: 1 1 180px; min-width: 0; max-width: 260px; }
      .chk-bajo { align-self: flex-end; min-height: 46px; }
      @media (max-width: 480px) {
        .filtros .campo { max-width: none; }
      }

      .nota { margin: 12px 0 10px; color: var(--color-muted); font-size: 0.85rem; }
      .nota span { font-family: var(--font-mono); font-size: 0.8rem; }
      .ui-alert { margin: 0 0 12px; }

      .muted { color: var(--color-muted); font-size: 0.9rem; }
      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
      .num { text-align: right; }
      td.bajo { color: var(--color-danger-strong); font-weight: 700; }

      @media (max-width: 760px) {
        // Detalle de movimientos (texto largo): en tarjeta va bajo su etiqueta, alineado a la izquierda.
        .ui-table--cards td.c-detalle { flex-direction: column; align-items: flex-start; gap: 4px; text-align: left; }
      }
    `,
  ],
})
export class TabDetalleComponent implements OnInit, OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ReportesService);
  private readonly inventario = inject(InventarioService);
  private readonly usuariosService = inject(UsuariosService);
  private readonly destroyRef = inject(DestroyRef);

  @Input({ required: true }) periodo!: Periodo;

  readonly listado = signal<Listado>('ventas');
  readonly cargando = signal(false);
  readonly consultado = signal(false);
  readonly error = signal<string | null>(null);
  readonly page = signal(1);
  readonly total = signal(0);
  // Tamaño de página: 20 por defecto; en Movimientos arranca en 10 y es configurable.
  readonly pageSize = signal(20);
  readonly porPaginaNumeros = [10, 20, 50, 100];

  readonly ventas = signal<ReporteVenta[]>([]);
  readonly stock = signal<StockItem[]>([]);
  readonly movimientos = signal<MovimientoReporte[]>([]);

  readonly productos = signal<SelectOption[]>([{ value: null, label: 'Todos los productos' }]);
  readonly usuarios = signal<SelectOption[]>([{ value: null, label: 'Todos los usuarios' }]);

  readonly listadoOptions: SelectOption[] = [
    { value: 'ventas', label: 'Ventas' },
    { value: 'stock', label: 'Stock actual' },
    { value: 'movimientos', label: 'Historial de movimientos' },
  ];
  readonly areaOptions: SelectOption[] = [
    { value: null, label: 'Todas' },
    { value: 'cocina', label: 'Cocina' },
    { value: 'barra', label: 'Barra' },
  ];

  readonly filtros = this.fb.group({
    productoId: [null as number | null],
    usuarioId: [null as number | null],
    area: [null as string | null],
    bajoMinimo: [false],
  });

  private consulta?: Subscription;

  ngOnInit(): void {
    this.inventario.listarProductos().subscribe({
      next: (l) => this.productos.set([{ value: null, label: 'Todos los productos' }, ...l.map((p) => ({ value: p.id, label: p.nombre }))]),
      error: () => {},
    });
    this.usuariosService.listar().subscribe({
      next: (l) => this.usuarios.set([{ value: null, label: 'Todos los usuarios' }, ...l.map((u) => ({ value: u.id, label: u.nombre }))]),
      error: () => {},
    });
    // Cada filtro consulta de inmediato, igual que la barra de período.
    this.filtros.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.buscar());
  }

  ngOnChanges(cambios: SimpleChanges): void {
    // Stock no depende del período: solo se consulta la primera vez.
    if (cambios['periodo'] && (cambios['periodo'].firstChange || this.listado() !== 'stock')) this.buscar();
  }

  /** Parámetros del Excel del listado abierto (completo, sin paginar). */
  paramsExport(): Record<string, string | number | null> {
    const f = this.filtros.getRawValue();
    switch (this.listado()) {
      case 'ventas':
        return { listado: 'ventas', desde: this.periodo.desde, hasta: this.periodo.hasta, producto_id: f.productoId, usuario_id: f.usuarioId };
      case 'stock':
        return { listado: 'stock', area: f.area, bajo_minimo: f.bajoMinimo ? 'true' : null };
      case 'movimientos':
        return { listado: 'movimientos', desde: this.periodo.desde, hasta: this.periodo.hasta, usuario_id: f.usuarioId };
    }
  }

  vacio(): string {
    if (this.cargando() && !this.consultado()) return 'Cargando…';
    return 'Sin resultados para este período y filtros.';
  }

  cambiarListado(l: Listado): void {
    if (l === this.listado()) return;
    this.listado.set(l);
    // Sin filas viejas de ese listado mientras llega la consulta nueva.
    this.limpiar(l);
    this.pageSize.set(l === 'movimientos' ? 10 : 20);
    this.buscar();
  }

  cambiarTamanoPagina(n: number): void {
    this.pageSize.set(Number(n));
    this.buscar();
  }

  irAPagina(n: number): void {
    this.page.set(n);
    this.cargar();
  }

  private limpiar(l: Listado): void {
    ({ ventas: this.ventas, stock: this.stock, movimientos: this.movimientos })[l].set([]);
    this.total.set(0);
    this.consultado.set(false);
  }

  // Cambio de período, listado o filtros: siempre vuelve a la página 1.
  private buscar(): void {
    this.page.set(1);
    this.cargar();
  }

  private cargar(): void {
    const f = this.filtros.getRawValue();
    const pag = { page: this.page(), pageSize: this.pageSize() };
    const { desde, hasta } = this.periodo;
    // Una consulta nueva reemplaza a la anterior (evita que una respuesta lenta pise a la última).
    this.consulta?.unsubscribe();
    this.error.set(null);
    this.cargando.set(true);
    const listado = this.listado();
    // Al fallar no quedan bajo el aviso las filas ni el total de la consulta anterior.
    const fallo = (msg: string) => (err: { error?: { message?: string } }) => {
      this.limpiar(listado);
      this.cargando.set(false);
      this.error.set(err?.error?.message ?? msg);
    };
    const listo = (total: number) => {
      this.total.set(total);
      this.cargando.set(false);
      this.consultado.set(true);
    };

    switch (listado) {
      case 'ventas':
        this.consulta = this.service
          .ventas({ desde, hasta, producto_id: f.productoId, usuario_id: f.usuarioId, ...pag })
          .subscribe({ next: (r) => { this.ventas.set(r.data); listo(r.total); }, error: fallo('No se pudo obtener el listado de ventas.') });
        break;
      case 'stock':
        this.consulta = this.service
          .stock({ area: f.area, bajo_minimo: f.bajoMinimo ? 'true' : '', ...pag })
          .subscribe({ next: (r) => { this.stock.set(r.data); listo(r.total); }, error: fallo('No se pudo obtener el stock.') });
        break;
      case 'movimientos':
        this.consulta = this.service
          .movimientos({ usuario_id: f.usuarioId, desde, hasta, ...pag })
          .subscribe({ next: (r) => { this.movimientos.set(r.data); listo(r.total); }, error: fallo('No se pudo obtener el historial de movimientos.') });
        break;
    }
  }
}
