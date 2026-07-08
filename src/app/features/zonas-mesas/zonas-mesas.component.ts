import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { ZonasMesasService } from './zonas-mesas.service';
import { Zona } from '../../core/models/zona.model';
import { Mesa } from '../../core/models/mesa.model';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-zonas-mesas',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  // HTML plano y sin estilos a propósito: el diseño se define más adelante.
  template: `
    <h2>Zonas y mesas</h2>
    <p *ngIf="error()">{{ error() }}</p>

    <section>
      <h3>Zonas</h3>

      <form *ngIf="auth.tieneRol('administrador')" [formGroup]="formZona" (ngSubmit)="crearZona()">
        <p><label>Nombre <input formControlName="nombre" /></label></p>
        <p><label>Descripción <input formControlName="descripcion" /></label></p>
        <button type="submit">Crear zona</button>
      </form>

      <table>
        <thead>
          <tr><th>Nombre</th><th>Descripción</th><th>Estado</th><th *ngIf="auth.tieneRol('administrador')">Acción</th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let z of zonas()">
            <td>{{ z.nombre }}</td>
            <td>{{ z.descripcion }}</td>
            <td>{{ z.estado }}</td>
            <td *ngIf="auth.tieneRol('administrador')">
              <button type="button" (click)="alternarEstadoZona(z)">
                {{ z.estado === 'activo' ? 'Desactivar' : 'Activar' }}
              </button>
            </td>
          </tr>
          <tr *ngIf="zonas().length === 0"><td colspan="4">No hay zonas.</td></tr>
        </tbody>
      </table>
    </section>

    <section>
      <h3>Mesas</h3>

      <form *ngIf="auth.tieneRol('administrador')" [formGroup]="formMesa" (ngSubmit)="crearMesa()">
        <p><label>Número <input type="number" formControlName="numero" /></label></p>
        <p>
          <label>
            Zona
            <select formControlName="zonaId">
              <option [ngValue]="null" disabled>Selecciona una zona</option>
              <option *ngFor="let z of zonas()" [ngValue]="z.id">{{ z.nombre }}</option>
            </select>
          </label>
        </p>
        <button type="submit">Crear mesa</button>
      </form>

      <table>
        <thead>
          <tr><th>Número</th><th>Zona</th><th>Estado</th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let m of mesas()">
            <td>{{ m.numero }}</td>
            <td>{{ nombreZona(m.zona_id) }}</td>
            <td>{{ m.estado }}</td>
          </tr>
          <tr *ngIf="mesas().length === 0"><td colspan="3">No hay mesas.</td></tr>
        </tbody>
      </table>
    </section>
  `,
})
export class ZonasMesasComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ZonasMesasService);
  readonly auth = inject(AuthService);

  readonly zonas = signal<Zona[]>([]);
  readonly mesas = signal<Mesa[]>([]);
  readonly error = signal<string | null>(null);

  readonly formZona = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    descripcion: [''],
  });

  readonly formMesa = this.fb.nonNullable.group({
    numero: [null as number | null, [Validators.required, Validators.min(1)]],
    zonaId: [null as number | null, [Validators.required]],
  });

  ngOnInit(): void {
    this.cargarZonas();
    this.cargarMesas();
  }

  nombreZona(id: number): string {
    return this.zonas().find((z) => z.id === id)?.nombre ?? '—';
  }

  cargarZonas(): void {
    this.service.listarZonas().subscribe({
      next: (lista) => this.zonas.set(lista),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las zonas.'),
    });
  }

  cargarMesas(): void {
    this.service.listarMesas().subscribe({
      next: (lista) => this.mesas.set(lista),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las mesas.'),
    });
  }

  crearZona(): void {
    if (this.formZona.invalid) {
      this.formZona.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.service.crearZona(this.formZona.getRawValue()).subscribe({
      next: () => {
        this.formZona.reset();
        this.cargarZonas();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo crear la zona.'),
    });
  }

  alternarEstadoZona(z: Zona): void {
    const estado = z.estado === 'activo' ? 'inactivo' : 'activo';
    this.error.set(null);
    this.service.actualizarZona(z.id, { estado }).subscribe({
      next: () => this.cargarZonas(),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cambiar el estado de la zona.'),
    });
  }

  crearMesa(): void {
    if (this.formMesa.invalid) {
      this.formMesa.markAllAsTouched();
      return;
    }
    const { numero, zonaId } = this.formMesa.getRawValue();
    this.error.set(null);
    this.service.crearMesa({ numero: numero as number, zona_id: zonaId as number }).subscribe({
      next: () => {
        this.formMesa.reset();
        this.cargarMesas();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo crear la mesa.'),
    });
  }
}
