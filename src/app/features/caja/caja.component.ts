import { Component, ElementRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { CajaService } from '../../core/services/caja.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../shared/services/toast.service';
import { ClpPipe } from '../../shared/pipes/clp.pipe';
import { ClpInputDirective } from '../../shared/directives/clp-input.directive';
import { Arqueo, CajaMovimiento, TipoMovimiento, TipoPago } from '../../core/models/caja.model';
import { CierreCajaComponent } from './cierre-caja.component';

@Component({
  selector: 'app-caja',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, ClpPipe, ClpInputDirective, CierreCajaComponent],
  template: `
    <div class="head">
      <h2>Caja</h2>
      <p class="sub">Apertura, movimientos y cierre de la caja del turno.</p>
      <a
        class="ui-btn ui-btn--secondary ui-btn--sm"
        *ngIf="auth.tieneRol('administrador', 'jefe_cocina')"
        routerLink="/caja/historial"
      >
        Ver historial de arqueos
      </a>
    </div>
    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

    <!-- Sin caja abierta: formulario de apertura -->
    <div class="ui-card" *ngIf="!caja.abierta()">
      <h3>Abrir caja</h3>
      <p class="ultimo-cierre" *ngIf="caja.ultimoCierre() as u">
        La caja anterior (#{{ u.numero }}) se cerró el {{ u.cierre_at | date: 'dd/MM/yyyy HH:mm' }}
        con {{ u.monto_contado_efectivo | clp }} en efectivo.
        <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" (click)="usarUltimoMonto(u.monto_contado_efectivo)">
          Usar este monto
        </button>
      </p>
      <form [formGroup]="formApertura" (ngSubmit)="abrir()">
        <label class="ui-field">
          Monto inicial (efectivo)
          <input class="ui-control" type="text" inputmode="numeric" appClpInput formControlName="montoInicial" />
        </label>
        <button class="ui-btn ui-btn--primary" type="submit" [disabled]="abriendo()">
          {{ abriendo() ? 'Abriendo…' : 'Abrir caja' }}
        </button>
      </form>
    </div>

    <!-- Con caja abierta: resumen + movimientos -->
    <ng-container *ngIf="caja.abierta() && caja.arqueo() as a">
      <div class="resumen ui-card">
        <h3>Resumen de la sesión #{{ a.numero }}</h3>
        <div class="grid">
          <div class="celda"><span class="etq">Ingresos</span><span class="val mono">{{ a.ingresos.total | clp }}</span></div>
          <div class="celda"><span class="etq">Egresos</span><span class="val mono">{{ a.egresos.total | clp }}</span></div>
          <div class="celda"><span class="etq">Teórico en caja</span><span class="val mono"><strong>{{ a.teorico.total | clp }}</strong></span></div>
        </div>
        <table class="ui-table ui-table--cards por-tipo">
          <thead><tr><th></th><th>Efectivo</th><th>Tarjeta</th><th>Transferencia</th></tr></thead>
          <tbody>
            <tr><td data-label="">Ingresos</td><td data-label="Efectivo" class="mono">{{ a.ingresos.por_tipo.efectivo | clp }}</td><td data-label="Tarjeta" class="mono">{{ a.ingresos.por_tipo.tarjeta | clp }}</td><td data-label="Transferencia" class="mono">{{ a.ingresos.por_tipo.transferencia | clp }}</td></tr>
            <tr><td data-label="">Egresos</td><td data-label="Efectivo" class="mono">{{ a.egresos.por_tipo.efectivo | clp }}</td><td data-label="Tarjeta" class="mono">{{ a.egresos.por_tipo.tarjeta | clp }}</td><td data-label="Transferencia" class="mono">{{ a.egresos.por_tipo.transferencia | clp }}</td></tr>
            <tr><td data-label=""><strong>Teórico</strong></td><td data-label="Efectivo" class="mono"><strong>{{ a.teorico.por_tipo.efectivo | clp }}</strong></td><td data-label="Tarjeta" class="mono"><strong>{{ a.teorico.por_tipo.tarjeta | clp }}</strong></td><td data-label="Transferencia" class="mono"><strong>{{ a.teorico.por_tipo.transferencia | clp }}</strong></td></tr>
          </tbody>
        </table>
      </div>

      <div class="ui-card" *ngIf="auth.tieneRol('administrador', 'jefe_cocina')">
        <h3>Registrar gasto o retiro</h3>
        <form [formGroup]="formMovimiento" (ngSubmit)="registrarMovimiento()">
          <label class="ui-field">
            Tipo
            <select class="ui-control" formControlName="tipo" (change)="alCambiarTipoMovimiento()">
              <option value="gasto">Gasto</option>
              <option value="retiro">Retiro</option>
            </select>
          </label>
          <label class="ui-field">
            Tipo de pago
            <select class="ui-control" formControlName="tipoPago">
              <option value="efectivo">Efectivo</option>
              <option value="tarjeta">Tarjeta</option>
              <option value="transferencia">Transferencia</option>
            </select>
          </label>
          <label class="ui-field">
            Monto
            <input class="ui-control" type="text" inputmode="numeric" appClpInput formControlName="monto" />
          </label>
          <label class="ui-field">
            Descripción (opcional)
            <input class="ui-control" type="text" formControlName="descripcion" />
          </label>
          <label class="ui-field" *ngIf="formMovimiento.value.tipo === 'gasto'">
            Adjuntar boleta (opcional)
            <input
              #adjuntoInput
              class="ui-control"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              (change)="onArchivoSeleccionado($event)"
            />
          </label>
          <button class="ui-btn ui-btn--primary" type="submit" [disabled]="registrandoMovimiento()">
            {{ registrandoMovimiento() ? 'Registrando…' : 'Registrar' }}
          </button>
        </form>
      </div>

      <div class="ui-card">
        <h3>Movimientos de la sesión</h3>
        <table class="ui-table ui-table--cards">
          <thead><tr><th>Tipo</th><th>Tipo de pago</th><th>Monto</th><th>Descripción</th><th>Boleta</th><th>Fecha</th></tr></thead>
          <tbody>
            <tr *ngFor="let m of movimientos()">
              <td data-label="Tipo" class="cap">{{ m.tipo }}</td>
              <td data-label="Tipo de pago" class="cap">{{ m.tipo_pago }}</td>
              <td data-label="Monto" class="mono">{{ m.monto | clp }}</td>
              <td data-label="Descripción">{{ m.descripcion || '—' }}</td>
              <td data-label="Boleta">
                <button
                  type="button"
                  class="ui-btn ui-btn--secondary ui-btn--sm"
                  *ngIf="m.tiene_adjunto"
                  (click)="verBoleta(m.id)"
                >
                  Ver boleta
                </button>
                <span *ngIf="!m.tiene_adjunto">—</span>
              </td>
              <td data-label="Fecha">{{ m.created_at | date: 'dd/MM/yyyy HH:mm' }}</td>
            </tr>
            <tr *ngIf="movimientos().length === 0">
              <td colspan="6" class="muted ui-cell-full">{{ cargandoMovimientos() ? 'Cargando…' : 'Sin movimientos registrados.' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="ui-card">
        <h3>Cierre caja banco</h3>
        <button class="ui-btn ui-btn--danger" type="button" *ngIf="!mostrandoCierre()" (click)="mostrandoCierre.set(true)">
          Iniciar cierre de caja
        </button>
        <app-cierre-caja
          *ngIf="mostrandoCierre()"
          [arqueo]="a"
          (cancelar)="mostrandoCierre.set(false)"
          (cerrado)="alCerrarCaja($event)"
        ></app-cierre-caja>
      </div>
    </ng-container>
  `,
  styles: [
    `
      .head { margin-bottom: 14px; display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
      h2 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
      .sub { margin: 4px 0 0; color: var(--color-muted); font-size: 0.9rem; }
      h3 { font-size: 1.05rem; font-weight: 700; margin: 0 0 12px; }

      .ui-card { margin-bottom: 16px; }
      .ui-card form { display: flex; flex-direction: column; gap: 10px; max-width: 340px; }
      .ui-card form .ui-btn { align-self: flex-start; }

      .ultimo-cierre {
        display: flex; align-items: center; flex-wrap: wrap; gap: 10px;
        margin: 0 0 14px; padding: 10px 12px; border-radius: var(--radius-sm);
        background: var(--color-canvas); border: 1px solid var(--color-border);
        font-size: 0.88rem; color: var(--color-muted);
      }

      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
      .cap { text-transform: capitalize; }
      .muted { color: var(--color-muted); font-size: 0.9rem; }

      .resumen .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 16px; }
      .resumen .celda { display: flex; flex-direction: column; gap: 4px; }
      .resumen .etq { font-size: 0.78rem; color: var(--color-muted); text-transform: uppercase; letter-spacing: 0.03em; }
      .resumen .val { font-size: 1.1rem; }
      @media (max-width: 560px) { .resumen .grid { grid-template-columns: 1fr; } }

      .por-tipo th:first-child, .por-tipo td:first-child { text-align: left; }
      // En tarjeta, la primera celda (Ingresos / Egresos / Teórico) es el título de la tarjeta.
      @media (max-width: 760px) {
        .por-tipo td:first-child { justify-content: flex-start; font-weight: 700; color: var(--color-ink); }
        .por-tipo td:first-child::before { content: none; }
      }
    `,
  ],
})
export class CajaComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  readonly caja = inject(CajaService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly error = signal<string | null>(null);
  readonly abriendo = signal(false);
  readonly registrandoMovimiento = signal(false);
  readonly movimientos = signal<CajaMovimiento[]>([]);
  readonly cargandoMovimientos = signal(false);
  readonly mostrandoCierre = signal(false);
  readonly archivoAdjunto = signal<File | null>(null);
  @ViewChild('adjuntoInput') private adjuntoInputRef?: ElementRef<HTMLInputElement>;

  readonly formApertura = this.fb.nonNullable.group({
    montoInicial: [null as number | null, [Validators.required, Validators.min(0)]],
  });

  readonly formMovimiento = this.fb.nonNullable.group({
    tipo: ['gasto' as TipoMovimiento, [Validators.required]],
    tipoPago: ['efectivo' as TipoPago, [Validators.required]],
    monto: [null as number | null, [Validators.required, Validators.min(1)]],
    descripcion: [''],
  });

  ngOnInit(): void {
    this.error.set(null);
    this.caja.refrescar().subscribe({
      next: () => this.cargarMovimientosSiCorresponde(),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cargar el estado de la caja.'),
    });
  }

  private cargarMovimientosSiCorresponde(): void {
    const sesion = this.caja.sesion();
    if (!sesion) return;
    this.cargandoMovimientos.set(true);
    this.caja.listarMovimientos(sesion.id).subscribe({
      next: (lista) => {
        this.movimientos.set(lista);
        this.cargandoMovimientos.set(false);
      },
      error: (err) => {
        this.cargandoMovimientos.set(false);
        this.error.set(err?.error?.message ?? 'No se pudieron cargar los movimientos.');
      },
    });
  }

  // Precarga el monto inicial con el efectivo contado en el cierre anterior;
  // el usuario lo puede editar igual antes de confirmar la apertura.
  usarUltimoMonto(monto: number | null): void {
    if (monto === null) return;
    this.formApertura.patchValue({ montoInicial: monto });
  }

  abrir(): void {
    if (this.formApertura.invalid) {
      this.formApertura.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.abriendo.set(true);
    const { montoInicial } = this.formApertura.getRawValue();
    this.caja.abrir(montoInicial as number).subscribe({
      next: () => {
        this.abriendo.set(false);
        this.formApertura.reset();
        this.toast.exito('Caja abierta.');
        this.caja.refrescar().subscribe(() => this.cargarMovimientosSiCorresponde());
      },
      error: (err) => {
        this.abriendo.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo abrir la caja.');
      },
    });
  }

  onArchivoSeleccionado(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0] ?? null;
    if (archivo && archivo.size > 5 * 1024 * 1024) {
      this.error.set('La boleta no puede superar los 5MB.');
      input.value = '';
      this.archivoAdjunto.set(null);
      return;
    }
    this.archivoAdjunto.set(archivo);
  }

  alCambiarTipoMovimiento(): void {
    if (this.formMovimiento.value.tipo !== 'gasto') this.limpiarAdjunto();
  }

  private limpiarAdjunto(): void {
    this.archivoAdjunto.set(null);
    if (this.adjuntoInputRef) this.adjuntoInputRef.nativeElement.value = '';
  }

  verBoleta(movimientoId: number): void {
    this.caja.obtenerAdjunto(movimientoId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const ventana = window.open(url, '_blank');
        if (!ventana) {
          this.error.set('No se pudo abrir la boleta. Habilita las ventanas emergentes para este sitio.');
        }
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cargar la boleta.'),
    });
  }

  registrarMovimiento(): void {
    if (this.formMovimiento.invalid) {
      this.formMovimiento.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.registrandoMovimiento.set(true);
    const { tipo, tipoPago, monto, descripcion } = this.formMovimiento.getRawValue();
    const archivo = tipo === 'gasto' ? this.archivoAdjunto() ?? undefined : undefined;
    this.caja
      .registrarMovimiento(
        { tipo, tipo_pago: tipoPago, monto: monto as number, descripcion: descripcion || undefined },
        archivo
      )
      .subscribe({
        next: () => {
          this.registrandoMovimiento.set(false);
          this.formMovimiento.reset({ tipo: 'gasto', tipoPago: 'efectivo', monto: null, descripcion: '' });
          this.limpiarAdjunto();
          this.toast.exito('Movimiento registrado.');
          this.caja.refrescar().subscribe();
          this.cargarMovimientosSiCorresponde();
        },
        error: (err) => {
          this.registrandoMovimiento.set(false);
          this.error.set(err?.error?.message ?? 'No se pudo registrar el movimiento.');
        },
      });
  }

  alCerrarCaja(arqueoFinal: Arqueo): void {
    this.mostrandoCierre.set(false);
    // El detalle del arqueo (historial) está restringido a administrador/jefe_cocina;
    // un garzón que cierra la caja no puede navegar a verlo, solo confirmar el cierre.
    if (this.auth.tieneRol('administrador', 'jefe_cocina')) {
      this.router.navigate(['/caja/arqueo', arqueoFinal.numero]);
    } else {
      this.caja.refrescar().subscribe();
    }
  }
}
