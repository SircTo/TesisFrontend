import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/models/pagina.model';
import {
  Arqueo,
  CajaActual,
  CajaMovimiento,
  CajaSesion,
  ConteoInput,
  NuevoMovimiento,
  UltimoCierre,
} from '../models/caja.model';

@Injectable({ providedIn: 'root' })
export class CajaService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/caja`;

  private readonly _sesion = signal<CajaSesion | null>(null);
  private readonly _arqueo = signal<Arqueo | null>(null);
  private readonly _ultimoCierre = signal<UltimoCierre | null>(null);
  private readonly _cargada = signal(false);

  readonly sesion = this._sesion.asReadonly();
  readonly arqueo = this._arqueo.asReadonly();
  // Último cierre conocido, para mostrarlo al abrir una caja nueva. Solo tiene
  // sentido mientras no hay caja abierta (se limpia apenas se abre una).
  readonly ultimoCierre = this._ultimoCierre.asReadonly();
  readonly abierta = computed(() => this._sesion()?.estado === 'abierta');
  // Indica si el estado de caja ya se cargó al menos una vez con éxito
  // (evita tratar "aún no se sabe" o "falló la carga" como "cerrada").
  readonly cargada = this._cargada.asReadonly();

  // Trae el estado actual de la caja y actualiza los signals globales
  // (badge de la barra superior, bloqueo de mesas, resumen en /caja).
  refrescar(): Observable<CajaActual> {
    return this.http.get<CajaActual>(`${this.base}/actual`).pipe(
      tap((r) => {
        this._sesion.set(r.sesion);
        this._arqueo.set(r.arqueo ?? null);
        this._ultimoCierre.set(r.ultimoCierre ?? null);
        this._cargada.set(true);
      })
    );
  }

  abrir(montoInicial: number): Observable<CajaSesion> {
    return this.http.post<CajaSesion>(`${this.base}/apertura`, { monto_inicial: montoInicial });
  }

  cerrar(conteo: ConteoInput[], observaciones?: string): Observable<Arqueo> {
    return this.http.post<Arqueo>(`${this.base}/cierre`, { conteo, observaciones });
  }

  registrarMovimiento(datos: NuevoMovimiento, archivo?: File): Observable<CajaMovimiento> {
    const form = new FormData();
    form.append('tipo', datos.tipo);
    if (datos.tipo_pago) form.append('tipo_pago', datos.tipo_pago);
    form.append('monto', String(datos.monto));
    if (datos.descripcion) form.append('descripcion', datos.descripcion);
    if (archivo) form.append('adjunto', archivo);
    return this.http.post<CajaMovimiento>(`${this.base}/movimientos`, form);
  }

  // Devuelve la imagen como Blob; el interceptor de auth ya adjunta el token
  // porque la URL empieza con environment.apiUrl.
  obtenerAdjunto(movimientoId: number): Observable<Blob> {
    return this.http.get(`${this.base}/movimientos/${movimientoId}/adjunto`, { responseType: 'blob' });
  }

  listarMovimientos(sesionId: number): Observable<CajaMovimiento[]> {
    return this.http.get<CajaMovimiento[]>(`${this.base}/${sesionId}/movimientos`);
  }

  historial(page: number, pageSize: number): Observable<Pagina<CajaSesion>> {
    const params = new HttpParams().set('page', String(page)).set('pageSize', String(pageSize));
    return this.http.get<Pagina<CajaSesion>>(this.base, { params });
  }

  obtenerArqueo(id: number): Observable<Arqueo> {
    return this.http.get<Arqueo>(`${this.base}/${id}/arqueo`);
  }
}
