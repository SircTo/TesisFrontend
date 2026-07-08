import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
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

@Injectable({ providedIn: 'root' })
export class VentasService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/ventas`;

  listar(): Observable<Venta[]> {
    return this.http.get<Venta[]>(this.base);
  }

  obtener(id: number): Observable<VentaDetallada> {
    return this.http.get<VentaDetallada>(`${this.base}/${id}`);
  }

  crear(datos: NuevaVenta): Observable<VentaDetallada> {
    return this.http.post<VentaDetallada>(this.base, datos);
  }
}
