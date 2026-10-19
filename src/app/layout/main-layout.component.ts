import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { NgIcon } from '@ng-icons/core';

import { AuthService } from '../core/services/auth.service';
import { CajaService } from '../core/services/caja.service';
import { ToastHostComponent } from '../shared/components/toast-host.component';
import { InventarioService } from '../features/inventario/inventario.service';

const ICONO_STOCK = 'matWarningAmberOutline';
const ICONO_VENCER = 'matScheduleOutline';

interface AvisoInventario {
  icono: string;
  texto: string;
  ruta: string;
  seccion: string;
}

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, NgIcon, ToastHostComponent],
  template: `
    <header class="topbar no-imprimir" data-cabecera-fija>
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
          <span class="who"><span class="who-nombre">{{ u.nombre }}</span> <em>{{ u.rol }}</em></span>
          <button type="button" class="logout" (click)="cerrarSesion()">
            <span class="logout-largo">Cerrar sesión</span><span class="logout-corto">Salir</span>
          </button>
        </div>
      </div>

      <!-- Menú en una sola fila: se desplaza hacia el lado en vez de apilarse -->
      <div class="nav-wrap" [class.fade-izq]="hayMasIzq()" [class.fade-der]="hayMasDer()">
      <nav class="nav" #nav (scroll)="actualizarBordes()" (wheel)="desplazarConRueda($event)">
        <a routerLink="/inicio" routerLinkActive="on">Inicio</a>
        <a routerLink="/mesas" routerLinkActive="on">Zonas y mesas</a>
        <a routerLink="/inventario" routerLinkActive="on">Inventario</a>
        <a routerLink="/materias-primas" routerLinkActive="on">Materias primas</a>
        <a routerLink="/caja" routerLinkActive="on">Caja</a>
        <a *ngIf="auth.tieneRol('jefe_cocina', 'administrador')" routerLink="/cocina">Cocina</a>
        <a *ngIf="auth.tieneRol('jefe_cocina', 'administrador')" routerLink="/barra">Barra</a>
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
      </div>
    </header>

    <p class="ui-alert banner-caja no-imprimir" *ngIf="!caja.abierta()">
      Caja cerrada — ábrela para comenzar a tomar pedidos.
    </p>

    <!-- Avisos de inventario agrupados en un solo bloque (en celular parte plegado) -->
    <section class="ui-alert banner-stock no-imprimir" *ngIf="avisos().length > 0 && !avisosCerrados()">
      <div class="avisos-cab">
        <button
          type="button"
          class="avisos-toggle"
          [attr.aria-expanded]="avisosAbiertos()"
          (click)="avisosAbiertos.set(!avisosAbiertos())"
        >
          <ng-icon name="matWarningAmberOutline" size="20" aria-hidden="true"></ng-icon>
          <strong>{{ avisos().length }} {{ avisos().length === 1 ? 'aviso' : 'avisos' }} de inventario</strong>
          <span class="avisos-ver">{{ avisosAbiertos() ? 'Ocultar' : 'Ver' }}</span>
        </button>
        <button type="button" class="cerrar-alerta" (click)="avisosCerrados.set(true)" aria-label="Cerrar avisos">
          <ng-icon name="matCloseOutline" size="20" aria-hidden="true"></ng-icon>
        </button>
      </div>
      <ul class="avisos-lista" *ngIf="avisosAbiertos()">
        <li *ngFor="let a of avisos()">
          <ng-icon [name]="a.icono" size="18" aria-hidden="true"></ng-icon>
          <span>{{ a.texto }} — <a [routerLink]="a.ruta">revisar en {{ a.seccion }}</a></span>
        </li>
      </ul>
    </section>

    <main class="content">
      <router-outlet></router-outlet>
    </main>

    <app-toast-host class="no-imprimir"></app-toast-host>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100vh;
        min-height: 100dvh;
      }

      .topbar {
        position: sticky;
        top: 0;
        // Sobre los paneles desplegables (z-index 40) al hacer scroll.
        z-index: 45;
        background: var(--color-navy);
        color: #fff;
        box-shadow: 0 1px 0 var(--color-navy-strong), 0 6px 16px rgba(15, 23, 42, 0.12);
      }

      // Alto fijo: el encabezado no crece aunque falte espacio.
      .bar {
        max-width: 1120px;
        margin: 0 auto;
        padding: 0 20px;
        display: flex;
        align-items: center;
        gap: 16px;
        height: 56px;
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 12px;
        text-decoration: none;
        color: #fff;
        flex: none;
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
        min-width: 0;
      }
      .who {
        font-size: 0.85rem;
        color: rgba(255, 255, 255, 0.82);
        white-space: nowrap;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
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
        flex: none;
        white-space: nowrap;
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

      .nav-wrap {
        position: relative;
        max-width: 1120px;
        margin: 0 auto;
      }
      // Degradados en los bordes cuando quedan enlaces fuera de la vista.
      .nav-wrap::before,
      .nav-wrap::after {
        content: '';
        position: absolute;
        top: 0;
        bottom: 0;
        width: 32px;
        pointer-events: none;
        opacity: 0;
        transition: opacity 0.15s ease;
      }
      .nav-wrap::before {
        left: 0;
        background: linear-gradient(to right, var(--color-navy), transparent);
      }
      .nav-wrap::after {
        right: 0;
        background: linear-gradient(to left, var(--color-navy), transparent);
      }
      .nav-wrap.fade-izq::before,
      .nav-wrap.fade-der::after {
        opacity: 1;
      }

      // Una sola fila de alto fijo que se desplaza hacia el lado.
      .nav {
        position: relative; // referencia de offsetLeft de los enlaces
        height: 46px;
        padding: 0 12px;
        display: flex;
        flex-wrap: nowrap;
        gap: 2px;
        overflow-x: auto;
        overflow-y: hidden;
      }
      // Barra delgada sin flechas (Chrome/Edge/Safari). Las propiedades estándar
      // anulan estos estilos en Chrome, por eso van solo para Firefox.
      .nav::-webkit-scrollbar {
        height: 4px;
      }
      .nav::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.28);
        border-radius: 999px;
      }
      .nav::-webkit-scrollbar-button {
        display: none;
      }
      @supports not selector(::-webkit-scrollbar) {
        .nav {
          scrollbar-width: thin;
          scrollbar-color: rgba(255, 255, 255, 0.28) transparent;
        }
      }
      // En pantallas táctiles se desliza con el dedo: sin barra visible.
      @media (hover: none) {
        .nav {
          scrollbar-width: none;
        }
        .nav::-webkit-scrollbar {
          display: none;
        }
      }
      .nav a {
        flex: none;
        display: inline-flex;
        align-items: center;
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
        flex: none;
        white-space: nowrap;
      }
      .caja-badge.ui-badge--muted {
        background: rgba(255, 255, 255, 0.1);
        color: rgba(255, 255, 255, 0.7);
      }
      // Avisos alineados con el contenido (mismo ancho que .content sin su padding).
      .banner-caja,
      .banner-stock {
        width: calc(100% - 40px);
        max-width: 1080px;
        margin: 10px auto 0;
      }
      .banner-stock {
        padding-top: 4px;
        padding-bottom: 4px;
      }
      .banner-stock a {
        color: inherit;
        font-weight: 600;
      }
      .avisos-cab {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .avisos-toggle {
        flex: 1 1 auto;
        min-width: 0;
        min-height: 40px;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        text-align: left;
        cursor: pointer;
      }
      .avisos-ver {
        font-size: 0.8rem;
        font-weight: 600;
        text-decoration: underline;
      }
      .avisos-lista {
        list-style: none;
        margin: 0 0 6px;
        padding: 0;
      }
      .avisos-lista li {
        display: flex;
        align-items: flex-start;
        gap: 8px;
      }
      .avisos-lista li ng-icon {
        flex: none;
        margin-top: 2px;
      }
      .avisos-lista li + li {
        margin-top: 6px;
      }
      .cerrar-alerta {
        flex: none;
        width: 40px;
        height: 40px;
        display: grid;
        place-items: center;
        border: 0;
        border-radius: var(--radius-sm);
        background: none;
        font-size: 1.3rem;
        line-height: 1;
        cursor: pointer;
        color: inherit;
      }

      .logout-corto {
        display: none;
      }
      @media (max-width: 560px) {
        .bar {
          padding: 0 12px;
          gap: 10px;
        }
        .brand-name,
        .who-nombre {
          display: none;
        }
        .session {
          gap: 8px;
        }
        .logout {
          padding: 0 10px;
        }
      }
      @media (max-width: 480px) {
        // Cabecera más baja en celular para dejar más pantalla al contenido.
        .bar {
          height: 50px;
        }
        .nav {
          height: 42px;
        }
        .content {
          padding: 12px;
        }
        .banner-caja,
        .banner-stock {
          width: calc(100% - 24px);
        }
      }
      @media (max-width: 400px) {
        .logout-largo {
          display: none;
        }
        .logout-corto {
          display: inline;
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
export class MainLayoutComponent implements OnInit, AfterViewInit {
  readonly auth = inject(AuthService);
  readonly caja = inject(CajaService);
  private readonly inventario = inject(InventarioService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  // Menú desplazable: indica si quedan enlaces ocultos a cada lado.
  @ViewChild('nav') private nav?: ElementRef<HTMLElement>;
  readonly hayMasIzq = signal(false);
  readonly hayMasDer = signal(false);

  // Avisos de stock bajo: se piden una sola vez al cargar el layout (equivale
  // a "al iniciar sesión"), no se vuelven a pedir por navegación interna.
  readonly avisosProductos = signal(0);
  readonly avisosMateriaPrima = signal(0);
  readonly productosPorVencer = signal(0);
  readonly materiasPrimasPorVencer = signal(0);

  readonly avisos = computed<AvisoInventario[]>(() =>
    [
      { n: this.avisosProductos(), icono: ICONO_STOCK, texto: 'producto(s) con stock bajo', ruta: '/inventario', seccion: 'Inventario' },
      { n: this.avisosMateriaPrima(), icono: ICONO_STOCK, texto: 'materia(s) prima(s) con stock bajo', ruta: '/materias-primas', seccion: 'Materias primas' },
      { n: this.productosPorVencer(), icono: ICONO_VENCER, texto: 'producto(s) por vencer/vencido(s)', ruta: '/inventario', seccion: 'Inventario' },
      { n: this.materiasPrimasPorVencer(), icono: ICONO_VENCER, texto: 'materia(s) prima(s) por vencer/vencida(s)', ruta: '/materias-primas', seccion: 'Materias primas' },
    ]
      .filter((a) => a.n > 0)
      .map((a) => ({ icono: a.icono, texto: `${a.n} ${a.texto}`, ruta: a.ruta, seccion: a.seccion }))
  );
  readonly avisosCerrados = signal(false);
  // En celular parten plegados para no empujar el contenido fuera de la pantalla.
  readonly avisosAbiertos = signal(typeof matchMedia === 'function' && matchMedia('(min-width: 761px)').matches);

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

  ngAfterViewInit(): void {
    // Tras cada navegación, llevar a la vista el enlace de la sección actual.
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => setTimeout(() => this.mostrarEnlaceActivo()));
    setTimeout(() => this.mostrarEnlaceActivo());
  }

  @HostListener('window:resize')
  actualizarBordes(): void {
    const el = this.nav?.nativeElement;
    if (!el) return;
    this.hayMasIzq.set(el.scrollLeft > 1);
    this.hayMasDer.set(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }

  // Con mouse, la rueda vertical desplaza el menú hacia el lado.
  desplazarConRueda(ev: WheelEvent): void {
    const el = this.nav?.nativeElement;
    if (!el || el.scrollWidth <= el.clientWidth || Math.abs(ev.deltaY) <= Math.abs(ev.deltaX)) return;
    ev.preventDefault();
    el.scrollLeft += ev.deltaY;
  }

  private mostrarEnlaceActivo(): void {
    const el = this.nav?.nativeElement;
    const activo = el?.querySelector<HTMLElement>('a.on');
    if (el && activo) {
      // Solo desplazamiento horizontal dentro del menú (sin mover la página).
      const izq = activo.offsetLeft;
      if (izq < el.scrollLeft || izq + activo.offsetWidth > el.scrollLeft + el.clientWidth) {
        el.scrollLeft = izq - (el.clientWidth - activo.offsetWidth) / 2;
      }
    }
    this.actualizarBordes();
  }

  cerrarSesion(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
