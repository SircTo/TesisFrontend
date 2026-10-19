import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

import { NgIcon } from '@ng-icons/core';

import { SelectComponent, SelectOption } from './select.component';

/**
 * Controles de paginación reutilizables (Anterior / Página X de Y / Siguiente).
 * Opcionalmente muestra un selector de "elementos por página" (pasando [pageSizeOptions]).
 *
 * Uso:
 *   <app-paginacion [page]="page()" [total]="total()" [pageSize]="20" (pageChange)="ir($event)"></app-paginacion>
 *   <app-paginacion ... [pageSizeOptions]="[10,20,50]" (pageSizeChange)="cambiarTam($event)"></app-paginacion>
 */
@Component({
  selector: 'app-paginacion',
  standalone: true,
  imports: [CommonModule, NgIcon, SelectComponent],
  template: `
    <div class="pag" *ngIf="totalPaginas() > 1 || pageSizeOptions">
      <div class="controles" *ngIf="totalPaginas() > 1">
        <button
          class="ui-btn ui-btn--secondary ui-btn--sm"
          type="button"
          [disabled]="page <= 1"
          aria-label="Página anterior"
          (click)="ir(page - 1)"
        >
          <ng-icon name="matChevronLeftOutline" size="18" aria-hidden="true"></ng-icon>
          <span class="txt">Anterior</span>
        </button>
        <span class="info">Página {{ page }} de {{ totalPaginas() }}</span>
        <button
          class="ui-btn ui-btn--secondary ui-btn--sm"
          type="button"
          [disabled]="page >= totalPaginas()"
          aria-label="Página siguiente"
          (click)="ir(page + 1)"
        >
          <span class="txt">Siguiente</span>
          <ng-icon name="matChevronRightOutline" size="18" aria-hidden="true"></ng-icon>
        </button>
      </div>

      <div class="tam" *ngIf="pageSizeOptions">
        <app-select
          [options]="tamOptions()"
          [value]="pageSize"
          (valueChange)="pageSizeChange.emit($any($event))"
        ></app-select>
      </div>
    </div>
  `,
  styles: [
    `
      .pag { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 14px; margin-top: 14px; }
      .controles { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 14px; }
      .info { color: var(--color-ink-2); font-size: 0.85rem; font-weight: 600; white-space: nowrap; }
      .tam { width: 160px; }
      // Celular: botones solo con flecha para que todo quepa en una línea.
      @media (max-width: 480px) {
        .controles { gap: 10px; }
        .txt { display: none; }
        .controles .ui-btn { min-width: 44px; padding: 0 10px; }
      }
    `,
  ],
})
export class PaginacionComponent {
  @Input() page = 1;
  @Input() total = 0;
  @Input() pageSize = 20;
  /** Si se define, muestra un selector de tamaño de página (p. ej. [10, 20, 50]). */
  @Input() pageSizeOptions: number[] | null = null;
  @Output() pageChange = new EventEmitter<number>();
  @Output() pageSizeChange = new EventEmitter<number>();

  totalPaginas(): number {
    return Math.max(1, Math.ceil(this.total / this.pageSize));
  }

  tamOptions(): SelectOption[] {
    return (this.pageSizeOptions ?? []).map((n) => ({ value: n, label: `${n} por página` }));
  }

  ir(n: number): void {
    if (n >= 1 && n <= this.totalPaginas() && n !== this.page) this.pageChange.emit(n);
  }
}
