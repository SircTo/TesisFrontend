import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { TiposClienteService } from './tipos-cliente.service';
import { TipoCliente } from '../../core/models/tipo-cliente.model';
import { EstadoToggleComponent } from '../../shared/components/estado-toggle.component';
import { StockInputDirective } from '../../shared/directives/stock-input.directive';
import { PorcentajePipe } from '../../shared/pipes/porcentaje.pipe';
import { ToastService } from '../../shared/services/toast.service';

@Component({
  selector: 'app-tipos-cliente',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, EstadoToggleComponent, StockInputDirective, PorcentajePipe],
  template: `
    <div class="head">
      <h2>Tipos de cliente</h2>
      <p class="sub">Define los descuentos que aplican según el tipo de cliente.</p>
    </div>

    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

    <div class="grid">
      <!-- Registrar tipo -->
      <section class="ui-card">
        <h3>Registrar tipo</h3>
        <form [formGroup]="form" (ngSubmit)="crear()">
          <label class="ui-field">
            Nombre
            <input class="ui-control" formControlName="nombre" autocomplete="off" />
          </label>
          <label class="ui-field">
            Descuento (%)
            <input class="ui-control" type="number" min="0" max="100" appStockInput formControlName="porcentajeDescuento" />
          </label>
          <button class="ui-btn ui-btn--primary ui-btn--block" type="submit" [disabled]="guardando()">
            {{ guardando() ? 'Registrando…' : 'Registrar' }}
          </button>
        </form>
      </section>

      <!-- Tipos registrados -->
      <section class="ui-card">
        <h3>Tipos registrados</h3>
        <table class="ui-table ui-table--cards">
          <thead>
            <tr>
              <th>Nombre</th><th>Descuento</th><th>Estado</th><th class="ta-right">Activo</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let t of tipos()">
              <td data-label="Nombre">{{ t.nombre }}</td>
              <td data-label="Descuento" class="mono">{{ t.porcentaje_descuento | porcentaje }}</td>
              <td data-label="Estado">
                <span class="ui-badge" [ngClass]="t.estado === 'activo' ? '' : 'ui-badge--muted'">{{ t.estado }}</span>
              </td>
              <td data-label="Activo" class="ta-right">
                <app-estado-toggle
                  [activo]="t.estado === 'activo'"
                  [disabled]="alternandoId() === t.id"
                  (toggle)="alternarEstado(t)"
                ></app-estado-toggle>
              </td>
            </tr>
            <tr *ngIf="tipos().length === 0">
              <td colspan="4" class="muted ui-cell-full">No hay tipos de cliente.</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  `,
  styles: [
    `
      .head { margin-bottom: 14px; }
      h2 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
      .sub { margin: 4px 0 0; color: var(--color-muted); font-size: 0.9rem; }

      .grid { display: grid; gap: 16px; align-items: start; }
      @media (min-width: 880px) { .grid { grid-template-columns: 320px 1fr; } }

      h3 { font-size: 1rem; font-weight: 700; margin: 0 0 14px; }
      form { display: flex; flex-direction: column; gap: 12px; }

      .muted { color: var(--color-muted); font-size: 0.9rem; }
      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
      .ta-right { text-align: right; }
    `,
  ],
})
export class TiposClienteComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(TiposClienteService);
  private readonly toast = inject(ToastService);

  readonly tipos = signal<TipoCliente[]>([]);
  readonly error = signal<string | null>(null);
  readonly guardando = signal(false);
  readonly alternandoId = signal<number | null>(null);

  readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    porcentajeDescuento: [0 as number | null, [Validators.required, Validators.min(0), Validators.max(100)]],
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.service.listar().subscribe({
      next: (lista) => this.tipos.set(lista),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar los tipos de cliente.'),
    });
  }

  crear(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { nombre, porcentajeDescuento } = this.form.getRawValue();
    this.error.set(null);
    this.guardando.set(true);
    this.service.crear({ nombre, porcentaje_descuento: porcentajeDescuento as number }).subscribe({
      next: () => {
        this.guardando.set(false);
        this.form.reset({ porcentajeDescuento: 0 });
        this.cargar();
        this.toast.exito('Tipo de cliente registrado.');
      },
      error: (err) => {
        this.guardando.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo registrar el tipo de cliente.');
      },
    });
  }

  alternarEstado(t: TipoCliente): void {
    if (this.alternandoId() !== null) return;
    const estado = t.estado === 'activo' ? 'inactivo' : 'activo';
    this.error.set(null);
    this.alternandoId.set(t.id);
    this.service.actualizar(t.id, { estado }).subscribe({
      next: () => {
        this.alternandoId.set(null);
        this.cargar();
        this.toast.exito(estado === 'activo' ? 'Tipo de cliente activado.' : 'Tipo de cliente desactivado.');
      },
      error: (err) => {
        this.alternandoId.set(null);
        this.error.set(err?.error?.message ?? 'No se pudo cambiar el estado.');
      },
    });
  }
}
