import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Comanda, ComandaDetallada, EstadoComanda } from '../../core/models/comanda.model';

export interface NuevaComanda {
  mesa_id: number;
  tipo_cliente_id?: number | null;
  observaciones?: string;
}

export interface NuevoItem {
  producto_id: number;
  cantidad: number;
  descuento_porcentaje?: number;
  observaciones?: string;
}

@Injectable({ providedIn: 'root' })
export class ComandasService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/comandas`;

  listar(estado?: EstadoComanda): Observable<Comanda[]> {
    let params = new HttpParams();
    if (estado) params = params.set('estado', estado);
    return this.http.get<Comanda[]>(this.base, { params });
  }

  obtener(id: number): Observable<ComandaDetallada> {
    return this.http.get<ComandaDetallada>(`${this.base}/${id}`);
  }

  buscarPorMesa(mesaId: number): Observable<Comanda[]> {
    const params = new HttpParams().set('mesa_id', String(mesaId));
    return this.http.get<Comanda[]>(this.base, { params });
  }

  crear(datos: NuevaComanda): Observable<ComandaDetallada> {
    return this.http.post<ComandaDetallada>(this.base, datos);
  }

  actualizar(
    id: number,
    cambios: { tipo_cliente_id?: number | null; observaciones?: string }
  ): Observable<ComandaDetallada> {
    return this.http.put<ComandaDetallada>(`${this.base}/${id}`, cambios);
  }

  agregarItem(id: number, item: NuevoItem): Observable<ComandaDetallada> {
    return this.http.post<ComandaDetallada>(`${this.base}/${id}/items`, item);
  }

  actualizarCantidadItem(id: number, itemId: number, cantidad: number): Observable<ComandaDetallada> {
    return this.http.patch<ComandaDetallada>(`${this.base}/${id}/items/${itemId}`, { cantidad });
  }

  entregarItem(id: number, itemId: number): Observable<ComandaDetallada> {
    return this.http.patch<ComandaDetallada>(`${this.base}/${id}/items/${itemId}/entregar`, {});
  }

  solicitarCuenta(id: number): Observable<ComandaDetallada> {
    return this.http.post<ComandaDetallada>(`${this.base}/${id}/solicitar-cuenta`, {});
  }

  eliminarItem(id: number, itemId: number): Observable<ComandaDetallada> {
    return this.http.delete<ComandaDetallada>(`${this.base}/${id}/items/${itemId}`);
  }

  // Envía a cocina/barra los productos aún no enviados (un envío nuevo).
  enviar(id: number): Observable<ComandaDetallada> {
    return this.http.post<ComandaDetallada>(`${this.base}/${id}/enviar`, {});
  }

  cambiarEstado(id: number, estado: EstadoComanda): Observable<ComandaDetallada> {
    return this.http.patch<ComandaDetallada>(`${this.base}/${id}/estado`, { estado });
  }

  anular(id: number): Observable<ComandaDetallada> {
    return this.http.post<ComandaDetallada>(`${this.base}/${id}/anular`, {});
  }
}
