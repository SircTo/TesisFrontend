import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  // HTML plano y sin estilos a propósito: el diseño se define más adelante.
  template: `
    <h2>Iniciar sesión</h2>

    <form [formGroup]="form" (ngSubmit)="enviar()">
      <p>
        <label for="correo">Correo</label>
        <input id="correo" type="email" formControlName="correo" autocomplete="username" />
      </p>
      <p>
        <label for="password">Contraseña</label>
        <input id="password" type="password" formControlName="password" autocomplete="current-password" />
      </p>

      <p *ngIf="error()">{{ error() }}</p>

      <button type="submit" [disabled]="cargando()">
        {{ cargando() ? 'Ingresando...' : 'Ingresar' }}
      </button>
    </form>
  `,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  constructor() {
    // Si ya hay sesión, no tiene sentido mostrar el login.
    if (this.auth.autenticado()) {
      this.router.navigate(['/inicio']);
    }
  }

  enviar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.cargando.set(true);
    this.error.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => this.router.navigate(['/inicio']),
      error: (err) => {
        this.error.set(err?.error?.message ?? 'No se pudo iniciar sesión.');
        this.cargando.set(false);
      },
    });
  }
}
