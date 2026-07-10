import { Routes } from '@angular/router';

import { authGuard, rolGuard } from './core/guards/auth.guard';
import { MainLayoutComponent } from './layout/main-layout.component';

export const routes: Routes = [
  // Ruta pública
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },

  // Rutas protegidas: requieren sesión y se muestran dentro del layout principal.
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'inicio',
        loadComponent: () => import('./features/inicio/inicio.component').then((m) => m.InicioComponent),
      },
      {
        path: 'comandas',
        loadComponent: () => import('./features/comandas/comandas.component').then((m) => m.ComandasComponent),
      },
      {
        path: 'mesas',
        loadComponent: () => import('./features/zonas-mesas/zonas-mesas.component').then((m) => m.ZonasMesasComponent),
      },
      {
        path: 'inventario',
        loadComponent: () => import('./features/inventario/inventario.component').then((m) => m.InventarioComponent),
      },
      {
        path: 'revision-inventario',
        canActivate: [rolGuard('jefe_cocina', 'administrador')],
        loadComponent: () =>
          import('./features/inventario/revision-inventario.component').then((m) => m.RevisionInventarioComponent),
      },
      // Secciones exclusivas del administrador.
      {
        path: 'ventas',
        canActivate: [rolGuard('garzon', 'administrador')],
        loadComponent: () => import('./features/ventas/ventas.component').then((m) => m.VentasComponent),
      },
      {
        path: 'reportes',
        canActivate: [rolGuard('administrador')],
        loadComponent: () => import('./features/reportes/reportes.component').then((m) => m.ReportesComponent),
      },
      {
        path: 'usuarios',
        canActivate: [rolGuard('administrador')],
        loadComponent: () => import('./features/usuarios/usuarios.component').then((m) => m.UsuariosComponent),
      },
      {
        path: 'tipos-cliente',
        canActivate: [rolGuard('administrador')],
        loadComponent: () =>
          import('./features/tipos-cliente/tipos-cliente.component').then((m) => m.TiposClienteComponent),
      },
      { path: '', redirectTo: 'inicio', pathMatch: 'full' },
    ],
  },

  // Cualquier otra ruta redirige al inicio (o al login si no hay sesión, vía el guard).
  { path: '**', redirectTo: '' },
];
