import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AuthService } from '../core/services/auth.service';
import { CajaService } from '../core/services/caja.service';
import { ToastHostComponent } from '../shared/components/toast-host.component';
import { InventarioService } from '../features/inventario/inventario.service';



@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, ToastHostComponent],
  template: `
    <header class="topbar no-imprimir">
      <div class="bar">
        <a class="brand" routerLink="/inicio">
          <span class="brand-logo">
            <img src="assets/LogoSJMR.png" alt="Sociedad Juan Martínez de Rozas" />
          </span>
          <span class="brand-name">Sociedad Juan Martínez de Rozas</span>
        </a>

        <div class="session" *ngIf="auth.usuario() as u">
          <span class="ui-badge caja-badge" [class.ui-badge--muted]="!caja.abierta()">
            Caja {{ caja.abierta() ? 'abierta' : 'cerrada' }}
          </span>
          <span class="who">{{ u.nombre }} <em>{{ u.rol }}</em></span>
          <button type="button" class="logout" (click)="cerrarSesion()">Cerrar sesión</button>
        </div>
      </div>

      <nav class="nav">
        <a routerLink="/inicio" routerLinkActive="on">Inicio</a>
        <a routerLink="/mesas" routerLinkActive="on">Zonas y mesas</a>
        <a routerLink="/inventario" routerLinkActive="on">Inventario</a>
        <a routerLink="/materias-primas" routerLinkActive="on">Materias primas</a>
        <a routerLink="/caja" routerLinkActive="on">Caja</a>
        <a *ngIf="auth.tieneRol('jefe_cocina', 'administrador')" routerLink="/revision-inventario" routerLinkActive="on">
          Revisión de inventario
        </a>
        <a *ngIf="auth.tieneRol('jefe_cocina', 'administrador')" routerLink="/revision-materias-primas" routerLinkActive="on">
          Revisión de materias primas
        </a>
        <a *ngIf="auth.tieneRol('administrador')" routerLink="/ventas" routerLinkActive="on">Ventas</a>
        <a *ngIf="auth.tieneRol('administrador')" routerLink="/reportes" routerLinkActive="on">Reportes</a>
        <a *ngIf="auth.tieneRol('administrador')" routerLink="/usuarios" routerLinkActive="on">Usuarios</a>
        <a *ngIf="auth.tieneRol('administrador')" routerLink="/tipos-cliente" routerLinkActive="on">Tipos de cliente</a>
      </nav>
    </header>

    <p class="ui-alert banner-caja no-imprimir" *ngIf="!caja.abierta()">
      Caja cerrada — ábrela para comenzar a tomar pedidos.
    </p>

    <p class="ui-alert banner-stock no-imprimir" *ngIf="avisosProductos() > 0 && !avisoProductosCerrado()">
      <span>⚠ {{ avisosProductos() }} producto(s) con stock bajo — <a routerLink="/inventario">revisar en Inventario</a></span>
      <button type="button" class="cerrar-alerta" (click)="avisoProductosCerrado.set(true)" aria-label="Cerrar aviso">×</button>
    </p>
    <p class="ui-alert banner-stock no-imprimir" *ngIf="avisosMateriaPrima() > 0 && !avisoMateriaPrimaCerrado()">
      <span>⚠ {{ avisosMateriaPrima() }} materia(s) prima(s) con stock bajo — <a routerLink="/materias-primas">revisar en Materias primas</a></span>
      <button type="button" class="cerrar-alerta" (click)="avisoMateriaPrimaCerrado.set(true)" aria-label="Cerrar aviso">×</button>
    </p>
    <p class="ui-alert banner-stock no-imprimir" *ngIf="productosPorVencer() > 0 && !avisoProductosVencerCerrado()">
      <span>⏰ {{ productosPorVencer() }} producto(s) por vencer/vencido(s) — <a routerLink="/inventario">revisar en Inventario</a></span>
      <button type="button" class="cerrar-alerta" (click)="avisoProductosVencerCerrado.set(true)" aria-label="Cerrar aviso">×</button>
    </p>
    <p class="ui-alert banner-stock no-imprimir" *ngIf="materiasPrimasPorVencer() > 0 && !avisoMateriaPrimaVencerCerrado()">
      <span>⏰ {{ materiasPrimasPorVencer() }} materia(s) prima(s) por vencer/vencida(s) — <a routerLink="/materias-primas">revisar en Materias primas</a></span>
      <button type="button" class="cerrar-alerta" (click)="avisoMateriaPrimaVencerCerrado.set(true)" aria-label="Cerrar aviso">×</button>
    </p>

    <main class="content">
      <router-outlet></router-outlet>
    </main>

    <app-toast-host></app-toast-host>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100vh;
      }

      .topbar {
        position: sticky;
        top: 0;
        z-index: 30;
        background: var(--color-navy);
        color: #fff;
        box-shadow: 0 1px 0 var(--color-navy-strong), 0 6px 16px rgba(15, 23, 42, 0.12);
      }

      .bar {
        max-width: 1120px;
        margin: 0 auto;
        padding: 10px 20px;
        display: flex;
        align-items: center;
        gap: 16px;
        min-height: 60px;
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 12px;
        text-decoration: none;
        color: #fff;
      }
      .brand-logo {
        display: grid;
        place-items: center;
        background: #fff;
        border-radius: var(--radius-sm);
        padding: 4px 6px;
        flex: none;
      }
      .brand-logo img {
        height: 30px;
        width: auto;
        display: block;
      }
      .brand-name {
        font-weight: 700;
        font-size: 0.95rem;
        letter-spacing: -0.01em;
      }

      .session {
        margin-left: auto;
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .who {
        font-size: 0.85rem;
        color: rgba(255, 255, 255, 0.82);
        white-space: nowrap;
      }
      .who em {
        font-style: normal;
        font-family: var(--font-mono);
        font-size: 0.72rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: rgba(255, 255, 255, 0.62);
        margin-left: 4px;
      }
      .logout {
        min-height: 40px;
        padding: 0 14px;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.3);
        background: transparent;
        color: #fff;
        font-weight: 600;
        font-size: 0.85rem;
        cursor: pointer;
      }
      .logout:hover {
        background: rgba(255, 255, 255, 0.1);
      }

      .nav {
        max-width: 1120px;
        margin: 0 auto;
        padding: 0 12px;
        display: flex;
        flex-wrap: wrap;
        gap: 2px;
        overflow-x: auto;
        scrollbar-width: none;
      }
      .nav::-webkit-scrollbar {
        display: none;
      }
      .nav a {
        display: inline-flex;
        align-items: center;
        min-height: 46px;
        padding: 0 14px;
        color: rgba(255, 255, 255, 0.74);
        text-decoration: none;
        font-size: 0.9rem;
        font-weight: 500;
        white-space: nowrap;
        border-bottom: 2px solid transparent;
      }
      .nav a:hover {
        color: #fff;
      }
      .nav a.on {
        color: #fff;
        font-weight: 600;
        border-bottom-color: #fff;
      }

      .content {
        max-width: 1120px;
        margin: 0 auto;
        padding: 20px;
      }

      .caja-badge {
        background: rgba(255, 255, 255, 0.18);
        color: #fff;
      }
      .caja-badge.ui-badge--muted {
        background: rgba(255, 255, 255, 0.1);
        color: rgba(255, 255, 255, 0.7);
      }
      .banner-caja {
        max-width: 1120px;
        margin: 10px auto 0;
      }
      .banner-stock {
        max-width: 1120px;
        margin: 10px auto 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .banner-stock a {
        color: inherit;
        font-weight: 600;
      }
      .cerrar-alerta {
        border: 0;
        background: none;
        font-size: 1.2rem;
        line-height: 1;
        cursor: pointer;
        color: inherit;
        padding: 0 4px;
        flex: none;
      }

      @media (max-width: 560px) {
        .brand-name {
          display: none;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        * {
          transition: none !important;
        }
      }
    `,
  ],
})
export class MainLayoutComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly caja = inject(CajaService);
  private readonly inventario = inject(InventarioService);
  private readonly router = inject(Router);

  // Avisos de stock bajo: se piden una sola vez al cargar el layout (equivale
  // a "al iniciar sesión"), no se vuelven a pedir por navegación interna.
  readonly avisosProductos = signal(0);
  readonly avisosMateriaPrima = signal(0);
  readonly avisoProductosCerrado = signal(false);
  readonly avisoMateriaPrimaCerrado = signal(false);

  readonly productosPorVencer = signal(0);
  readonly materiasPrimasPorVencer = signal(0);
  readonly avisoProductosVencerCerrado = signal(false);
  readonly avisoMateriaPrimaVencerCerrado = signal(false);

  ngOnInit(): void {
    this.caja.refrescar().subscribe({ error: () => {} });

    if (this.auth.tieneRol('administrador', 'jefe_cocina')) {
      this.inventario.listarAvisos('pendiente').subscribe({
        next: (lista) => this.avisosProductos.set(lista.length),
        error: () => {},
      });
      this.inventario.listarAvisosMateriaPrima('pendiente').subscribe({
        next: (lista) => this.avisosMateriaPrima.set(lista.length),
        error: () => {},
      });
      this.inventario.listarProductosPorVencer().subscribe({
        next: (lista) => this.productosPorVencer.set(lista.length),
        error: () => {},
      });
      this.inventario.listarMateriasPrimasPorVencer().subscribe({
        next: (lista) => this.materiasPrimasPorVencer.set(lista.length),
        error: () => {},
      });
    }
  }

  cerrarSesion(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
