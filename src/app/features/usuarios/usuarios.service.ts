import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { EstadoUsuario, Usuario } from '../../core/models/usuario.model';
import { Rol } from '../../core/models/rol.model';

export interface NuevoUsuario {
  nombre: string;
  correo: string;
  password: string;
  rol: Rol;
  estado?: EstadoUsuario;
}

export type CambiosUsuario = Partial<{
  nombre: string;
  rol: Rol;
  estado: EstadoUsuario;
  password: string;
}>;

@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/usuarios`;

  listar(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(this.base);
  }

  crear(datos: NuevoUsuario): Observable<Usuario> {
    return this.http.post<Usuario>(this.base, datos);
  }

  actualizar(id: number, cambios: CambiosUsuario): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.base}/${id}`, cambios);
  }
}
