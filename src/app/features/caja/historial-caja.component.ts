import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

import { CajaService } from '../../core/services/caja.service';
import { CajaSesion } from '../../core/models/caja.model';
import { ClpPipe } from '../../shared/pipes/clp.pipe';
import { PaginacionComponent } from '../../shared/components/paginacion.component';

@Component({
  selector: 'app-historial-caja',
  standalone: true,
  imports: [CommonModule, RouterLink, ClpPipe, PaginacionComponent],
  template: `
    <div class="head">
      <h2>Historial de caja</h2>
      <p class="sub">Sesiones anteriores de apertura y cierre.</p>
      <a class="ui-btn ui-btn--secondary ui-btn--sm" routerLink="/caja">Volver a caja</a>
    </div>
    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

    <div class="ui-card">
      <table class="ui-table ui-table--cards">
        <thead>
          <tr><th>#</th><th>Apertura</th><th>Cierre</th><th>Monto inicial</th><th>Estado</th><th class="ta-right">Arqueo</th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let s of sesiones()">
            <td data-label="#">{{ s.id }}</td>
            <td data-label="Apertura">{{ s.apertura_at | date: 'dd/MM/yyyy HH:mm' }}</td>
            <td data-label="Cierre">{{ s.cierre_at ? (s.cierre_at | date: 'dd/MM/yyyy HH:mm') : '—' }}</td>
            <td data-label="Monto inicial" class="mono">{{ s.monto_inicial | clp }}</td>
            <td data-label="Estado"><span class="ui-badge" [class.ui-badge--muted]="s.estado !== 'abierta'">{{ s.estado }}</span></td>
            <td data-label="Arqueo" class="ta-right">
              <a class="ui-btn ui-btn--secondary ui-btn--sm" [routerLink]="['/caja/arqueo', s.id]">Ver arqueo</a>
            </td>
          </tr>
          <tr *ngIf="sesiones().length === 0">
            <td colspan="6" class="muted ui-cell-full">{{ cargando() ? 'Cargando…' : 'Sin sesiones registradas.' }}</td>
          </tr>
        </tbody>
      </table>

      <app-paginacion [page]="page()" [total]="total()" [pageSize]="pageSize" (pageChange)="irAPagina($event)"></app-paginacion>
    </div>
  `,
  styles: [
    `
      .head { margin-bottom: 14px; display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
      h2 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
      .sub { margin: 4px 0 0; color: var(--color-muted); font-size: 0.9rem; }
      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
      .muted { color: var(--color-muted); font-size: 0.9rem; }
      .ta-right { text-align: right; }
    `,
  ],
})
export class HistorialCajaComponent implements OnInit {
  private readonly cajaService = inject(CajaService);
  readonly pageSize = 20;

  readonly sesiones = signal<CajaSesion[]>([]);
  readonly error = signal<string | null>(null);
  readonly cargando = signal(false);
  readonly page = signal(1);
  readonly total = signal(0);

  ngOnInit(): void {
    this.cargar();
  }

  irAPagina(n: number): void {
    this.page.set(n);
    this.cargar();
  }

  private cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.cajaService.historial(this.page(), this.pageSize).subscribe({
      next: (r) => {
        this.sesiones.set(r.data);
        this.total.set(r.total);
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo cargar el historial.');
      },
    });
  }
}
