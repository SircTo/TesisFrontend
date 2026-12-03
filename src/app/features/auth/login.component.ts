import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';

import { AuthService } from '../../core/services/auth.service';
import { rutaInicial } from '../../core/models/rol.model';

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** Saludo según la hora: de 5 a 11 días, de 12 a 19 tardes, el resto noches. */
export function saludoSegunHora(hora: number): string {
  if (hora >= 5 && hora < 12) return 'Buenos días';
  if (hora >= 12 && hora < 20) return 'Buenas tardes';
  return 'Buenas noches';
}

/** Fecha corta para la portada, p. ej. "Domingo 19 de octubre". */
export function fechaPortada(d: Date): string {
  const texto = `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, NgIcon],
  template: `
    <div class="login">
      <!-- Portada: logo, saludo y fecha -->
      <section class="portada">
        <img class="logo" src="assets/LogoSJMR.png" alt="Sociedad Juan Martínez de Rozas" />
        <div class="saludo">
          <h1>{{ saludo() }}<em>.</em></h1>
          <p>{{ fecha() }}</p>
        </div>
        <span class="pie">Sociedad Juan Martínez de Rozas · Sistema de gestión</span>
      </section>

      <!-- Acceso -->
      <form class="acceso" [formGroup]="form" (ngSubmit)="enviar()" [class.sacudir]="sacudir()" (animationend)="sacudir.set(false)">
        <h2 class="titulo">Ingresa a tu cuenta</h2>

        <p class="ui-alert error" *ngIf="error()" role="alert">
          <ng-icon name="matErrorOutlineOutline" size="20" aria-hidden="true"></ng-icon>
          <span>{{ error() }}</span>
        </p>

        <label class="ui-field">
          Correo
          <input
            class="ui-control"
            type="email"
            inputmode="email"
            formControlName="correo"
            autocomplete="username"
            placeholder="nombre@correo.cl"
          />
          <small class="aviso" *ngIf="invalido('correo')">Ingresa un correo válido.</small>
        </label>

        <label class="ui-field">
          Contraseña o PIN
          <span class="clave">
            <input
              class="ui-control"
              [type]="verClave() ? 'text' : 'password'"
              formControlName="password"
              autocomplete="current-password"
            />
            <button
              type="button"
              class="ojo"
              [attr.aria-label]="verClave() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
              [attr.aria-pressed]="verClave()"
              (click)="verClave.set(!verClave())"
            >
              <ng-icon [name]="verClave() ? 'matVisibilityOffOutline' : 'matVisibilityOutline'" size="22" aria-hidden="true"></ng-icon>
            </button>
          </span>
          <small class="aviso" *ngIf="invalido('password')">Ingresa tu contraseña o PIN.</small>
        </label>

        <button class="entrar" type="submit" [disabled]="cargando()">
          {{ cargando() ? 'Ingresando…' : 'Entrar' }}
        </button>
      </form>
    </div>
  `,
  styles: [
    `
      :host { display: block; min-height: 100vh; min-height: 100dvh; background: var(--color-canvas); }
      .login { min-height: 100vh; min-height: 100dvh; display: grid; grid-template-columns: 1fr 1fr; }

      // ---------- Portada (panel oscuro) ----------
      // Logo arriba y el saludo justo debajo (queda hacia el centro del panel);
      // el pie va abajo, fuera del flujo.
      .portada {
        position: relative;
        display: flex; flex-direction: column; justify-content: flex-start; gap: 56px;
        min-width: 0; padding: 48px 48px 88px;
        background: var(--color-ink); color: #fff;
      }
      .logo { align-self: center; display: block; width: auto; height: auto; max-width: min(280px, 100%); max-height: 260px; object-fit: contain; }
      .saludo h1 {
        margin: 0; font-family: var(--font-cond); font-size: 76px; font-weight: 800;
        line-height: 0.95; letter-spacing: 0.01em; text-transform: uppercase;
      }
      .saludo h1 em { font-style: normal; color: #6f9bd1; }
      .saludo p { margin: 14px 0 0; font-size: 18px; opacity: 0.65; }
      .pie { position: absolute; left: 48px; bottom: 40px; font-size: 0.85rem; opacity: 0.5; }

      // ---------- Acceso ----------
      .acceso {
        display: flex; flex-direction: column; justify-content: center; gap: 16px;
        width: 100%; max-width: 420px; margin: 0 auto; padding: 32px;
      }
      .titulo {
        margin: 0 0 6px; text-align: center;
        font-family: var(--font-cond); font-size: 22px; font-weight: 700;
        letter-spacing: 0.12em; text-transform: uppercase; color: var(--color-ink-2);
      }
      .ui-control { width: 100%; min-height: 52px; }
      .clave { position: relative; display: block; }
      .clave .ui-control { padding-right: 52px; }
      .ojo {
        position: absolute; top: 50%; right: 4px; transform: translateY(-50%);
        width: 44px; height: 44px; display: grid; place-items: center;
        border: 0; border-radius: var(--radius-sm); background: none; color: var(--color-muted); cursor: pointer;
      }
      .ojo:focus-visible { outline: 3px solid rgba(29, 53, 87, 0.35); }
      .aviso { font-weight: 500; font-size: 0.78rem; color: var(--color-danger-strong); }
      .error { display: flex; align-items: center; gap: 8px; margin: 0; }
      .error ng-icon { flex: none; }

      .entrar {
        min-height: 56px; margin-top: 6px; border: 0; border-radius: var(--radius-sm);
        background: var(--color-navy); color: #fff; cursor: pointer;
        font-family: var(--font-cond); font-size: 22px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;
      }
      .entrar:disabled { opacity: 0.6; cursor: default; }
      .entrar:focus-visible { outline: 3px solid rgba(29, 53, 87, 0.35); outline-offset: 2px; }
      @media (hover: hover) {
        .entrar:hover:not(:disabled) { background: var(--color-navy-strong); }
        .ojo:hover { color: var(--color-ink); }
      }

      .sacudir { animation: sacudir 0.3s cubic-bezier(0.36, 0.07, 0.19, 0.97) both; }
      @keyframes sacudir {
        20%, 60% { transform: translateX(-4px); }
        40%, 80% { transform: translateX(4px); }
      }

      // ---------- Vertical (tablet y celular): franja compacta arriba ----------
      // El acceso ocupa todo el alto restante: campos, botón y espacios crecen con la
      // altura de la pantalla (unidades dvh) para no dejar blanco vacío bajo "Entrar".
      @media (orientation: portrait), (max-width: 760px) {
        .login { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
        .portada { flex-direction: row; align-items: center; gap: 24px; padding: 24px 32px; }
        .logo { max-width: 140px; max-height: 120px; }
        .saludo { flex: 1 1 auto; min-width: 0; }
        .saludo h1 { font-size: 48px; }
        .pie { display: none; }
        .acceso {
          max-width: 480px;
          gap: clamp(14px, 3.2dvh, 30px);
          padding: clamp(24px, 5dvh, 56px) 32px calc(clamp(24px, 5dvh, 56px) + env(safe-area-inset-bottom));
        }
        .titulo { margin-bottom: clamp(4px, 1.5dvh, 16px); font-size: clamp(18px, 2.8dvh, 26px); }
        .ui-field { font-size: 0.9rem; gap: 8px; }
        .ui-control { min-height: clamp(52px, 7.5dvh, 68px); font-size: 1.05rem; }
        .entrar { min-height: clamp(56px, 8dvh, 72px); margin-top: clamp(6px, 1.5dvh, 16px); font-size: clamp(22px, 3dvh, 28px); }
      }

      // ---------- Celular vertical: franja apilada y centrada ----------
      @media (max-width: 599px) {
        .portada { flex-direction: column; gap: 10px; padding: 20px 16px; text-align: center; }
        .logo { max-width: 96px; max-height: 84px; }
        .saludo h1 { font-size: 34px; }
        .saludo p { margin-top: 6px; font-size: 15px; }
        .acceso { padding-left: 16px; padding-right: 16px; }
      }

      // Celular vertical bajo (ej. 320×568): franja más compacta
      @media (max-width: 599px) and (max-height: 680px) {
        .portada { gap: 6px; padding: 12px 16px; }
        .logo { max-height: 56px; }
        .saludo h1 { font-size: 28px; }
        .saludo p { margin-top: 2px; font-size: 13px; }
      }

      // Celular horizontal: poco alto, se mantienen las dos columnas compactas
      @media (orientation: landscape) and (max-height: 520px) {
        .login { grid-template-columns: 1fr 1fr; grid-template-rows: none; }
        .portada { flex-direction: column; align-items: stretch; padding: 16px 24px; gap: 10px; }
        .logo { max-height: 72px; }
        .saludo h1 { font-size: 36px; }
        .saludo p { margin-top: 6px; font-size: 15px; }
        .pie { display: none; }
        .acceso { justify-content: center; padding: 12px 24px; gap: 10px; }
        .titulo { font-size: 16px; }
        .entrar { min-height: 48px; }
      }

      @media (prefers-reduced-motion: reduce) {
        .sacudir { animation: none; }
      }
    `,
  ],
})
export class LoginComponent implements OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly verClave = signal(false);
  readonly sacudir = signal(false);

  // Se actualiza cada minuto: en un equipo que queda con el login abierto,
  // el saludo y la fecha cambian solos.
  private readonly ahora = signal(new Date());
  private readonly reloj = setInterval(() => this.ahora.set(new Date()), 60_000);
  readonly saludo = computed(() => saludoSegunHora(this.ahora().getHours()));
  readonly fecha = computed(() => fechaPortada(this.ahora()));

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

  ngOnDestroy(): void {
    clearInterval(this.reloj);
  }

  invalido(campo: 'correo' | 'password'): boolean {
    const c = this.form.controls[campo];
    return c.invalid && c.touched;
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
        this.sacudir.set(true);
        // Seguridad: no dejar la clave fallida escrita.
        this.form.controls.password.reset();
      },
    });
  }
}
