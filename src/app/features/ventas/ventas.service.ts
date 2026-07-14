import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { TipoPago, Venta, VentaDetallada } from '../../core/models/venta.model';

export interface PagoInput {
  tipo_pago: TipoPago;
  monto: number;
}

export interface NuevaVenta {
  comanda_id: number;
  propina?: number;
  pagos: PagoInput[];
}

export interface PaginaVentas {
  data: Venta[];
  total: number;
  page: number;
  pageSize: number;
}

@Injectable({ providedIn: 'root' })
export class VentasService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/ventas`;

  // Página del servidor: cada llamada trae solo su porción (mes opcional 'YYYY-MM').
  listar(opciones: { mes?: string | null; page?: number; pageSize?: number } = {}): Observable<PaginaVentas> {
    let params = new HttpParams()
      .set('page', String(opciones.page ?? 1))
      .set('pageSize', String(opciones.pageSize ?? 20));
    if (opciones.mes) params = params.set('mes', opciones.mes);
    return this.http.get<PaginaVentas>(this.base, { params });
  }

  obtener(id: number): Observable<VentaDetallada> {
    return this.http.get<VentaDetallada>(`${this.base}/${id}`);
  }

  crear(datos: NuevaVenta): Observable<VentaDetallada> {
    return this.http.post<VentaDetallada>(this.base, datos);
  }
}
