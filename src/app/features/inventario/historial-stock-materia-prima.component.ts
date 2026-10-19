import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgIcon } from '@ng-icons/core';

import { InventarioService } from './inventario.service';
import { MovimientoMateriaPrima, TipoMovimientoMateriaPrima } from '../../core/models/movimiento-materia-prima.model';
import { PaginacionComponent } from '../../shared/components/paginacion.component';

/**
 * Diálogo con el historial de movimientos de stock de una materia prima (paginado
 * en el servidor: es un log que crece con cada ingreso/ajuste, nunca se trae completo).
 */
@Component({
  selector: 'app-historial-stock-materia-prima',
  standalone: true,
  imports: [CommonModule, NgIcon, PaginacionComponent],
  template: `
    <div class="backdrop" (click)="cerrar.emit()">
      <div class="dialog" (click)="$event.stopPropagation()">
        <header class="head">
          <strong>Historial de stock: {{ nombreMateriaPrima }}</strong>
          <button type="button" class="x" aria-label="Cerrar" (click)="cerrar.emit()">
            <ng-icon name="matCloseOutline" size="24" aria-hidden="true"></ng-icon>
          </button>
        </header>

        <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

        <table class="ui-table ui-table--cards">
          <thead>
            <tr><th>Fecha</th><th>Tipo</th><th>Cantidad</th><th>Usuario</th><th>Motivo</th></tr>
          </thead>
          <tbody>
            <tr *ngFor="let m of movimientos()">
              <td data-label="Fecha">{{ m.created_at | date: 'dd/MM/yyyy HH:mm' }}</td>
              <td data-label="Tipo">{{ tipoLabel(m.tipo) }}</td>
              <td data-label="Cantidad" class="mono" [class.pos]="m.cantidad > 0" [class.neg]="m.cantidad < 0">
                {{ m.cantidad > 0 ? '+' : '' }}{{ m.cantidad }} {{ unidadMedida }}
              </td>
              <td data-label="Usuario">{{ m.usuario ?? '—' }}</td>
              <td data-label="Motivo">{{ m.motivo ?? '—' }}</td>
            </tr>
            <tr *ngIf="movimientos().length === 0">
              <td colspan="5" class="muted ui-cell-full">
                {{ cargando() ? 'Cargando…' : 'Sin movimientos registrados.' }}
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
    </div>
  `,
  styles: [
    `
      .backdrop {
        position: fixed; inset: 0; z-index: 60; background: rgba(15, 23, 42, 0.4);
        display: flex; align-items: center; justify-content: center; padding: 20px;
      }
      .dialog {
        width: 100%; max-width: 640px; max-height: 85vh; max-height: 85dvh; overflow-y: auto; overscroll-behavior: contain;
        background: var(--color-surface); border-radius: var(--radius-md);
        box-shadow: var(--shadow-overlay); padding: 18px;
      }
      .head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 14px; }
      .head strong { font-size: 1.05rem; }
      .x {
        flex: none; width: 44px; height: 44px; display: grid; place-items: center;
        border: 0; border-radius: var(--radius-sm); background: none; color: var(--color-muted); cursor: pointer;
      }
      @media (max-width: 480px) {
        .backdrop { padding: 12px; }
        .dialog { padding: 14px; }
      }

      .muted { color: var(--color-muted); font-size: 0.9rem; }
      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
      .pos { color: #1a7f47; font-weight: 700; }
      .neg { color: var(--color-danger-strong); font-weight: 700; }
    `,
  ],
})
export class HistorialStockMateriaPrimaComponent implements OnInit {
  @Input({ required: true }) materiaPrimaId!: number;
  @Input() nombreMateriaPrima = '';
  @Input() unidadMedida = '';
  @Output() cerrar = new EventEmitter<void>();

  private readonly service = inject(InventarioService);
  readonly pageSize = 20;

  readonly movimientos = signal<MovimientoMateriaPrima[]>([]);
  readonly page = signal(1);
  readonly total = signal(0);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.cargar();
  }

  irAPagina(pagina: number): void {
    this.page.set(pagina);
    this.cargar();
  }

  tipoLabel(tipo: TipoMovimientoMateriaPrima): string {
    return { ingreso: 'Ingreso', ajuste: 'Ajuste' }[tipo] ?? tipo;
  }

  private cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.service.historialStockMateriaPrima(this.materiaPrimaId, { page: this.page(), pageSize: this.pageSize }).subscribe({
      next: (r) => {
        this.movimientos.set(r.data);
        this.total.set(r.total);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'No se pudo cargar el historial.');
        this.cargando.set(false);
      },
    });
  }
}
