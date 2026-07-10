import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { UsuariosService } from './usuarios.service';
import { EstadoUsuario, Usuario } from '../../core/models/usuario.model';
import { Rol } from '../../core/models/rol.model';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  // HTML plano y sin estilos a propósito: el diseño se define más adelante.
  template: `
    <h2>Usuarios</h2>

    <p *ngIf="error()">{{ error() }}</p>

    <h3>Registrar usuario</h3>
    <form [formGroup]="form" (ngSubmit)="crear()">
      <p>
        <label>Nombre <input formControlName="nombre" /></label>
      </p>
      <p>
        <label>Correo <input type="email" formControlName="correo" /></label>
      </p>
      <p>
        <label>Contraseña <input type="password" formControlName="password" /></label>
      </p>
      <p>
        <label>
          Rol
          <select formControlName="rol">
            <option value="administrador">Administrador</option>
            <option value="garzon">Garzón</option>
            <option value="jefe_cocina">Jefe de cocina</option>
          </select>
        </label>
      </p>
      <p>
        <label>
          Estado
          <select formControlName="estado">
            <option value="activo">Activo</option>
            <option value="inactivo">Inactivo</option>
          </select>
        </label>
      </p>
      <button type="submit" [disabled]="guardando()">Registrar</button>
    </form>

    <h3>Usuarios registrados</h3>
    <p *ngIf="cargando()">Cargando...</p>
    <table *ngIf="!cargando()">
      <thead>
        <tr>
          <th>Nombre</th>
          <th>Correo</th>
          <th>Rol</th>
          <th>Estado</th>
          <th>Acción</th>
        </tr>
      </thead>
      <tbody>
        <tr *ngFor="let u of usuarios()">
          <td>{{ u.nombre }}</td>
          <td>{{ u.correo }}</td>
          <td>{{ u.rol }}</td>
          <td>{{ u.estado }}</td>
          <td>
            <button
              type="button"
              (click)="alternarEstado(u)"
              [disabled]="u.id === idActual && u.estado === 'activo'"
            >
              {{ u.estado === 'activo' ? 'Desactivar' : 'Activar' }}
            </button>
            <span *ngIf="u.id === idActual"> (tu cuenta)</span>
          </td>
        </tr>
        <tr *ngIf="usuarios().length === 0">
          <td colspan="5">No hay usuarios.</td>
        </tr>
      </tbody>
    </table>
  `,
})
export class UsuariosComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly usuariosService = inject(UsuariosService);
  private readonly auth = inject(AuthService);

  // Id del usuario en sesión, para impedir que desactive su propia cuenta.
  readonly idActual = this.auth.usuario()?.id ?? null;

  readonly usuarios = signal<Usuario[]>([]);
  readonly cargando = signal(false);
  readonly guardando = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    correo: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    rol: this.fb.nonNullable.control<Rol>('garzon', [Validators.required]),
    estado: this.fb.nonNullable.control<EstadoUsuario>('activo', [Validators.required]),
  });

  ngOnInit(): void {
    this.cargar();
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
    const estado = u.estado === 'activo' ? 'inactivo' : 'activo';
    this.error.set(null);
    this.usuariosService.actualizar(u.id, { estado }).subscribe({
      next: () => this.cargar(),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cambiar el estado.'),
    });
  }
}
