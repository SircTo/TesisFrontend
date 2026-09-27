import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';
import { rutaInicial } from '../../core/models/rol.model';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="card">
      <div class="brand">
        <span class="mark">JR</span>
        <span class="name">
          Sociedad Juan Martínez de Rozas
          <small>Sistema de gestión</small>
        </span>
      </div>

      <h2>Iniciar sesión</h2>

      <form [formGroup]="form" (ngSubmit)="enviar()">
        <label class="ui-field">
          Correo
          <input class="ui-control" type="email" formControlName="correo" autocomplete="username" />
        </label>
        <label class="ui-field">
          Contraseña o PIN
          <input class="ui-control" type="password" formControlName="password" autocomplete="current-password" />
        </label>

        <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

        <button class="ui-btn ui-btn--primary ui-btn--block" type="submit" [disabled]="cargando()">
          {{ cargando() ? 'Ingresando...' : 'Ingresar' }}
        </button>
      </form>
    </div>
  `,
  styles: [
    `
      :host {
        display: flex;
        min-height: 100vh;
        align-items: center;
        justify-content: center;
        padding: 24px;
      }

      .card {
        width: 100%;
        max-width: 380px;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        padding: 28px;
        box-shadow: var(--shadow-modal);
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 22px;
      }
      .brand .mark {
        width: 40px;
        height: 40px;
        flex: none;
        border-radius: var(--radius-sm);
        background: var(--color-navy);
        color: #fff;
        display: grid;
        place-items: center;
        font-weight: 800;
        letter-spacing: -0.02em;
      }
      .brand .name {
        font-weight: 700;
        font-size: 0.95rem;
        line-height: 1.2;
        color: var(--color-ink);
      }
      .brand .name small {
        display: block;
        font-weight: 500;
        font-size: 0.75rem;
        color: var(--color-muted);
      }

      h2 {
        font-size: 1.3125rem;
        font-weight: 700;
        letter-spacing: -0.015em;
        margin: 0 0 18px;
      }

      form {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
    `,
  ],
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
      this.router.navigate([rutaInicial(this.auth.usuario()?.rol)]);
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
      next: (res) => this.router.navigate([rutaInicial(res.usuario.rol)]),
      error: (err) => {
        this.error.set(err?.error?.message ?? 'No se pudo iniciar sesión.');
        this.cargando.set(false);
      },
    });
  }
}
