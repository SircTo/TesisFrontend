import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/models/pagina.model';
import { Pestana } from './reportes.util';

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

// ---------- Paneles (pestañas Ventas, Productos y Operación) ----------

/** Indicador comparado con el período anterior. variacion = (actual − anterior) / anterior; null si anterior es 0. */
export interface Kpi {
  actual: number;
  anterior: number;
  variacion: number | null;
}

/** Período resuelto por el backend (timestamps locales de Chile, fin exclusivo). */
export interface PeriodoPanel {
  desde: string;
  hasta: string;
  dias: number;
  incluyeHoy: boolean;
  granularidad: 'hora' | 'dia' | 'semana' | 'mes';
  actual: { inicio: string; fin: string };
  anterior: { inicio: string; fin: string; desde: string; hasta: string };
}

export interface MontoCantidad {
  monto: number;
  cantidad: number;
}

export interface PanelVentas {
  periodo: PeriodoPanel;
  indicadores: {
    ventas_brutas: Kpi;
    ventas_netas: Kpi;
    descuentos: Kpi;
    cantidad_ventas: Kpi;
    promedio_venta: Kpi;
  };
  evolucion: ({ etiqueta: string } & MontoCantidad)[];
  /** dia: 1 = lunes … 7 = domingo. */
  por_dia_semana: ({ dia: number } & MontoCantidad)[];
  /** hora: 0 … 23. */
  por_hora: ({ hora: number } & MontoCantidad)[];
  medios_pago: ({ tipo_pago: string } & MontoCantidad)[];
  por_zona: ({ zona: string } & MontoCantidad)[];
  garzones: { usuario_id: number; usuario: string; cantidad_productos: number; monto: number }[];
  anulaciones: { usuario_id: number | null; usuario: string; comandas: number; cantidad_productos: number; monto: number }[];
}

export interface PanelProductos {
  periodo: PeriodoPanel;
  indicadores: {
    productos_vendidos: Kpi;
    top3_porcentaje: number | null;
    cmv: {
      hay_costos: boolean;
      monto: number | null;
      porcentaje_ventas: number | null;
      cobertura: number | null;
    };
  };
  /** porcentaje: fracción del monto total (0..1); null si el total es 0. */
  productos: { producto_id: number; nombre: string; categoria: string; cantidad: number; monto: number; porcentaje: number | null }[];
  evolucion_productos: {
    etiquetas: string[];
    /** producto_id null = "Otros". */
    series: { producto_id: number | null; nombre: string; cantidades: number[]; cantidad: number; monto: number }[];
  };
  /** No depende del filtro de categoría. */
  por_categoria: { categoria_id: number | null; categoria: string; cantidad: number; monto: number; porcentaje: number | null }[];
}

export interface PanelOperacion {
  periodo: PeriodoPanel;
  preparacion: {
    por_area: { area: string; promedio_min: number; p90_min: number; items: number }[];
    por_dia: { etiqueta: string; area: string; promedio_min: number }[];
  };
  propinas_garzon: { usuario_id: number; usuario: string; propinas: number; ventas: number }[];
  tipo_cliente: ({ tipo_cliente: string } & MontoCantidad)[];
  insumos: { materia_prima_id: number; nombre: string; unidad_medida: string; cantidad: number; costo: number | null }[];
  arqueos: {
    caja_sesion_id: number;
    cierre_at: string;
    diferencia: { efectivo: number; tarjeta: number; transferencia: number; total: number };
  }[];
}

export interface FiltrosPanel {
  desde: string;
  hasta: string;
}

export interface FiltrosPanelProductos extends FiltrosPanel {
  categoria_id?: number | null;
  producto_ids?: number[] | null;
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

  ingresos(filtros: Filtros): Observable<IngresosReporte> {
    return this.http.get<IngresosReporte>(`${this.base}/ingresos`, { params: this.params(filtros) });
  }

  stock(filtros: Filtros): Observable<Pagina<StockItem>> {
    return this.http.get<Pagina<StockItem>>(`${this.base}/stock`, { params: this.params(filtros) });
  }

  movimientos(filtros: Filtros): Observable<Pagina<MovimientoReporte>> {
    return this.http.get<Pagina<MovimientoReporte>>(`${this.base}/movimientos`, { params: this.params(filtros) });
  }

  panelVentas(p: FiltrosPanel): Observable<PanelVentas> {
    return this.http.get<PanelVentas>(`${this.base}/panel/ventas`, { params: this.params({ ...p }) });
  }

  panelProductos(p: FiltrosPanelProductos): Observable<PanelProductos> {
    const { producto_ids, ...resto } = p;
    const ids = producto_ids && producto_ids.length ? producto_ids.join(',') : null;
    return this.http.get<PanelProductos>(`${this.base}/panel/productos`, { params: this.params({ ...resto, producto_ids: ids }) });
  }

  panelOperacion(p: FiltrosPanel): Observable<PanelOperacion> {
    return this.http.get<PanelOperacion>(`${this.base}/panel/operacion`, { params: this.params({ ...p }) });
  }

  /** Excel de la pestaña. La respuesta completa trae el nombre del archivo en Content-Disposition. */
  exportar(pestana: Pestana, params: Record<string, string | number | null>): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.base}/export/${pestana}`, {
      params: this.params(params),
      responseType: 'blob',
      observe: 'response',
    });
  }
}
