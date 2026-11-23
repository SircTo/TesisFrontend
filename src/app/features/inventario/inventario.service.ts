import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Categoria } from '../../core/models/categoria.model';
import { AreaProducto, EstadoProducto, Producto, ProductoPorVencer } from '../../core/models/producto.model';
import { AvisoStock } from '../../core/models/aviso-stock.model';
import { MovimientoStock } from '../../core/models/movimiento-stock.model';
import { MateriaPrima, MateriaPrimaPorVencer } from '../../core/models/materia-prima.model';
import { MovimientoMateriaPrima } from '../../core/models/movimiento-materia-prima.model';
import { AvisoStockMateriaPrima } from '../../core/models/aviso-stock-materia-prima.model';
import { LineaReceta } from '../../core/models/receta-producto.model';
import { ConfiguracionMateriaPrima } from '../../core/models/configuracion-materia-prima.model';
import { Pagina } from '../../shared/models/pagina.model';

export interface NuevoProducto {
  nombre: string;
  categoria_id?: number | null;
  precio: number;
  stock?: number;
  stock_minimo?: number;
  disponibilidad?: boolean;
  area: AreaProducto;
  fecha_caducidad?: string | null;
  /** Costo en CLP (opcional); null = sin costo. */
  costo?: number | null;
}

export interface AjusteStock {
  cantidad: number;
  motivo?: string;
}

export type CambiosProducto = Partial<{
  nombre: string;
  categoria_id: number | null;
  precio: number;
  stock_minimo: number;
  disponibilidad: boolean;
  area: AreaProducto;
  estado: EstadoProducto;
  fecha_caducidad: string | null;
  /** null explícito = borrar el costo. */
  costo: number | null;
}>;

export interface NuevaMateriaPrima {
  nombre: string;
  unidad_medida: string;
  stock?: number;
  stock_minimo?: number;
  fecha_caducidad?: string | null;
  /** Costo por unidad de medida (opcional); null = sin costo. */
  costo_unitario?: number | null;
}

export interface AjusteStockMateriaPrima {
  cantidad: number;
  motivo?: string;
}

export type CambiosMateriaPrima = Partial<{
  nombre: string;
  unidad_medida: string;
  stock_minimo: number;
  estado: 'activo' | 'inactivo';
  fecha_caducidad: string | null;
  /** null explícito = borrar el costo. */
  costo_unitario: number | null;
}>;

@Injectable({ providedIn: 'root' })
export class InventarioService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  // --- Categorías ---
  listarCategorias(): Observable<Categoria[]> {
    return this.http.get<Categoria[]>(`${this.api}/categorias`);
  }

  crearCategoria(datos: { nombre: string }): Observable<Categoria> {
    return this.http.post<Categoria>(`${this.api}/categorias`, datos);
  }

  // --- Productos ---
  // Lista completa, para catálogos/selects que filtran en el cliente (sin paginar).
  listarProductos(): Observable<Producto[]> {
    return this.http.get<Producto[]>(`${this.api}/productos`);
  }

  // Página del servidor (para la tabla de administración): solo trae lo que se ve.
  listarProductosPagina(
    opciones: { nombre?: string; categoriaId?: number | null; page?: number; pageSize?: number } = {}
  ): Observable<Pagina<Producto>> {
    let params = new HttpParams()
      .set('page', String(opciones.page ?? 1))
      .set('pageSize', String(opciones.pageSize ?? 20));
    if (opciones.nombre) params = params.set('nombre', opciones.nombre);
    if (opciones.categoriaId) params = params.set('categoria_id', String(opciones.categoriaId));
    return this.http.get<Pagina<Producto>>(`${this.api}/productos`, { params });
  }

  crearProducto(datos: NuevoProducto): Observable<Producto> {
    return this.http.post<Producto>(`${this.api}/productos`, datos);
  }

  actualizarProducto(id: number, cambios: CambiosProducto): Observable<Producto> {
    return this.http.put<Producto>(`${this.api}/productos/${id}`, cambios);
  }

  ajustarStock(id: number, datos: AjusteStock): Observable<Producto> {
    return this.http.post<Producto>(`${this.api}/productos/${id}/stock`, datos);
  }

  revisarInventario(
    items: { producto_id: number; stock_real: number; observacion?: string }[]
  ): Observable<{ corregidos: number }> {
    return this.http.post<{ corregidos: number }>(`${this.api}/productos/revision`, { items });
  }

  // Historial de movimientos de stock de un producto: es un log, siempre paginado.
  historialStock(
    productoId: number,
    opciones: { page?: number; pageSize?: number } = {}
  ): Observable<Pagina<MovimientoStock>> {
    const params = new HttpParams()
      .set('page', String(opciones.page ?? 1))
      .set('pageSize', String(opciones.pageSize ?? 20));
    return this.http.get<Pagina<MovimientoStock>>(`${this.api}/productos/${productoId}/movimientos`, { params });
  }

  // Productos activos por vencer (fecha_caducidad dentro del umbral, o ya vencida).
  listarProductosPorVencer(): Observable<ProductoPorVencer[]> {
    return this.http.get<ProductoPorVencer[]>(`${this.api}/productos/por-vencer`);
  }

  // --- Avisos de stock ---
  listarAvisos(estado?: 'pendiente' | 'resuelto'): Observable<AvisoStock[]> {
    let params = new HttpParams();
    if (estado) params = params.set('estado', estado);
    return this.http.get<AvisoStock[]>(`${this.api}/avisos-stock`, { params });
  }

  // --- Materias primas ---
  listarMateriasPrimas(): Observable<MateriaPrima[]> {
    return this.http.get<MateriaPrima[]>(`${this.api}/materias-primas`);
  }

  listarMateriasPrimasPagina(
    opciones: { nombre?: string; page?: number; pageSize?: number } = {}
  ): Observable<Pagina<MateriaPrima>> {
    let params = new HttpParams()
      .set('page', String(opciones.page ?? 1))
      .set('pageSize', String(opciones.pageSize ?? 20));
    if (opciones.nombre) params = params.set('nombre', opciones.nombre);
    return this.http.get<Pagina<MateriaPrima>>(`${this.api}/materias-primas`, { params });
  }

  crearMateriaPrima(datos: NuevaMateriaPrima): Observable<MateriaPrima> {
    return this.http.post<MateriaPrima>(`${this.api}/materias-primas`, datos);
  }

  actualizarMateriaPrima(id: number, cambios: CambiosMateriaPrima): Observable<MateriaPrima> {
    return this.http.put<MateriaPrima>(`${this.api}/materias-primas/${id}`, cambios);
  }

  ajustarStockMateriaPrima(id: number, datos: AjusteStockMateriaPrima): Observable<MateriaPrima> {
    return this.http.post<MateriaPrima>(`${this.api}/materias-primas/${id}/stock`, datos);
  }

  revisarInventarioMateriasPrimas(
    items: { materia_prima_id: number; stock_real: number; observacion?: string }[]
  ): Observable<{ corregidos: number }> {
    return this.http.post<{ corregidos: number }>(`${this.api}/materias-primas/revision`, { items });
  }

  historialStockMateriaPrima(
    materiaPrimaId: number,
    opciones: { page?: number; pageSize?: number } = {}
  ): Observable<Pagina<MovimientoMateriaPrima>> {
    const params = new HttpParams()
      .set('page', String(opciones.page ?? 1))
      .set('pageSize', String(opciones.pageSize ?? 20));
    return this.http.get<Pagina<MovimientoMateriaPrima>>(`${this.api}/materias-primas/${materiaPrimaId}/movimientos`, { params });
  }

  listarAvisosMateriaPrima(estado?: 'pendiente' | 'resuelto'): Observable<AvisoStockMateriaPrima[]> {
    let params = new HttpParams();
    if (estado) params = params.set('estado', estado);
    return this.http.get<AvisoStockMateriaPrima[]>(`${this.api}/avisos-stock-materia-prima`, { params });
  }

  // Materias primas activas por vencer (fecha_caducidad dentro del umbral, o ya vencida).
  listarMateriasPrimasPorVencer(): Observable<MateriaPrimaPorVencer[]> {
    return this.http.get<MateriaPrimaPorVencer[]>(`${this.api}/materias-primas/por-vencer`);
  }

  // --- Receta de producto (Fase 2) ---
  obtenerReceta(productoId: number): Observable<LineaReceta[]> {
    return this.http.get<LineaReceta[]>(`${this.api}/productos/${productoId}/receta`);
  }

  guardarReceta(productoId: number, items: { materia_prima_id: number; cantidad: number }[]): Observable<LineaReceta[]> {
    return this.http.put<LineaReceta[]>(`${this.api}/productos/${productoId}/receta`, { items });
  }

  // --- Interruptor global de descuento automático (Fase 2) ---
  obtenerConfiguracionMateriaPrima(): Observable<ConfiguracionMateriaPrima> {
    return this.http.get<ConfiguracionMateriaPrima>(`${this.api}/materias-primas/configuracion`);
  }

  actualizarConfiguracionMateriaPrima(descuentaAutomatico: boolean): Observable<ConfiguracionMateriaPrima> {
    return this.http.put<ConfiguracionMateriaPrima>(`${this.api}/materias-primas/configuracion`, {
      descuenta_automatico: descuentaAutomatico,
    });
  }
}
