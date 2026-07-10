import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

import { VentasService } from './ventas.service';
import { Venta } from '../../core/models/venta.model';
import { ClpPipe } from '../../shared/pipes/clp.pipe';

@Component({
  selector: 'app-ventas',
  standalone: true,
  imports: [CommonModule, ClpPipe],
  template: `
    <div class="head">
      <h2>Ventas</h2>
      <p class="sub">Consulta de las ventas registradas.</p>
    </div>
    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

    <div class="ui-card">
      <table class="ui-table">
        <thead>
          <tr><th>#</th><th>Comanda</th><th>Subtotal</th><th>Descuento</th><th>Propina</th><th>Total</th><th>Fecha</th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let v of ventas()">
            <td>{{ v.id }}</td>
            <td>{{ v.comanda_id }}</td>
            <td class="mono">{{ v.subtotal | clp }}</td>
            <td class="mono">{{ v.descuento_total | clp }}</td>
            <td class="mono">{{ v.propina | clp }}</td>
            <td class="mono">{{ v.total | clp }}</td>
            <td>{{ v.created_at }}</td>
          </tr>
          <tr *ngIf="ventas().length === 0"><td colspan="7">No hay ventas registradas.</td></tr>
        </tbody>
      </table>
    </div>
  `,
  styles: [
    `
      .head { margin-bottom: 14px; }
      h2 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
      .sub { margin: 4px 0 0; color: var(--color-muted); font-size: 0.9rem; }
      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
    `,
  ],
})
export class VentasComponent implements OnInit {
  private readonly ventasService = inject(VentasService);

  readonly ventas = signal<Venta[]>([]);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.cargar();
  }

  private cargar(): void {
    this.ventasService.listar().subscribe({
      next: (l) => this.ventas.set(l),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las ventas.'),
    });
  }
}
