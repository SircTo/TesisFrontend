import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/models/pagina.model';

export interface ReporteVenta {
  id: number;
  fecha: string;
  mesa_id: number;
  mesa_numero: number;
  usuario: string;
  tipo_cliente: string | null;
  subtotal: number;
  descuento_total: number;
  propina: number;
  total: number;
  tipos_pago: string | null;
}

export interface ProductoVendido {
  producto_id: number;
  nombre: string;
  cantidad_vendida: number;
  total_bruto: number;
}

export interface ResumenIngresos {
  cantidad_ventas: number;
  ingresos_totales: number;
  propinas_totales: number;
}

export interface IngresoPorTipoPago {
  tipo_pago: string;
  monto: number;
}

export interface IngresoPorUsuario {
  usuario_id: number;
  usuario: string;
  cantidad_ventas: number;
  propinas: number;
}

export interface IngresosReporte {
  resumen: ResumenIngresos;
  por_tipo_pago: IngresoPorTipoPago[];
  por_usuario: IngresoPorUsuario[];
}

export interface StockItem {
  id: number;
  nombre: string;
  categoria: string | null;
  stock: number;
  stock_minimo: number;
  disponibilidad: boolean;
  area: string;
  bajo_minimo: boolean;
}

export interface MovimientoReporte {
  id: number;
  usuario_id: number | null;
  usuario: string | null;
  accion: string;
  entidad: string;
  entidad_id: number | null;
  detalle: string | null;
  created_at: string;
}

export interface ResumenPeriodo {
  etiqueta: string;
  cantidad_ventas: number;
  ingresos_totales: number;
  propinas_totales: number;
}

type Filtros = Record<string, string | number | boolean | null | undefined>;

@Injectable({ providedIn: 'root' })
export class ReportesService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/reportes`;

  private params(filtros: Filtros): HttpParams {
    let p = new HttpParams();
    for (const [clave, valor] of Object.entries(filtros)) {
      if (valor !== undefined && valor !== null && valor !== '') p = p.set(clave, String(valor));
    }
    return p;
  }

  ventas(filtros: Filtros): Observable<Pagina<ReporteVenta>> {
    return this.http.get<Pagina<ReporteVenta>>(`${this.base}/ventas`, { params: this.params(filtros) });
  }

  productosMasVendidos(filtros: Filtros): Observable<ProductoVendido[]> {
    return this.http.get<ProductoVendido[]>(`${this.base}/productos-mas-vendidos`, { params: this.params(filtros) });
  }

  ingresos(filtros: Filtros): Observable<IngresosReporte> {
    return this.http.get<IngresosReporte>(`${this.base}/ingresos`, { params: this.params(filtros) });
  }

  stock(filtros: Filtros): Observable<Pagina<StockItem>> {
    return this.http.get<Pagina<StockItem>>(`${this.base}/stock`, { params: this.params(filtros) });
  }

  movimientos(filtros: Filtros): Observable<Pagina<MovimientoReporte>> {
    return this.http.get<Pagina<MovimientoReporte>>(`${this.base}/movimientos`, { params: this.params(filtros) });
  }

  resumen(filtros: Filtros): Observable<ResumenPeriodo[]> {
    return this.http.get<ResumenPeriodo[]>(`${this.base}/resumen`, { params: this.params(filtros) });
  }
}
