import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Controles de paginación reutilizables (← Anterior / Página X de Y / Siguiente →).
 * Se oculta solo si hay una sola página.
 *
 * Uso:
 *   <app-paginacion [page]="page()" [total]="total()" [pageSize]="20" (pageChange)="ir($event)"></app-paginacion>
 */
@Component({
  selector: 'app-paginacion',
  standalone: true,
  imports: [CommonModule],
  template: `
    <nav class="pag" *ngIf="totalPaginas() > 1">
      <button
        class="ui-btn ui-btn--secondary ui-btn--sm"
        type="button"
        [disabled]="page <= 1"
        (click)="ir(page - 1)"
      >
        ← Anterior
      </button>
      <span class="info">Página {{ page }} de {{ totalPaginas() }}</span>
      <button
        class="ui-btn ui-btn--secondary ui-btn--sm"
        type="button"
        [disabled]="page >= totalPaginas()"
        (click)="ir(page + 1)"
      >
        Siguiente →
      </button>
    </nav>
  `,
  styles: [
    `
      .pag { display: flex; align-items: center; justify-content: center; gap: 14px; margin-top: 14px; }
      .info { color: var(--color-ink-2); font-size: 0.85rem; font-weight: 600; }
    `,
  ],
})
export class PaginacionComponent {
  @Input() page = 1;
  @Input() total = 0;
  @Input() pageSize = 20;
  @Output() pageChange = new EventEmitter<number>();

  totalPaginas(): number {
    return Math.max(1, Math.ceil(this.total / this.pageSize));
  }

  ir(n: number): void {
    if (n >= 1 && n <= this.totalPaginas() && n !== this.page) this.pageChange.emit(n);
  }
}
