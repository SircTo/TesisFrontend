import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

import { VentasService } from './ventas.service';
import { TipoPago, Venta, VentaDetallada } from '../../core/models/venta.model';
import { ComandaItem } from '../../core/models/comanda.model';
import { ClpPipe } from '../../shared/pipes/clp.pipe';
import { MonthPickerComponent } from '../../shared/components/month-picker.component';
import { PaginacionComponent } from '../../shared/components/paginacion.component';

@Component({
  selector: 'app-ventas',
  standalone: true,
  imports: [CommonModule, ClpPipe, MonthPickerComponent, PaginacionComponent],
  template: `
    <div class="head">
      <h2>Ventas</h2>
      <p class="sub">Consulta de las ventas registradas y su detalle.</p>
    </div>
    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

    <div class="filtros">
      <label class="ui-field mes">
        Mes
        <app-month-picker [value]="mes()" (valueChange)="cambiarMes($event)"></app-month-picker>
      </label>
      <button class="ui-btn ui-btn--secondary ui-btn--sm" type="button" *ngIf="mes()" (click)="cambiarMes('')">
        Ver todos
      </button>
      <span class="conteo" *ngIf="!cargando()">{{ total() }} venta(s)</span>
    </div>

    <div class="ui-card">
      <table class="ui-table ui-table--cards">
        <thead>
          <tr>
            <th>Comanda</th><th>Subtotal</th><th>Descuento</th><th>Propina</th>
            <th>Total</th><th>Fecha</th><th class="ta-right">Detalle</th>
          </tr>
        </thead>
        <tbody>
          <ng-container *ngFor="let v of ventas()">
            <tr [class.con-detalle]="expandida() === v.id">
              <td data-label="Comanda">#{{ v.comanda_id }}</td>
              <td data-label="Subtotal" class="mono">{{ v.subtotal | clp }}</td>
              <td data-label="Descuento" class="mono">{{ v.descuento_total | clp }}</td>
              <td data-label="Propina" class="mono">{{ v.propina | clp }}</td>
              <td data-label="Total" class="mono"><strong>{{ v.total | clp }}</strong></td>
              <td data-label="Fecha">{{ v.created_at | date: 'dd/MM/yyyy HH:mm' }}</td>
              <td data-label="Detalle" class="ta-right">
                <button class="ui-btn ui-btn--secondary ui-btn--sm" type="button" (click)="alternarDetalle(v)">
                  {{ expandida() === v.id ? 'Ocultar' : 'Ver' }}
                </button>
              </td>
            </tr>
            <tr *ngIf="expandida() === v.id" class="fila-detalle">
              <td colspan="7" class="detalle-cell">
                <p class="muted" *ngIf="cargandoDetalle()">Cargando detalle…</p>
                <ng-container *ngIf="!cargandoDetalle() && detalle() as d">
                  <ul class="items">
                    <li *ngFor="let it of d.items">
                      <span class="q mono">{{ it.cantidad }}×</span>
                      <span class="n">{{ it.producto_nombre }}</span>
                      <span class="s mono">{{ subtotalItem(it) | clp }}</span>
                    </li>
                    <li class="muted" *ngIf="d.items.length === 0">Sin productos.</li>
                  </ul>
                  <div class="pagos">
                    <span class="pago" *ngFor="let p of d.pagos">
                      {{ tipoPagoLabel(p.tipo_pago) }} · {{ p.monto | clp }}
                    </span>
                  </div>
                </ng-container>
              </td>
            </tr>
          </ng-container>
          <tr *ngIf="ventas().length === 0">
            <td colspan="7" class="muted ui-cell-full">
              {{ cargando() ? 'Cargando…' : 'No hay ventas en este período.' }}
            </td>
          </tr>
        </tbody>
      </table>

      <app-paginacion
        [page]="page()"
        [total]="total()"
        [pageSize]="pageSize"
        (pageChange)="irAPagina($event)"
      ></app-paginacion>
    </div>
  `,
  styles: [
    `
      .head { margin-bottom: 14px; }
      h2 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
      .sub { margin: 4px 0 0; color: var(--color-muted); font-size: 0.9rem; }

      .filtros { display: flex; align-items: flex-end; flex-wrap: wrap; gap: 12px; margin-bottom: 14px; }
      .filtros .mes { max-width: 200px; }
      .filtros .conteo { color: var(--color-muted); font-size: 0.85rem; margin-left: auto; align-self: center; }

      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
      .muted { color: var(--color-muted); font-size: 0.9rem; }
      .ta-right { text-align: right; }

      .detalle-cell { background: var(--color-canvas); }
      .items { list-style: none; margin: 0 0 10px; padding: 0; display: flex; flex-direction: column; gap: 6px; }
      .items li { display: flex; align-items: baseline; gap: 10px; }
      .items .q { color: var(--color-muted); min-width: 34px; }
      .items .n { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
      .items .s { flex: 0 0 auto; font-weight: 600; }

      .pagos { display: flex; flex-wrap: wrap; gap: 8px; }
      .pago {
        font-size: 0.8rem; font-weight: 600; color: var(--color-navy);
        background: var(--color-occupied); border-radius: 999px; padding: 3px 10px;
      }

      // En móvil la fila de detalle ocupa todo el ancho, alineada a la izquierda.
      @media (max-width: 760px) {
        .ui-table--cards td.detalle-cell { display: block; text-align: left; }
        .ui-table--cards td.detalle-cell::before { content: none; }
        // El detalle se ve unido a su venta: una sola tarjeta con la parte de abajo sombreada.
        .ui-table--cards tr.con-detalle { margin-bottom: 0; border-bottom: 0; border-radius: var(--radius-sm) var(--radius-sm) 0 0; }
        .ui-table--cards tr.fila-detalle { padding: 0; border-top: 1px dashed var(--color-border); border-radius: 0 0 var(--radius-sm) var(--radius-sm); }
        .ui-table--cards tr.fila-detalle td.detalle-cell { padding: 12px; }
      }
    `,
  ],
})
export class VentasComponent implements OnInit {
  private readonly ventasService = inject(VentasService);
  readonly pageSize = 20;

  readonly ventas = signal<Venta[]>([]);
  readonly error = signal<string | null>(null);
  readonly cargando = signal(false);

  // Filtro por mes ('YYYY-MM', vacío = todos) y paginación del servidor.
  readonly mes = signal<string>(this.mesActual());
  readonly page = signal(1);
  readonly total = signal(0);

  // Fila expandida con su detalle (una a la vez).
  readonly expandida = signal<number | null>(null);
  readonly detalle = signal<VentaDetallada | null>(null);
  readonly cargandoDetalle = signal(false);

  ngOnInit(): void {
    this.cargar();
  }

  totalPaginas(): number {
    return Math.max(1, Math.ceil(this.total() / this.pageSize));
  }

  private mesActual(): string {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
  }

  cambiarMes(valor: string): void {
    this.mes.set(valor);
    this.page.set(1);
    this.cerrarDetalle();
    this.cargar();
  }

  irAPagina(n: number): void {
    if (n < 1 || n > this.totalPaginas() || n === this.page()) return;
    this.page.set(n);
    this.cerrarDetalle();
    this.cargar();
  }

  private cerrarDetalle(): void {
    this.expandida.set(null);
    this.detalle.set(null);
  }

  subtotalItem(it: ComandaItem): number {
    return Math.round(it.precio_unitario * it.cantidad * (1 - Number(it.descuento_porcentaje) / 100));
  }

  tipoPagoLabel(tipo: TipoPago): string {
    return { efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia' }[tipo] ?? tipo;
  }

  alternarDetalle(v: Venta): void {
    if (this.expandida() === v.id) {
      this.expandida.set(null);
      this.detalle.set(null);
      return;
    }
    this.expandida.set(v.id);
    this.detalle.set(null);
    this.cargandoDetalle.set(true);
    this.ventasService.obtener(v.id).subscribe({
      next: (d) => {
        this.detalle.set(d);
        this.cargandoDetalle.set(false);
      },
      error: (err) => {
        this.cargandoDetalle.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo cargar el detalle de la venta.');
      },
    });
  }

  private cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.ventasService.listar({ mes: this.mes() || null, page: this.page(), pageSize: this.pageSize }).subscribe({
      next: (r) => {
        this.ventas.set(r.data);
        this.total.set(r.total);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'No se pudieron cargar las ventas.');
        this.cargando.set(false);
      },
    });
  }
}
