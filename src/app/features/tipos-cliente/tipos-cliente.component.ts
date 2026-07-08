import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { TiposClienteService } from './tipos-cliente.service';
import { TipoCliente } from '../../core/models/tipo-cliente.model';

@Component({
  selector: 'app-tipos-cliente',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  // HTML plano y sin estilos a propósito: el diseño se define más adelante.
  template: `
    <h2>Tipos de cliente</h2>
    <p *ngIf="error()">{{ error() }}</p>

    <h3>Registrar tipo de cliente</h3>
    <form [formGroup]="form" (ngSubmit)="crear()">
      <p><label>Nombre <input formControlName="nombre" /></label></p>
      <p><label>Descuento (%) <input type="number" formControlName="porcentajeDescuento" /></label></p>
      <button type="submit">Registrar</button>
    </form>

    <h3>Tipos registrados</h3>
    <table>
      <thead>
        <tr><th>Nombre</th><th>Descuento (%)</th><th>Estado</th><th>Acción</th></tr>
      </thead>
      <tbody>
        <tr *ngFor="let t of tipos()">
          <td>{{ t.nombre }}</td>
          <td>{{ t.porcentaje_descuento }}</td>
          <td>{{ t.estado }}</td>
          <td>
            <button type="button" (click)="alternarEstado(t)">
              {{ t.estado === 'activo' ? 'Desactivar' : 'Activar' }}
            </button>
          </td>
        </tr>
        <tr *ngIf="tipos().length === 0"><td colspan="4">No hay tipos de cliente.</td></tr>
      </tbody>
    </table>
  `,
})
export class TiposClienteComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(TiposClienteService);

  readonly tipos = signal<TipoCliente[]>([]);
  readonly error = signal<string | null>(null);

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
    this.service.crear({ nombre, porcentaje_descuento: porcentajeDescuento as number }).subscribe({
      next: () => {
        this.form.reset({ porcentajeDescuento: 0 });
        this.cargar();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo registrar el tipo de cliente.'),
    });
  }

  alternarEstado(t: TipoCliente): void {
    const estado = t.estado === 'activo' ? 'inactivo' : 'activo';
    this.error.set(null);
    this.service.actualizar(t.id, { estado }).subscribe({
      next: () => this.cargar(),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cambiar el estado.'),
    });
  }
}
