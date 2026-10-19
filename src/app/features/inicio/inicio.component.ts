import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';
import { Rol } from '../../core/models/rol.model';
import { ZonasMesasService } from '../zonas-mesas/zonas-mesas.service';
import { InventarioService } from '../inventario/inventario.service';
import { ReportesService } from '../reportes/reportes.service';
import { ClpPipe } from '../../shared/pipes/clp.pipe';

interface Acceso {
  path: string;
  titulo: string;
  desc: string;
  roles?: Rol[]; // sin roles = visible para todos
}

@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [CommonModule, RouterLink, ClpPipe],
  template: `
    <div class="head">
      <h2>Hola, {{ auth.usuario()?.nombre }}</h2>
      <p class="sub">
        {{ rolLabel() }} · {{ hoyTexto }}
      </p>
    </div>

    <!-- Indicadores -->
    <div class="tiles">
      <div class="tile">
        <span class="t-label">Mesas ocupadas</span>
        <strong class="t-val mono">{{ mesasOcupadas() }}<span class="t-tot">/{{ mesasTotal() }}</span></strong>
      </div>
      <div class="tile">
        <span class="t-label">Por cobrar</span>
        <strong class="t-val mono">{{ mesasPagando() }}</strong>
      </div>
      <div class="tile" *ngIf="auth.tieneRol('administrador')">
        <span class="t-label">Ventas de hoy</span>
        <strong class="t-val mono">{{ ventasHoyMonto() | clp }}</strong>
        <span class="t-sub">{{ ventasHoyN() }} venta(s)</span>
      </div>
      <div class="tile" *ngIf="auth.tieneRol('administrador', 'jefe_cocina')">
        <span class="t-label">Alertas de stock</span>
        <strong class="t-val mono" [class.alerta]="alertas() > 0">{{ alertas() }}</strong>
        <span class="t-sub">pendientes</span>
      </div>
    </div>

    <!-- Accesos rápidos -->
    <h3>Accesos rápidos</h3>
    <div class="accesos">
      <a class="acceso" *ngFor="let a of accesosVisibles()" [routerLink]="a.path">
        <strong>{{ a.titulo }}</strong>
        <span>{{ a.desc }}</span>
      </a>
    </div>
  `,
  styles: [
    `
      .head { margin-bottom: 18px; }
      h2 { font-size: 1.6rem; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
      .sub { margin: 4px 0 0; color: var(--color-muted); font-size: 0.9rem; text-transform: capitalize; }

      // 140px: en un teléfono de 360px caben dos indicadores por fila.
      .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 24px; }
      .tile {
        min-width: 0;
        background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: 14px 16px;
      }
      @media (max-width: 480px) { .tile { padding: 12px; } }
      .t-label { display: block; font-size: 0.78rem; color: var(--color-muted); font-weight: 600; }
      // Montos grandes ($1.234.567) se achican con la pantalla y, si igual no caben, parten línea.
      .t-val { display: block; margin-top: 6px; font-size: clamp(1.15rem, 5vw, 1.6rem); line-height: 1.1; overflow-wrap: anywhere; }
      .t-val .t-tot { font-size: 1rem; color: var(--color-muted); font-weight: 600; }
      .t-val.alerta { color: var(--color-danger-strong); }
      .t-sub { display: block; margin-top: 4px; font-size: 0.75rem; color: var(--color-muted); }
      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }

      h3 { font-size: 1rem; font-weight: 700; margin: 0 0 12px; }
      .accesos { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(210px, 100%), 1fr)); gap: 12px; }
      .acceso {
        display: flex; flex-direction: column; gap: 4px;
        background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md);
        padding: 16px; text-decoration: none; color: inherit;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }
      @media (hover: hover) {
        .acceso:hover { border-color: var(--color-navy); box-shadow: var(--shadow-card, 0 4px 14px rgba(15, 23, 42, 0.08)); }
      }
      .acceso strong { font-size: 0.98rem; font-weight: 700; color: var(--color-navy); }
      .acceso span { font-size: 0.85rem; color: var(--color-muted); }

      @media (prefers-reduced-motion: reduce) { .acceso { transition: none; } }
    `,
  ],
})
export class InicioComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly zonasMesas = inject(ZonasMesasService);
  private readonly inventario = inject(InventarioService);
  private readonly reportes = inject(ReportesService);

  readonly mesasTotal = signal(0);
  readonly mesasOcupadas = signal(0);
  readonly mesasPagando = signal(0);
  readonly ventasHoyMonto = signal(0);
  readonly ventasHoyN = signal(0);
  readonly alertas = signal(0);

  readonly hoyTexto = this.formatearHoy();

  private readonly accesos: Acceso[] = [
    { path: '/mesas', titulo: 'Zonas y mesas', desc: 'Abre mesas y gestiona sus comandas' },
    { path: '/inventario', titulo: 'Inventario', desc: 'Productos, stock y alertas' },
    { path: '/revision-inventario', titulo: 'Revisión de inventario', desc: 'Corrige el stock contado', roles: ['jefe_cocina', 'administrador'] },
    { path: '/ventas', titulo: 'Ventas', desc: 'Historial de ventas y su detalle', roles: ['administrador'] },
    { path: '/reportes', titulo: 'Reportes', desc: 'Ventas, ingresos, stock y más', roles: ['administrador'] },
    { path: '/usuarios', titulo: 'Usuarios', desc: 'Cuentas y roles del personal', roles: ['administrador'] },
    { path: '/tipos-cliente', titulo: 'Tipos de cliente', desc: 'Descuentos por tipo de cliente', roles: ['administrador'] },
  ];

  ngOnInit(): void {
    this.zonasMesas.listarMesas().subscribe({
      next: (mesas) => {
        this.mesasTotal.set(mesas.length);
        this.mesasOcupadas.set(mesas.filter((m) => m.estado === 'ocupada').length);
        this.mesasPagando.set(mesas.filter((m) => m.estado === 'pagando').length);
      },
      error: () => {},
    });

    if (this.auth.tieneRol('administrador')) {
      const hoy = this.claveHoy();
      this.reportes.ingresos({ desde: hoy, hasta: hoy }).subscribe({
        next: (r) => {
          this.ventasHoyMonto.set(r.resumen.ingresos_totales);
          this.ventasHoyN.set(r.resumen.cantidad_ventas);
        },
        error: () => {},
      });
    }

    if (this.auth.tieneRol('administrador', 'jefe_cocina')) {
      this.inventario.listarAvisos('pendiente').subscribe({
        next: (l) => this.alertas.set(l.length),
        error: () => {},
      });
    }
  }

  accesosVisibles(): Acceso[] {
    return this.accesos.filter((a) => !a.roles || this.auth.tieneRol(...a.roles));
  }

  rolLabel(): string {
    const rol = this.auth.usuario()?.rol;
    const etiquetas: Record<Rol, string> = {
      administrador: 'Administrador',
      garzon: 'Garzón',
      jefe_cocina: 'Jefe de cocina',
      cocina: 'Cocina',
      barra: 'Barra',
    };
    return rol ? etiquetas[rol] : '';
  }

  private claveHoy(): string {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  }

  private formatearHoy(): string {
    const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const h = new Date();
    return `${dias[h.getDay()]} ${h.getDate()} de ${meses[h.getMonth()]}`;
  }
}
