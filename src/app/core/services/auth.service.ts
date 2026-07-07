import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { TokenService } from './token.service';
import { Credenciales, RespuestaLogin } from '../models/auth.model';
import { Usuario } from '../models/usuario.model';
import { Rol } from '../models/rol.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private tokenService = inject(TokenService);

  private readonly USUARIO_KEY = 'sjmr_usuario';

  // Estado reactivo del usuario en sesión.
  private readonly _usuario = signal<Usuario | null>(this.leerUsuarioGuardado());
  readonly usuario = this._usuario.asReadonly();
  readonly autenticado = computed(() => this._usuario() !== null);

  login(credenciales: Credenciales): Observable<RespuestaLogin> {
    return this.http
      .post<RespuestaLogin>(`${environment.apiUrl}/auth/login`, credenciales)
      .pipe(tap((res) => this.guardarSesion(res)));
  }

  logout(): void {
    this.tokenService.limpiar();
    localStorage.removeItem(this.USUARIO_KEY);
    this._usuario.set(null);
  }

  tieneRol(...roles: Rol[]): boolean {
    const u = this._usuario();
    return u !== null && roles.includes(u.rol);
  }

  private guardarSesion(res: RespuestaLogin): void {
    this.tokenService.guardar(res.token);
    localStorage.setItem(this.USUARIO_KEY, JSON.stringify(res.usuario));
    this._usuario.set(res.usuario);
  }

  private leerUsuarioGuardado(): Usuario | null {
    const raw = localStorage.getItem(this.USUARIO_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as Usuario;
    } catch {
      return null;
    }
  }
}
