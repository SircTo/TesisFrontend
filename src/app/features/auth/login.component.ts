import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';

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
        <div class="field">
          <label for="correo">Correo</label>
          <input id="correo" type="email" formControlName="correo" autocomplete="username" />
        </div>
        <div class="field">
          <label for="password">Contraseña</label>
          <input id="password" type="password" formControlName="password" autocomplete="current-password" />
        </div>

        <p class="error" *ngIf="error()">{{ error() }}</p>

        <button class="btn" type="submit" [disabled]="cargando()">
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

      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-bottom: 14px;
      }
      .field label {
        font-size: 0.8125rem;
        font-weight: 600;
        color: var(--color-ink-2);
      }
      .field input {
        min-height: 46px;
        padding: 0 12px;
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        font: inherit;
        color: var(--color-ink);
        background: var(--color-surface);
      }
      .field input:focus {
        outline: none;
        border-color: var(--color-navy);
        box-shadow: 0 0 0 3px rgba(29, 53, 87, 0.15);
      }

      .error {
        background: var(--color-danger-bg);
        color: var(--color-danger-strong);
        border: 1px solid #f5c2c2;
        border-radius: var(--radius-sm);
        padding: 9px 12px;
        font-size: 0.875rem;
        margin: 0 0 14px;
      }

      .btn {
        width: 100%;
        min-height: var(--tap-target);
        border: 0;
        border-radius: 10px;
        background: var(--color-navy);
        color: #fff;
        font: inherit;
        font-weight: 600;
        font-size: 1rem;
        cursor: pointer;
      }
      .btn:hover:not(:disabled) {
        background: var(--color-navy-strong);
      }
      .btn:disabled {
        opacity: 0.6;
        cursor: default;
      }
      .btn:focus-visible {
        outline: 3px solid rgba(29, 53, 87, 0.35);
        outline-offset: 2px;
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
