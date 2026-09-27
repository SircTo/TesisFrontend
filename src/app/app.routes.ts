import { Routes } from '@angular/router';

import { authGuard, noEstacionGuard, rolGuard } from './core/guards/auth.guard';
import { MainLayoutComponent } from './layout/main-layout.component';

export const routes: Routes = [
  // Ruta pública
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },

  // Pantallas KDS a pantalla completa (sin el layout principal).
  {
    path: 'cocina',
    canActivate: [rolGuard('cocina', 'jefe_cocina', 'administrador')],
    data: { area: 'cocina' },
    loadComponent: () => import('./features/kds/kds.component').then((m) => m.KdsComponent),
  },
  {
    path: 'barra',
    canActivate: [rolGuard('barra', 'jefe_cocina', 'administrador')],
    data: { area: 'barra' },
    loadComponent: () => import('./features/kds/kds.component').then((m) => m.KdsComponent),
  },

  // Rutas protegidas: requieren sesión y se muestran dentro del layout principal.
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard, noEstacionGuard],
    children: [
      {
        path: 'inicio',
        loadComponent: () => import('./features/inicio/inicio.component').then((m) => m.InicioComponent),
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
        path: 'materias-primas',
        loadComponent: () =>
          import('./features/inventario/materias-primas.component').then((m) => m.MateriasPrimasComponent),
      },
      {
        path: 'caja',
        loadComponent: () => import('./features/caja/caja.component').then((m) => m.CajaComponent),
      },
      {
        path: 'caja/historial',
        canActivate: [rolGuard('jefe_cocina', 'administrador')],
        loadComponent: () =>
          import('./features/caja/historial-caja.component').then((m) => m.HistorialCajaComponent),
      },
      {
        path: 'caja/arqueo/:id',
        canActivate: [rolGuard('jefe_cocina', 'administrador')],
        loadComponent: () =>
          import('./features/caja/arqueo-detalle.component').then((m) => m.ArqueoDetalleComponent),
      },
      {
        path: 'revision-inventario',
        canActivate: [rolGuard('jefe_cocina', 'administrador')],
        loadComponent: () =>
          import('./features/inventario/revision-inventario.component').then((m) => m.RevisionInventarioComponent),
      },
      {
        path: 'revision-materias-primas',
        canActivate: [rolGuard('jefe_cocina', 'administrador')],
        loadComponent: () =>
          import('./features/inventario/revision-materias-primas.component').then((m) => m.RevisionMateriasPrimasComponent),
      },
      // Secciones exclusivas del administrador.
      {
        path: 'ventas',
        canActivate: [rolGuard('administrador')],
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
