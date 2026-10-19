import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';

import { AuthService } from '../../core/services/auth.service';
import { esRolEstacion } from '../../core/models/rol.model';
import { AreaKds, KdsEnvio, KdsReciente, KdsService } from './kds.service';
import { KDS_INTERVALO_MS, colorEspera, enviosNuevos, errorDeCarga, minutosDesde } from './kds.util';

const CLAVE_SONIDO = 'kds.sonido';

function leerSonido(): boolean {
  try {
    return localStorage.getItem(CLAVE_SONIDO) === '1';
  } catch {
    return false;
  }
}

/**
 * Pantalla KDS de cocina o barra: tarjetas por envío con los productos pendientes
 * del área. Tocar un producto lo marca listo; "Todo listo" marca el envío completo.
 */
@Component({
  selector: 'app-kds',
  standalone: true,
  imports: [CommonModule, RouterLink, NgIcon],
  template: `
    <div class="kds">
      <header class="top">
        <div class="tit">
          <strong>{{ titulo }}</strong>
          <span class="hora">{{ ahora() | date: 'HH:mm' }}</span>
          <span class="cuenta">{{ pendientes().length }} pendiente(s)</span>
        </div>
        <div class="acc">
          <button type="button" class="tb" data-sonido [class.on]="sonidoActivo() && !audioBloqueado()" (click)="alternarSonido()">
            {{ sonidoActivo() && !audioBloqueado() ? 'Sonido activado' : 'Activar sonido' }}
          </button>
          <a class="tb" *ngIf="!esEstacion" routerLink="/inicio">Volver</a>
          <button type="button" class="tb" (click)="salir()">Salir</button>
        </div>
      </header>

      <p class="aviso" *ngIf="sinConexion()">Sin conexión, reintentando…</p>
      <p class="aviso aviso--error" *ngIf="mensaje()">{{ mensaje() }}</p>
      <p class="vacio" *ngIf="cargado() && pendientes().length === 0">No hay pedidos pendientes.</p>

      <!-- Arriba de los pedidos: deshacer un toque equivocado sin recorrer toda la lista. -->
      <section class="recientes" *ngIf="recientes().length > 0">
        <button type="button" class="tb" [attr.aria-expanded]="verRecientes()" (click)="verRecientes.set(!verRecientes())">
          Recién listos ({{ recientes().length }})
          <ng-icon [name]="verRecientes() ? 'matExpandLessOutline' : 'matExpandMoreOutline'" size="20" aria-hidden="true"></ng-icon>
        </button>
        <ul *ngIf="verRecientes()">
          <li *ngFor="let r of recientes(); trackBy: porReciente">
            <span>Mesa {{ r.mesa_numero }} · {{ r.cantidad }}× {{ r.producto_nombre }}</span>
            <button type="button" class="tb" [disabled]="procesando()" (click)="deshacer(r)">Deshacer</button>
          </li>
        </ul>
      </section>

      <div class="grid">
        <article class="ticket" *ngFor="let e of pendientes(); trackBy: porEnvio" [ngClass]="color(e)">
          <header class="th">
            <div class="mesa">Mesa {{ e.mesa_numero }} <span class="zona">· {{ e.zona_nombre }}</span></div>
            <div class="meta">Envío {{ e.numero }} · {{ e.garzon_nombre }} · hace {{ minutos(e) }} min</div>
          </header>
          <ul class="items">
            <li *ngFor="let it of e.items">
              <button type="button" class="item" [disabled]="procesando()" (click)="marcarItem(it.id)">
                <span class="cant">{{ it.cantidad }}×</span>
                <span class="nom">{{ it.producto_nombre }}</span>
                <span class="obs" *ngIf="it.observaciones">{{ it.observaciones }}</span>
              </button>
            </li>
          </ul>
          <button type="button" class="todo" [disabled]="procesando()" (click)="marcarEnvio(e.envio_id)">Todo listo</button>
        </article>
      </div>
    </div>
  `,
  styles: [
    `
      :host { display: block; min-height: 100vh; min-height: 100dvh; background: var(--color-canvas); }
      .kds { padding: 12px; max-width: 1600px; margin: 0 auto; }
      .top {
        display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
        background: var(--color-navy); color: #fff; border-radius: var(--radius-md); padding: 10px 14px; margin-bottom: 12px;
      }
      .tit { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
      .tit strong { font-size: 1.3rem; }
      .hora { font-family: var(--font-mono); font-size: 1.1rem; }
      .cuenta { opacity: 0.8; font-size: 0.9rem; }
      .acc { display: flex; gap: 8px; flex-wrap: wrap; }
      .tb {
        min-height: 40px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--color-border);
        background: var(--color-surface); color: var(--color-ink-2); font: inherit; font-size: 0.85rem; font-weight: 600;
        cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 4px;
      }
      .top .tb { background: transparent; color: #fff; border-color: rgba(255, 255, 255, 0.35); }
      .top .tb.on { background: rgba(255, 255, 255, 0.18); }
      .aviso { margin: 0 0 10px; padding: 10px 12px; border-radius: var(--radius-sm); background: var(--color-occupied); color: var(--color-navy); }
      .aviso--error { background: var(--color-danger-bg); color: var(--color-danger-strong); }
      .vacio { color: var(--color-muted); text-align: center; padding: 40px 0; font-size: 1.1rem; }

      .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 360px), 1fr)); gap: 12px; align-items: start; }
      .ticket {
        background: var(--color-surface); border: 1px solid var(--color-border); border-top: 6px solid var(--color-navy);
        border-radius: var(--radius-md); padding: 12px; display: flex; flex-direction: column; gap: 10px;
      }
      .ticket.ambar { border-top-color: #d97706; }
      .ticket.rojo { border-top-color: var(--color-danger); }
      .mesa { font-size: 1.25rem; font-weight: 800; }
      .zona { font-weight: 500; color: var(--color-muted); font-size: 0.95rem; }
      .meta { color: var(--color-muted); font-size: 0.85rem; }
      .ticket.rojo .meta { color: var(--color-danger-strong); font-weight: 600; }
      .items { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
      .item {
        width: 100%; text-align: left; display: grid; grid-template-columns: auto 1fr; gap: 2px 10px;
        padding: 10px 12px; border: 1px solid var(--color-border); border-radius: var(--radius-sm);
        background: var(--color-canvas); font: inherit; cursor: pointer;
      }
      @media (hover: hover) { .item:hover { border-color: var(--color-navy); } }
      .item:disabled { opacity: 0.6; cursor: default; }
      .cant { font-size: 1.3rem; font-weight: 800; color: var(--color-navy); }
      .nom { font-size: 1.1rem; font-weight: 600; align-self: center; }
      .nom, .obs { min-width: 0; overflow-wrap: anywhere; }
      .obs {
        grid-column: 2; font-size: 0.9rem; font-weight: 600; color: var(--color-danger-strong);
        background: var(--color-danger-bg); border-radius: 6px; padding: 2px 6px; justify-self: start;
      }
      .todo {
        min-height: 48px; border: 0; border-radius: var(--radius-sm); background: var(--color-navy); color: #fff;
        font: inherit; font-weight: 700; font-size: 1rem; cursor: pointer;
      }
      .todo:disabled { opacity: 0.6; }
      .recientes { margin-bottom: 12px; }
      .recientes ul { list-style: none; padding: 0; margin: 8px 0 0; display: flex; flex-direction: column; gap: 6px; }
      .recientes li {
        display: flex; justify-content: space-between; align-items: center; gap: 10px;
        background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-sm); padding: 6px 10px;
      }
      .recientes li span { min-width: 0; overflow-wrap: anywhere; }
      .recientes li .tb { flex: none; }
    `,
  ],
})
export class KdsComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(KdsService);
  private readonly auth = inject(AuthService);

  readonly area: AreaKds = this.route.snapshot.data['area'] === 'barra' ? 'barra' : 'cocina';
  readonly titulo = this.area === 'cocina' ? 'Cocina' : 'Barra';
  readonly esEstacion = esRolEstacion(this.auth.usuario()?.rol);

  readonly pendientes = signal<KdsEnvio[]>([]);
  readonly recientes = signal<KdsReciente[]>([]);
  readonly cargado = signal(false);
  readonly sinConexion = signal(false);
  readonly mensaje = signal<string | null>(null);
  readonly procesando = signal(false);
  readonly verRecientes = signal(false);
  readonly sonidoActivo = signal(leerSonido());
  // El navegador deja el audio suspendido hasta que el usuario toca la pantalla
  // (p. ej. tras recargar); mientras tanto el botón invita a activarlo.
  readonly audioBloqueado = signal(false);
  readonly ahora = signal(Date.now());

  private idsAnteriores: number[] | null = null;
  private ultimaSolicitud = 0;
  private timerDatos?: ReturnType<typeof setInterval>;
  private timerReloj?: ReturnType<typeof setInterval>;
  private audio?: AudioContext;
  private wakeLock: { release: () => Promise<void> } | null = null;

  // Al volver a la pestaña: pedir de nuevo la pantalla encendida y refrescar.
  private readonly alCambiarVisibilidad = () => {
    if (!document.hidden) {
      this.pedirPantallaEncendida();
      this.cargar();
    }
  };

  // Cualquier toque en la pantalla desbloquea el audio. El botón de sonido se
  // excluye porque su propio click ya lo maneja (evita que lo apague al activarlo).
  private readonly alTocar = (ev: PointerEvent) => {
    if (!this.sonidoActivo()) return;
    if ((ev.target as Element | null)?.closest?.('[data-sonido]')) return;
    this.reanudarAudio();
  };

  ngOnInit(): void {
    this.cargar();
    this.timerDatos = setInterval(() => this.cargar(), KDS_INTERVALO_MS);
    this.timerReloj = setInterval(() => this.ahora.set(Date.now()), 15000);
    document.addEventListener('visibilitychange', this.alCambiarVisibilidad);
    document.addEventListener('pointerdown', this.alTocar);
    this.pedirPantallaEncendida();
    // Con el sonido guardado como activo, crear ya el contexto para saber si el
    // navegador lo dejó suspendido y mostrar "Activar sonido" en ese caso.
    if (this.sonidoActivo()) this.obtenerAudio();
  }

  ngOnDestroy(): void {
    clearInterval(this.timerDatos);
    clearInterval(this.timerReloj);
    document.removeEventListener('visibilitychange', this.alCambiarVisibilidad);
    document.removeEventListener('pointerdown', this.alTocar);
    this.wakeLock?.release().catch(() => {});
    this.audio?.close().catch(() => {});
  }

  color(e: KdsEnvio) {
    return colorEspera(e.created_at, this.ahora());
  }

  minutos(e: KdsEnvio): number {
    return minutosDesde(e.created_at, this.ahora());
  }

  porEnvio(_: number, e: KdsEnvio): number {
    return e.envio_id;
  }

  porReciente(_: number, r: KdsReciente): number {
    return r.id;
  }

  // conservarMensaje: la recarga inmediata tras un error de acción no borra ese
  // error; lo borra la siguiente carga exitosa del sondeo.
  cargar(conservarMensaje = false): void {
    const n = ++this.ultimaSolicitud;
    this.service.listar(this.area).subscribe({
      next: (estado) => {
        if (n !== this.ultimaSolicitud) return; // Respuesta obsoleta: llegó tarde otra más nueva.
        const ids = estado.pendientes.map((p) => p.envio_id);
        // La primera carga no suena: solo los envíos que llegan después.
        if (this.idsAnteriores !== null && enviosNuevos(this.idsAnteriores, ids).length > 0) this.sonar();
        this.idsAnteriores = ids;
        this.pendientes.set(estado.pendientes);
        this.recientes.set(estado.recientes);
        this.sinConexion.set(false);
        if (!conservarMensaje) this.mensaje.set(null);
        this.cargado.set(true);
        this.ahora.set(Date.now());
      },
      error: (err) => {
        if (n !== this.ultimaSolicitud) return; // Respuesta obsoleta: llegó tarde otra más nueva.
        const r = errorDeCarga(err);
        if (!r) return;
        this.sinConexion.set(r.sinConexion);
        if (r.mensaje) this.mensaje.set(r.mensaje);
      },
    });
  }

  marcarItem(id: number): void {
    this.accion(this.service.marcarItem(id, true));
  }

  marcarEnvio(envioId: number): void {
    this.accion(this.service.marcarEnvio(envioId, this.area));
  }

  deshacer(r: KdsReciente): void {
    this.accion(this.service.marcarItem(r.id, false));
  }

  private accion(obs: ReturnType<KdsService['marcarItem']>): void {
    if (this.procesando()) return;
    this.procesando.set(true);
    this.mensaje.set(null);
    obs.subscribe({
      next: () => {
        this.procesando.set(false);
        this.cargar();
      },
      error: (err) => {
        this.procesando.set(false);
        if (err?.status === 0) this.sinConexion.set(true);
        else this.mensaje.set(err?.error?.message ?? 'No se pudo actualizar el pedido.');
        this.cargar(true);
      },
    });
  }

  alternarSonido(): void {
    // Sonido ya elegido pero bloqueado por el navegador: este toque solo lo desbloquea.
    if (this.sonidoActivo() && this.audioBloqueado()) {
      this.reanudarAudio();
      this.sonar();
      return;
    }
    const activo = !this.sonidoActivo();
    this.sonidoActivo.set(activo);
    try {
      localStorage.setItem(CLAVE_SONIDO, activo ? '1' : '0');
    } catch {
      // Sin almacenamiento: solo no se recuerda la preferencia.
    }
    if (activo) {
      // El toque del usuario habilita el audio en el navegador; suena una vez de prueba.
      this.reanudarAudio();
      this.sonar();
    }
  }

  private obtenerAudio(): AudioContext | undefined {
    if (!this.audio) {
      try {
        const ctx = new AudioContext();
        ctx.onstatechange = () => this.audioBloqueado.set(ctx.state === 'suspended');
        this.audio = ctx;
        this.audioBloqueado.set(ctx.state === 'suspended');
      } catch {
        this.audio = undefined;
      }
    }
    return this.audio;
  }

  private reanudarAudio(): void {
    const ctx = this.obtenerAudio();
    if (!ctx || ctx.state !== 'suspended') return;
    ctx
      .resume()
      .then(() => this.audioBloqueado.set(ctx.state === 'suspended'))
      .catch(() => {});
  }

  private sonar(): void {
    if (!this.sonidoActivo()) return;
    const ctx = this.obtenerAudio();
    if (!ctx) return;
    // Si quedó suspendido (recarga sin toques), se intenta reanudar; si el
    // navegador aún no lo permite, el botón sigue mostrando "Activar sonido".
    if (ctx.state === 'suspended') this.reanudarAudio();
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch {
      // Sin audio disponible: se ignora.
    }
  }

  private async pedirPantallaEncendida(): Promise<void> {
    try {
      const wl = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
      if (wl) this.wakeLock = await wl.request('screen');
    } catch {
      this.wakeLock = null;
    }
  }

  salir(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
