import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { AuthService } from '../services/auth.service';

/**
 * Ante un 401 (token inválido o expirado), cierra la sesión y redirige al login.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return next(req).pipe(
    catchError((error) => {
      // Solo cierra sesión si había una sesión activa (token expirado/ inválido).
      // Un 401 de un login fallido lo maneja el propio formulario de login.
      if (error.status === 401 && auth.autenticado()) {
        auth.logout();
        router.navigate(['/login']);
      }
      return throwError(() => error);
    })
  );
};
