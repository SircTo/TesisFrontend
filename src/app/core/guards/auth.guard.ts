import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '../services/auth.service';
import { Rol, esRolEstacion, rutaInicial } from '../models/rol.model';

/** Exige que el usuario haya iniciado sesión. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.autenticado() ? true : router.createUrlTree(['/login']);
};

/** Exige que el usuario tenga uno de los roles indicados (además de estar autenticado). */
export const rolGuard = (...roles: Rol[]): CanActivateFn => {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.autenticado()) return router.createUrlTree(['/login']);
    return auth.tieneRol(...roles) ? true : router.createUrlTree(['/']);
  };
};

/** Los usuarios de estación solo usan su pantalla KDS: fuera del layout principal. */
export const noEstacionGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const rol = auth.usuario()?.rol;
  return esRolEstacion(rol) ? router.createUrlTree([rutaInicial(rol)]) : true;
};
