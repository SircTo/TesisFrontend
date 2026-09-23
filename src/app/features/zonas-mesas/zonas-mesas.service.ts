import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { EstadoZona, Zona } from '../../core/models/zona.model';
import { Mesa } from '../../core/models/mesa.model';
import { PosicionMesa } from './plano.util';

export interface NuevaZona {
  nombre: string;
  descripcion?: string;
}

export interface NuevaMesa {
  numero: number;
  zona_id: number;
}

@Injectable({ providedIn: 'root' })
export class ZonasMesasService {
  private readonly http = inject(HttpClient);
  private readonly baseZonas = `${environment.apiUrl}/zonas`;
  private readonly baseMesas = `${environment.apiUrl}/mesas`;

  // --- Zonas ---
  listarZonas(): Observable<Zona[]> {
    return this.http.get<Zona[]>(this.baseZonas);
  }

  crearZona(datos: NuevaZona): Observable<Zona> {
    return this.http.post<Zona>(this.baseZonas, datos);
  }

  actualizarZona(id: number, cambios: Partial<{ nombre: string; descripcion: string; estado: EstadoZona }>): Observable<Zona> {
    return this.http.put<Zona>(`${this.baseZonas}/${id}`, cambios);
  }

  // Reescribe el plano completo de la zona; devuelve sus mesas actualizadas.
  guardarPlano(zonaId: number, posiciones: PosicionMesa[]): Observable<Mesa[]> {
    return this.http.put<Mesa[]>(`${this.baseZonas}/${zonaId}/plano`, { posiciones });
  }

  // --- Mesas ---
  listarMesas(): Observable<Mesa[]> {
    return this.http.get<Mesa[]>(this.baseMesas);
  }

  crearMesa(datos: NuevaMesa): Observable<Mesa> {
    return this.http.post<Mesa>(this.baseMesas, datos);
  }

  actualizarMesa(id: number, cambios: Partial<{ numero: number; zona_id: number; activa: boolean }>): Observable<Mesa> {
    return this.http.put<Mesa>(`${this.baseMesas}/${id}`, cambios);
  }
}
