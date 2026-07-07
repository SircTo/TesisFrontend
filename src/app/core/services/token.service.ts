import { Injectable } from '@angular/core';

/**
 * Maneja el almacenamiento del token JWT. Deliberadamente NO depende de HttpClient
 * para poder usarse desde el interceptor sin generar dependencias circulares.
 */
@Injectable({ providedIn: 'root' })
export class TokenService {
  private readonly TOKEN_KEY = 'sjmr_token';

  obtener(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  guardar(token: string): void {
    localStorage.setItem(this.TOKEN_KEY, token);
  }

  limpiar(): void {
    localStorage.removeItem(this.TOKEN_KEY);
  }
}
