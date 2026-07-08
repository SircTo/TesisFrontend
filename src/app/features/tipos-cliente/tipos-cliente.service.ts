import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { EstadoTipoCliente, TipoCliente } from '../../core/models/tipo-cliente.model';

export interface NuevoTipoCliente {
  nombre: string;
  porcentaje_descuento: number;
}

@Injectable({ providedIn: 'root' })
export class TiposClienteService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/tipos-cliente`;

  listar(): Observable<TipoCliente[]> {
    return this.http.get<TipoCliente[]>(this.base);
  }

  crear(datos: NuevoTipoCliente): Observable<TipoCliente> {
    return this.http.post<TipoCliente>(this.base, datos);
  }

  actualizar(
    id: number,
    cambios: Partial<{ nombre: string; porcentaje_descuento: number; estado: EstadoTipoCliente }>
  ): Observable<TipoCliente> {
    return this.http.put<TipoCliente>(`${this.base}/${id}`, cambios);
  }
}
