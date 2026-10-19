import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { UsuariosService } from './usuarios.service';
import { EstadoUsuario, Usuario } from '../../core/models/usuario.model';
import { Rol, esRolEstacion } from '../../core/models/rol.model';
import { AuthService } from '../../core/services/auth.service';
import { EstadoToggleComponent } from '../../shared/components/estado-toggle.component';
import { SelectComponent, SelectOption } from '../../shared/components/select.component';
import { ToastService } from '../../shared/services/toast.service';

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, EstadoToggleComponent, SelectComponent],
  template: `
    <div class="head">
      <h2>Usuarios</h2>
      <p class="sub">Registra y administra las cuentas del personal.</p>
    </div>

    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

    <div class="grid">
      <!-- Registrar usuario -->
      <section class="ui-card">
        <h3>Registrar usuario</h3>
        <form [formGroup]="form" (ngSubmit)="crear()">
          <label class="ui-field">
            Nombre
            <input class="ui-control" formControlName="nombre" autocomplete="off" />
          </label>
          <label class="ui-field">
            Correo
            <input class="ui-control" type="email" formControlName="correo" autocomplete="off" />
          </label>
          <label class="ui-field">
            {{ esEstacion() ? 'PIN (4 a 6 dígitos)' : 'Contraseña' }}
            <input class="ui-control" type="password" formControlName="password" autocomplete="new-password" [attr.inputmode]="esEstacion() ? 'numeric' : null" />
          </label>
          <label class="ui-field">
            Rol
            <app-select [options]="rolOptions" formControlName="rol"></app-select>
          </label>
          <label class="ui-field">
            Estado
            <app-select [options]="estadoOptions" formControlName="estado"></app-select>
          </label>
          <button class="ui-btn ui-btn--primary ui-btn--block" type="submit" [disabled]="guardando()">
            {{ guardando() ? 'Registrando…' : 'Registrar' }}
          </button>
        </form>
      </section>

      <!-- Usuarios registrados -->
      <section class="ui-card">
        <h3>Usuarios registrados</h3>
        <p class="muted" *ngIf="cargando()">Cargando…</p>
        <table class="ui-table ui-table--cards" *ngIf="!cargando()">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Correo</th>
              <th>Rol</th>
              <th>Estado</th>
              <th class="ta-right">Activo</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let u of usuarios()">
              <td data-label="Nombre">
                <span>
                  {{ u.nombre }}
                  <span class="cuenta" *ngIf="u.id === idActual">tu cuenta</span>
                </span>
              </td>
              <td data-label="Correo" class="break">{{ u.correo }}</td>
              <td data-label="Rol">{{ rolLabel(u.rol) }}</td>
              <td data-label="Estado">
                <span class="ui-badge" [ngClass]="u.estado === 'activo' ? '' : 'ui-badge--muted'">
                  {{ u.estado }}
                </span>
              </td>
              <td data-label="Activo" class="ta-right">
                <app-estado-toggle
                  [activo]="u.estado === 'activo'"
                  [disabled]="(u.id === idActual && u.estado === 'activo') || alternandoId() === u.id"
                  (toggle)="alternarEstado(u)"
                ></app-estado-toggle>
              </td>
            </tr>
            <tr *ngIf="usuarios().length === 0">
              <td colspan="5" class="muted ui-cell-full">No hay usuarios.</td>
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
      .cuenta {
        display: inline-block; margin-left: 6px; padding: 1px 8px;
        font-size: 0.7rem; font-weight: 600; color: var(--color-muted);
        background: var(--color-canvas); border-radius: 999px; vertical-align: middle;
      }
      .ta-right { text-align: right; }
      .break { overflow-wrap: anywhere; }
    `,
  ],
})
export class UsuariosComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly usuariosService = inject(UsuariosService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  // Id del usuario en sesión, para impedir que desactive su propia cuenta.
  readonly idActual = this.auth.usuario()?.id ?? null;

  readonly usuarios = signal<Usuario[]>([]);
  readonly cargando = signal(false);
  readonly guardando = signal(false);
  readonly error = signal<string | null>(null);
  readonly alternandoId = signal<number | null>(null);

  readonly rolOptions: SelectOption[] = [
    { value: 'administrador', label: 'Administrador' },
    { value: 'garzon', label: 'Garzón' },
    { value: 'jefe_cocina', label: 'Jefe de cocina' },
    { value: 'cocina', label: 'Cocina (pantalla)' },
    { value: 'barra', label: 'Barra (pantalla)' },
  ];
  readonly estadoOptions: SelectOption[] = [
    { value: 'activo', label: 'Activo' },
    { value: 'inactivo', label: 'Inactivo' },
  ];

  readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    correo: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    rol: this.fb.nonNullable.control<Rol>('garzon', [Validators.required]),
    estado: this.fb.nonNullable.control<EstadoUsuario>('activo', [Validators.required]),
  });

  ngOnInit(): void {
    // Los usuarios de estación usan un PIN numérico; el resto, contraseña de 6+.
    this.form.controls.rol.valueChanges.subscribe((rol) => this.ajustarValidadorPassword(rol));
    this.cargar();
  }

  rolLabel(rol: Rol): string {
    const etiquetas: Record<Rol, string> = {
      administrador: 'Administrador',
      garzon: 'Garzón',
      jefe_cocina: 'Jefe de cocina',
      cocina: 'Cocina',
      barra: 'Barra',
    };
    return etiquetas[rol] ?? rol;
  }

  esEstacion(): boolean {
    return esRolEstacion(this.form.controls.rol.value);
  }

  private ajustarValidadorPassword(rol: Rol): void {
    const control = this.form.controls.password;
    control.setValidators(
      esRolEstacion(rol) ? [Validators.required, Validators.pattern(/^\d{4,6}$/)] : [Validators.required, Validators.minLength(6)]
    );
    control.updateValueAndValidity();
  }

  cargar(): void {
    this.cargando.set(true);
    this.usuariosService.listar().subscribe({
      next: (lista) => {
        this.usuarios.set(lista);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'No se pudieron cargar los usuarios.');
        this.cargando.set(false);
      },
    });
  }

  crear(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.error.set(null);
    this.usuariosService.crear(this.form.getRawValue()).subscribe({
      next: () => {
        this.guardando.set(false);
        this.form.reset({ rol: 'garzon', estado: 'activo' });
        this.cargar();
        this.toast.exito('Usuario registrado.');
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'No se pudo registrar el usuario.');
        this.guardando.set(false);
      },
    });
  }

  alternarEstado(u: Usuario): void {
    if (u.id === this.idActual && u.estado === 'activo') {
      this.error.set('No puedes desactivar tu propia cuenta.');
      return;
    }
    if (this.alternandoId() !== null) return;
    const estado = u.estado === 'activo' ? 'inactivo' : 'activo';
    this.error.set(null);
    this.alternandoId.set(u.id);
    this.usuariosService.actualizar(u.id, { estado }).subscribe({
      next: () => {
        this.alternandoId.set(null);
        this.cargar();
        this.toast.exito(estado === 'activo' ? 'Usuario activado.' : 'Usuario desactivado.');
      },
      error: (err) => {
        this.alternandoId.set(null);
        this.error.set(err?.error?.message ?? 'No se pudo cambiar el estado.');
      },
    });
  }
}
