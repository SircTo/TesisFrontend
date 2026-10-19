import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { ZonasMesasService } from './zonas-mesas.service';
import { ComandasService } from '../comandas/comandas.service';
import { Zona } from '../../core/models/zona.model';
import { Mesa } from '../../core/models/mesa.model';
import { AuthService } from '../../core/services/auth.service';
import { CajaService } from '../../core/services/caja.service';
import { EstadoToggleComponent } from '../../shared/components/estado-toggle.component';
import { ComandaPanelComponent } from '../comandas/comanda-panel.component';
import { SelectComponent, SelectOption } from '../../shared/components/select.component';
import { ToastService } from '../../shared/services/toast.service';
import { PlanoMesasComponent } from './plano-mesas.component';
import {
  Celda,
  MesaUbicada,
  aPosiciones,
  fusionarGuardadas,
  mesasDelPlano,
  moverMesa,
  recortar,
  sincronizarEdicion,
  ubicarMesas,
  zonasDelPlano,
} from './plano.util';

// Última zona abierta en este dispositivo.
const CLAVE_ZONA = 'mesas.zonaSeleccionada';

// Refresco del plano para ver a tiempo las mesas con productos listos.
const PLANO_INTERVALO_MS = 10000;

@Component({
  selector: 'app-zonas-mesas',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, EstadoToggleComponent, ComandaPanelComponent, SelectComponent, PlanoMesasComponent],
  template: `
    <div class="head">
      <h2>Zonas y mesas</h2>
      <p class="sub">Plano del local. Toca una mesa para tomar o ver su pedido.</p>
    </div>
    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

    <div class="barra">
      <div class="tabs" role="tablist" *ngIf="zonasPlano().length > 0">
        <button
          type="button"
          role="tab"
          class="tab"
          *ngFor="let z of zonasPlano()"
          [class.on]="zonaSel() === z.id"
          [attr.aria-selected]="zonaSel() === z.id"
          [disabled]="editando()"
          (click)="seleccionarZona(z.id)"
        >
          {{ z.nombre }}
          <span class="inactiva" *ngIf="z.estado !== 'activo'">(inactiva)</span>
          <span class="contador" *ngIf="abiertasEn(z.id) > 0">{{ abiertasEn(z.id) }}</span>
        </button>
      </div>
      <div
        class="acciones-plano"
        *ngIf="auth.tieneRol('administrador') && zonaActual()?.estado === 'activo' && (editando() || mesasZona().length > 0)"
      >
        <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" *ngIf="!editando()" (click)="entrarEdicion()">
          Editar plano
        </button>
        <ng-container *ngIf="editando()">
          <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" [disabled]="guardandoPlano()" (click)="cancelarEdicion()">
            Cancelar
          </button>
          <button type="button" class="ui-btn ui-btn--primary ui-btn--sm" [disabled]="guardandoPlano()" (click)="guardarPlano()">
            {{ guardandoPlano() ? 'Guardando…' : 'Guardar' }}
          </button>
        </ng-container>
      </div>
    </div>
    <p class="ayuda" *ngIf="editando()">Arrastra las mesas a su lugar. Si sueltas una sobre otra, intercambian posición.</p>

    <div class="canvas">
      <app-plano-mesas
        *ngIf="ubicadas().length > 0"
        [ubicadas]="ubicadas()"
        [editando]="editando()"
        (mesaTocada)="abrirMesa($event)"
        (moverMesa)="onMoverMesa($event)"
      ></app-plano-mesas>
      <p class="empty" *ngIf="zonaSel() !== null && ubicadas().length === 0">No hay mesas en esta zona.</p>
      <p class="empty" *ngIf="zonasPlano().length === 0">No hay zonas activas.</p>
    </div>

    <div class="legend">
      <span><i class="dot libre"></i> Libre</span>
      <span><i class="dot ocupada"></i> Ocupada</span>
      <span><i class="dot pagando"></i> Pagando</span>
    </div>

    <!-- Panel de comanda (bottom sheet) al tocar una mesa -->
    <div class="sheet-backdrop" [class.cerrando]="cerrando()" *ngIf="panelComandaId() !== null" (click)="cerrarPanel()">
      <div
        class="sheet"
        [class.mostrar]="panelListo()"
        [class.cerrando]="cerrando()"
        (animationend)="onSheetAnimationEnd()"
        (click)="$event.stopPropagation()"
      >
        <app-comanda-panel
          [comandaId]="panelComandaId()!"
          [mesaNumero]="panelMesaNumero()"
          (cerrar)="cerrarPanel()"
          (cambiado)="onComandaCambiada()"
          (listo)="panelListo.set(true)"
        ></app-comanda-panel>
      </div>
    </div>

    <!-- Administración (solo administrador) -->
    <section class="admin" *ngIf="auth.tieneRol('administrador')">
      <h3>Administración</h3>
      <div class="cols">
        <div class="ui-card">
          <h4>Nueva mesa</h4>
          <form [formGroup]="formMesa" (ngSubmit)="crearMesa()">
            <label class="ui-field">Número <input class="ui-control" type="number" inputmode="numeric" formControlName="numero" /></label>
            <label class="ui-field">
              Zona
              <app-select [options]="zonaOptions()" placeholder="Selecciona una zona" formControlName="zonaId"></app-select>
            </label>
            <button class="ui-btn ui-btn--primary" type="submit" [disabled]="creandoMesa()">
              {{ creandoMesa() ? 'Creando…' : 'Crear mesa' }}
            </button>
          </form>
        </div>

        <div class="ui-card">
          <h4>Nueva zona</h4>
          <form [formGroup]="formZona" (ngSubmit)="crearZona()">
            <label class="ui-field">Nombre <input class="ui-control" formControlName="nombre" /></label>
            <label class="ui-field">Descripción <input class="ui-control" formControlName="descripcion" /></label>
            <button class="ui-btn ui-btn--primary" type="submit" [disabled]="creandoZona()">
              {{ creandoZona() ? 'Creando…' : 'Crear zona' }}
            </button>
          </form>
        </div>
      </div>

      <div class="ui-card">
        <h4>Zonas</h4>
        <table class="ui-table ui-table--cards">
          <thead><tr><th>Nombre</th><th>Descripción</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            <tr *ngFor="let z of zonas()">
              <td data-label="Nombre">{{ z.nombre }}</td>
              <td data-label="Descripción">{{ z.descripcion || '—' }}</td>
              <td data-label="Estado"><span class="ui-badge" [class.ui-badge--muted]="z.estado !== 'activo'">{{ z.estado }}</span></td>
              <td data-label="Activar">
                <app-estado-toggle
                  [activo]="z.estado === 'activo'"
                  [disabled]="alternandoZonaId() === z.id"
                  (toggle)="alternarEstadoZona(z)"
                ></app-estado-toggle>
              </td>
            </tr>
            <tr *ngIf="zonas().length === 0"><td colspan="4" class="ui-cell-full">No hay zonas.</td></tr>
          </tbody>
        </table>
      </div>

      <div class="ui-card">
        <h4>Mesas</h4>
        <table class="ui-table ui-table--cards">
          <thead><tr><th>Número</th><th>Zona</th><th>Ocupación</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            <tr *ngFor="let m of mesas()">
              <td data-label="Número">{{ m.numero }}</td>
              <td data-label="Zona">{{ nombreZona(m.zona_id) }}</td>
              <td data-label="Ocupación"><span class="ui-badge" [class.ui-badge--muted]="m.estado !== 'libre'">{{ m.estado }}</span></td>
              <td data-label="Estado"><span class="ui-badge" [class.ui-badge--muted]="!m.activa">{{ m.activa ? 'activa' : 'inactiva' }}</span></td>
              <td data-label="Activar">
                <app-estado-toggle
                  [activo]="m.activa"
                  [disabled]="alternandoMesaId() === m.id"
                  (toggle)="alternarEstadoMesa(m)"
                ></app-estado-toggle>
              </td>
            </tr>
            <tr *ngIf="mesas().length === 0"><td colspan="5" class="ui-cell-full">No hay mesas.</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: [
    `
      .head { margin-bottom: 14px; }
      h2 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
      .sub { margin: 4px 0 0; color: var(--color-muted); font-size: 0.9rem; }

      .canvas {
        background-color: var(--color-canvas);
        background-image: radial-gradient(var(--color-muted-2) 1px, transparent 1.4px);
        background-size: 18px 18px;
        border: 1px solid var(--color-border); border-radius: var(--radius-md);
        padding: 20px; overflow: hidden;
      }
      @media (max-width: 620px) { .canvas { padding: 12px; } }

      .barra {
        display: flex; align-items: center; justify-content: space-between;
        gap: 10px; flex-wrap: wrap; margin-bottom: 12px;
      }
      .tabs { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; flex: 1 1 auto; min-width: 0; }
      .tab {
        flex: 0 0 auto; min-height: 44px; padding: 0 16px;
        display: inline-flex; align-items: center; gap: 8px;
        border: 1px solid var(--color-border); border-radius: var(--radius-sm);
        background: var(--color-surface); color: var(--color-ink-2);
        font: inherit; font-size: 0.9rem; font-weight: 600; cursor: pointer;
      }
      .tab.on { background: var(--color-navy); border-color: var(--color-navy); color: #fff; }
      .tab:disabled { cursor: not-allowed; opacity: 0.55; }
      .tab.on:disabled { opacity: 1; }
      .contador {
        min-width: 22px; height: 22px; padding: 0 6px;
        display: inline-flex; align-items: center; justify-content: center;
        border-radius: var(--radius-pill);
        background: var(--color-navy); color: #fff; font-size: 0.75rem; font-weight: 700;
      }
      .tab.on .contador { background: #fff; color: var(--color-navy); }
      .inactiva { font-size: 0.78rem; font-weight: 500; opacity: 0.8; }
      .acciones-plano { display: flex; gap: 8px; }
      .ayuda { margin: 0 0 10px; font-size: 0.85rem; color: var(--color-muted); }
      .empty { color: var(--color-muted); font-size: 0.9rem; margin: 8px 2px 0; }

      .legend { display: flex; gap: 16px; flex-wrap: wrap; margin: 12px 2px 0; font-size: 0.82rem; color: var(--color-muted); }
      .legend span { display: inline-flex; align-items: center; gap: 7px; }
      .dot { width: 13px; height: 13px; border-radius: 4px; border: 1px solid var(--color-border); }
      .dot.libre { background: var(--color-surface); }
      .dot.ocupada { background: var(--color-occupied); border-color: var(--color-navy); }
      .dot.pagando { background: var(--color-danger-bg); border-color: var(--color-danger); }

      .admin { margin-top: 28px; border-top: 1px solid var(--color-border); padding-top: 20px; }
      h3 { font-size: 1.05rem; font-weight: 700; margin: 0 0 14px; }
      h4 { font-size: 0.9rem; font-weight: 700; margin: 0 0 12px; }
      .cols { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; margin-bottom: 14px; }
      @media (max-width: 620px) { .cols { grid-template-columns: 1fr; } }

      // Formularios dentro de las tarjetas de administración
      .ui-card form { display: flex; flex-direction: column; gap: 10px; }
      .ui-card form .ui-btn { align-self: flex-start; }

      // Bottom sheet del panel de comanda
      @keyframes slideUpBottomSheet {
        0% { transform: translateY(100%); opacity: 0.5; }
        100% { transform: translateY(0); opacity: 1; }
      }
      @keyframes fadeInBackdrop {
        0% { opacity: 0; }
        100% { opacity: 1; }
      }
      @keyframes slideDownBottomSheet {
        0% { transform: translateY(0); opacity: 1; }
        100% { transform: translateY(100%); opacity: 0.5; }
      }
      @keyframes fadeOutBackdrop {
        0% { opacity: 1; }
        100% { opacity: 0; }
      }
      .sheet-backdrop {
        position: fixed; inset: 0; z-index: 50; background: rgba(15, 23, 42, 0.4);
        display: flex; align-items: flex-end;
        animation: fadeInBackdrop 0.25s ease-out forwards;
      }
      .sheet {
        // dvh: en el celular descuenta la barra del navegador (vh no lo hace).
        width: 100%; max-height: 85vh; max-height: 85dvh; overflow-y: auto; overscroll-behavior: contain;
        background: var(--color-surface); border-radius: 16px 16px 0 0;
        box-shadow: var(--shadow-overlay); padding: 18px;
        // Nace oculto abajo; desliza recién cuando el panel avisa que cargó (.mostrar).
        transform: translateY(100%); opacity: 0;
      }
      .sheet.mostrar {
        animation: slideUpBottomSheet 0.38s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
      }
      // Cierre: baja el sheet y desvanece el fondo (gana sobre .mostrar por ir después).
      .sheet.cerrando {
        animation: slideDownBottomSheet 0.3s cubic-bezier(0.4, 0, 0.9, 0.5) forwards;
      }
      .sheet-backdrop.cerrando {
        animation: fadeOutBackdrop 0.3s ease-out forwards;
      }
      @media (min-width: 720px) {
        .sheet-backdrop { align-items: center; justify-content: center; padding: 24px; }
        .sheet { max-width: 640px; max-height: 88vh; max-height: 88dvh; border-radius: var(--radius-md); }
      }

      @media (prefers-reduced-motion: reduce) {
        * { transition: none !important; }
        .sheet-backdrop { animation: none !important; }
        .sheet { animation: none !important; transform: none; opacity: 1; }
      }
    `,
  ],
})
export class ZonasMesasComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ZonasMesasService);
  private readonly comandas = inject(ComandasService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);
  readonly caja = inject(CajaService);

  private timerPlano?: ReturnType<typeof setInterval>;

  readonly zonas = signal<Zona[]>([]);

  zonaOptions(): SelectOption[] {
    return this.zonas().map((z) => ({ value: z.id, label: z.nombre }));
  }
  readonly mesas = signal<Mesa[]>([]);
  readonly error = signal<string | null>(null);

  // Plano: zona seleccionada y modo edición (solo administrador).
  readonly zonaSel = signal<number | null>(null);
  readonly editando = signal(false);
  readonly edicion = signal<MesaUbicada[]>([]);
  readonly guardandoPlano = signal(false);

  readonly zonasPlano = computed(() => zonasDelPlano(this.zonas(), this.mesas()));
  readonly zonaActual = computed(() => this.zonasPlano().find((z) => z.id === this.zonaSel()));
  readonly mesasZona = computed(() => mesasDelPlano(this.zonaActual(), this.mesas()));
  readonly ubicadas = computed(() => (this.editando() ? this.edicion() : ubicarMesas(this.mesasZona())));

  // Panel de comanda (bottom sheet)
  readonly panelComandaId = signal<number | null>(null);
  readonly panelMesaNumero = signal<number | undefined>(undefined);
  readonly panelListo = signal(false);
  readonly cerrando = signal(false);

  readonly creandoZona = signal(false);
  readonly creandoMesa = signal(false);
  readonly alternandoZonaId = signal<number | null>(null);
  readonly alternandoMesaId = signal<number | null>(null);

  readonly formZona = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    descripcion: [''],
  });

  readonly formMesa = this.fb.nonNullable.group({
    numero: [null as number | null, [Validators.required, Validators.min(1)]],
    zonaId: [null as number | null, [Validators.required]],
  });

  ngOnInit(): void {
    this.cargarZonas();
    this.cargarMesas();
    this.caja.refrescar().subscribe({ error: () => {} });

    // Mientras el panel de una comanda está abierto no se refresca (lo hace al cerrarlo).
    this.timerPlano = setInterval(() => {
      if (!document.hidden && this.panelComandaId() === null) this.cargarMesas();
    }, PLANO_INTERVALO_MS);
  }

  ngOnDestroy(): void {
    clearInterval(this.timerPlano);
    this.bloquearScrollFondo(false);
  }

  // Con el panel abierto la página de atrás no debe moverse al deslizar dentro del sheet.
  private bloquearScrollFondo(bloquear: boolean): void {
    document.body.style.overflow = bloquear ? 'hidden' : '';
  }

  private mostrarPanel(comandaId: number): void {
    this.panelComandaId.set(comandaId);
    this.bloquearScrollFondo(true);
  }

  seleccionarZona(id: number): void {
    if (this.editando()) return;
    this.zonaSel.set(id);
    try {
      localStorage.setItem(CLAVE_ZONA, String(id));
    } catch {
      // Sin almacenamiento (modo privado): solo no se recuerda la zona.
    }
  }

  // Mantiene la zona actual si sigue en el plano; si no, la recordada o la primera.
  private elegirZonaInicial(): void {
    // La zona en edición dejó de estar activa: no hay plano que guardar.
    if (this.editando() && this.zonaActual()?.estado !== 'activo') this.editando.set(false);
    const activas = this.zonasPlano();
    if (activas.some((z) => z.id === this.zonaSel())) return;
    this.editando.set(false);
    let guardada: number | null = null;
    try {
      guardada = Number(localStorage.getItem(CLAVE_ZONA));
    } catch {
      guardada = null;
    }
    const zona = activas.find((z) => z.id === guardada) ?? activas[0];
    this.zonaSel.set(zona ? zona.id : null);
  }

  abiertasEn(zonaId: number): number {
    return this.mesas().filter((m) => m.activa && m.zona_id === zonaId && m.estado !== 'libre').length;
  }

  entrarEdicion(): void {
    this.edicion.set(ubicarMesas(this.mesasZona()));
    this.editando.set(true);
  }

  onMoverMesa(e: { mesaId: number; destino: Celda }): void {
    this.edicion.update((u) => moverMesa(u, e.mesaId, e.destino));
  }

  cancelarEdicion(): void {
    this.editando.set(false);
  }

  // Si falla, se queda en modo edición sin perder lo movido.
  guardarPlano(): void {
    const zonaId = this.zonaSel();
    if (zonaId === null || this.guardandoPlano()) return;
    this.error.set(null);
    this.guardandoPlano.set(true);
    this.service.guardarPlano(zonaId, aPosiciones(recortar(this.edicion()))).subscribe({
      next: (actualizadas) => {
        this.mesas.update((ms) => fusionarGuardadas(ms, actualizadas));
        this.guardandoPlano.set(false);
        this.editando.set(false);
        this.toast.exito('Plano guardado.');
      },
      error: (err) => {
        this.guardandoPlano.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo guardar el plano.');
      },
    });
  }

  // Al tocar una mesa: crear comanda (si libre) o abrir la activa (si ocupada).
  abrirMesa(m: Mesa): void {
    if (!this.auth.tieneRol('garzon', 'administrador')) return;
    if (m.estado === 'libre' && this.caja.cargada() && !this.caja.abierta()) {
      const mensaje = 'Caja cerrada — ábrela para comenzar a tomar pedidos.';
      this.error.set(mensaje);
      queueMicrotask(() => {
        document.querySelector('.ui-alert')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    this.error.set(null);
    this.panelListo.set(false);
    this.cerrando.set(false);
    this.panelMesaNumero.set(m.numero);

    if (m.estado === 'libre') {
      this.comandas.crear({ mesa_id: m.id }).subscribe({
        next: (c) => {
          this.mostrarPanel(c.id);
          this.cargarMesas();
        },
        error: (err) => this.error.set(err?.error?.message ?? 'No se pudo crear la comanda.'),
      });
    } else {
      this.comandas.buscarPorMesa(m.id).subscribe({
        next: (lista) => {
          const activa = lista.find(
            (c) => c.estado === 'abierta' || c.estado === 'en_preparacion' || c.estado === 'entregada'
          );
          if (activa) this.mostrarPanel(activa.id);
          else this.error.set('No se encontró una comanda activa para esta mesa.');
        },
        error: (err) => this.error.set(err?.error?.message ?? 'No se pudo abrir la comanda.'),
      });
    }
  }

  // Inicia el cierre: desliza el sheet hacia abajo y recién al terminar lo desmonta.
  cerrarPanel(): void {
    if (this.cerrando()) return;
    // Sin animación (aún oculto, o el usuario prefiere menos movimiento) → cerrar directo.
    if (!this.panelListo() || this.sinMovimiento()) {
      this.finalizarCierre();
      return;
    }
    this.cerrando.set(true);
  }

  private sinMovimiento(): boolean {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  // Fin de la animación de salida (slideDownBottomSheet) → quitar el panel del DOM.
  onSheetAnimationEnd(): void {
    if (this.cerrando()) this.finalizarCierre();
  }

  private finalizarCierre(): void {
    this.panelComandaId.set(null);
    this.bloquearScrollFondo(false);
    this.panelListo.set(false);
    this.cerrando.set(false);
    this.cargarMesas();
  }

  onComandaCambiada(): void {
    this.cargarMesas();
  }

  nombreZona(id: number): string {
    return this.zonas().find((z) => z.id === id)?.nombre ?? '—';
  }

  cargarZonas(): void {
    this.service.listarZonas().subscribe({
      next: (lista) => {
        this.zonas.set(lista);
        this.elegirZonaInicial();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las zonas.'),
    });
  }

  cargarMesas(): void {
    this.service.listarMesas().subscribe({
      next: (lista) => {
        this.mesas.set(lista);
        // Las zonas inactivas aparecen o desaparecen según tengan mesas en uso.
        this.elegirZonaInicial();
        // Si se recargan las mesas mientras se edita, la copia de edición se pone al día.
        if (this.editando()) {
          if (this.mesasZona().length === 0) this.editando.set(false);
          else this.edicion.update((u) => sincronizarEdicion(u, this.mesasZona()));
        }
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las mesas.'),
    });
  }

  crearZona(): void {
    if (this.formZona.invalid) {
      this.formZona.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.creandoZona.set(true);
    this.service.crearZona(this.formZona.getRawValue()).subscribe({
      next: () => {
        this.creandoZona.set(false);
        this.formZona.reset();
        this.cargarZonas();
        this.toast.exito('Zona creada.');
      },
      error: (err) => {
        this.creandoZona.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo crear la zona.');
      },
    });
  }

  alternarEstadoZona(z: Zona): void {
    if (this.alternandoZonaId() !== null) return;
    const estado = z.estado === 'activo' ? 'inactivo' : 'activo';
    this.error.set(null);
    this.alternandoZonaId.set(z.id);
    this.service.actualizarZona(z.id, { estado }).subscribe({
      next: () => {
        this.alternandoZonaId.set(null);
        this.cargarZonas();
        this.toast.exito(estado === 'activo' ? 'Zona activada.' : 'Zona desactivada.');
      },
      error: (err) => {
        this.alternandoZonaId.set(null);
        this.error.set(err?.error?.message ?? 'No se pudo cambiar el estado de la zona.');
      },
    });
  }

  alternarEstadoMesa(m: Mesa): void {
    if (this.alternandoMesaId() !== null) return;
    const activa = !m.activa;
    this.error.set(null);
    this.alternandoMesaId.set(m.id);
    this.service.actualizarMesa(m.id, { activa }).subscribe({
      next: () => {
        this.alternandoMesaId.set(null);
        this.cargarMesas();
        this.toast.exito(activa ? 'Mesa activada.' : 'Mesa desactivada.');
      },
      error: (err) => {
        this.alternandoMesaId.set(null);
        this.error.set(err?.error?.message ?? 'No se pudo cambiar el estado de la mesa.');
      },
    });
  }

  crearMesa(): void {
    if (this.formMesa.invalid) {
      this.formMesa.markAllAsTouched();
      return;
    }
    const { numero, zonaId } = this.formMesa.getRawValue();
    this.error.set(null);
    this.creandoMesa.set(true);
    this.service.crearMesa({ numero: numero as number, zona_id: zonaId as number }).subscribe({
      next: () => {
        this.creandoMesa.set(false);
        this.formMesa.reset();
        this.cargarMesas();
        this.toast.exito('Mesa creada.');
      },
      error: (err) => {
        this.creandoMesa.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo crear la mesa.');
      },
    });
  }
}
