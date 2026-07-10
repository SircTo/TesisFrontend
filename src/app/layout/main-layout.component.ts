import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AuthService } from '../core/services/auth.service';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  // HTML plano y sin estilos a propósito: el diseño se define más adelante.
  template: `
    <header>
      <h1>Sociedad Juan Martínez de Rozas</h1>
      <nav>
        <ul>
          <li><a routerLink="/inicio" routerLinkActive="activo">Inicio</a></li>
          <li><a routerLink="/comandas" routerLinkActive="activo">Comandas</a></li>
          <li><a routerLink="/mesas" routerLinkActive="activo">Zonas y mesas</a></li>
          <li><a routerLink="/inventario" routerLinkActive="activo">Inventario</a></li>
          <li *ngIf="auth.tieneRol('jefe_cocina', 'administrador')">
            <a routerLink="/revision-inventario" routerLinkActive="activo">Revisión de inventario</a>
          </li>
          <li *ngIf="auth.tieneRol('garzon', 'administrador')">
            <a routerLink="/ventas" routerLinkActive="activo">Ventas</a>
          </li>
          <li *ngIf="auth.tieneRol('administrador')">
            <a routerLink="/reportes" routerLinkActive="activo">Reportes</a>
          </li>
          <li *ngIf="auth.tieneRol('administrador')">
            <a routerLink="/usuarios" routerLinkActive="activo">Usuarios</a>
          </li>
          <li *ngIf="auth.tieneRol('administrador')">
            <a routerLink="/tipos-cliente" routerLinkActive="activo">Tipos de cliente</a>
          </li>
        </ul>
      </nav>
      <p *ngIf="auth.usuario() as u">
        Sesión: {{ u.nombre }} ({{ u.rol }})
        <button type="button" (click)="cerrarSesion()">Cerrar sesión</button>
      </p>
    </header>

    <main>
      <router-outlet></router-outlet>
    </main>
  `,
})
export class MainLayoutComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  cerrarSesion(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
