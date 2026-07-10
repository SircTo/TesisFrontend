import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Categoria } from '../../core/models/categoria.model';
import { AreaProducto, EstadoProducto, Producto } from '../../core/models/producto.model';
import { AvisoStock } from '../../core/models/aviso-stock.model';

export interface NuevoProducto {
  nombre: string;
  categoria_id?: number | null;
  precio: number;
  stock?: number;
  stock_minimo?: number;
  disponibilidad?: boolean;
  area: AreaProducto;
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
  listarProductos(): Observable<Producto[]> {
    return this.http.get<Producto[]>(`${this.api}/productos`);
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

  revisarInventario(items: { producto_id: number; stock_real: number }[]): Observable<{ corregidos: number }> {
    return this.http.post<{ corregidos: number }>(`${this.api}/productos/revision`, { items });
  }

  // --- Avisos de stock ---
  listarAvisos(estado?: 'pendiente' | 'resuelto'): Observable<AvisoStock[]> {
    let params = new HttpParams();
    if (estado) params = params.set('estado', estado);
    return this.http.get<AvisoStock[]>(`${this.api}/avisos-stock`, { params });
  }
}
