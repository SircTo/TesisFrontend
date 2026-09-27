import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

export type AreaKds = 'cocina' | 'barra';

export interface KdsItem {
  id: number;
  producto_nombre: string;
  cantidad: number;
  observaciones: string | null;
}

export interface KdsEnvio {
  envio_id: number;
  numero: number;
  comanda_id: number;
  created_at: string;
  mesa_numero: number;
  zona_nombre: string;
  garzon_nombre: string;
  items: KdsItem[];
}

export interface KdsReciente {
  id: number;
  envio_id: number;
  mesa_numero: number;
  producto_nombre: string;
  cantidad: number;
  listo_at: string;
}

export interface KdsEstado {
  pendientes: KdsEnvio[];
  recientes: KdsReciente[];
}

@Injectable({ providedIn: 'root' })
export class KdsService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/kds`;

  listar(area: AreaKds): Observable<KdsEstado> {
    return this.http.get<KdsEstado>(this.base, { params: new HttpParams().set('area', area) });
  }

  marcarItem(id: number, listo: boolean): Observable<unknown> {
    return this.http.patch(`${this.base}/items/${id}/listo`, { listo });
  }

  marcarEnvio(envioId: number, area: AreaKds): Observable<{ marcados: number }> {
    return this.http.post<{ marcados: number }>(`${this.base}/envios/${envioId}/listo`, { area });
  }
}
