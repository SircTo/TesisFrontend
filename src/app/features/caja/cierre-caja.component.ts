import { Component, ElementRef, EventEmitter, Input, Output, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { CajaService } from '../../core/services/caja.service';
import { ToastService } from '../../shared/services/toast.service';
import { ClpPipe } from '../../shared/pipes/clp.pipe';
import { ClpInputDirective } from '../../shared/directives/clp-input.directive';
import { Arqueo, PorTipo, TipoMovimiento, TipoPago } from '../../core/models/caja.model';

@Component({
  selector: 'app-cierre-caja',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ClpPipe, ClpInputDirective],
  template: `
    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

    <!-- Último gasto/retiro de último momento, sin salir del flujo de cierre. -->
    <div class="agregar-gasto">
      <button
        type="button"
        class="ui-btn ui-btn--secondary ui-btn--sm"
        *ngIf="!mostrandoGasto()"
        (click)="mostrandoGasto.set(true)"
      >
        + Agregar gasto o retiro
      </button>

      <form class="form-gasto" [formGroup]="formMovimiento" (ngSubmit)="registrarMovimiento()" *ngIf="mostrandoGasto()">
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
        <div class="acciones">
          <button class="ui-btn ui-btn--secondary" type="button" (click)="cancelarGasto()" [disabled]="registrandoMovimiento()">
            Cancelar
          </button>
          <button class="ui-btn ui-btn--primary" type="submit" [disabled]="formMovimiento.invalid || registrandoMovimiento()">
            {{ registrandoMovimiento() ? 'Registrando…' : 'Registrar' }}
          </button>
        </div>
      </form>
    </div>

    <form [formGroup]="form" (ngSubmit)="confirmar()">
      <p class="ayuda">Ingresa lo contado en caja por cada tipo de pago. La diferencia se recalcula al instante.</p>

      <table class="ui-table ui-table--cards conteo">
        <thead><tr><th></th><th>Teórico</th><th>Contado</th><th>Diferencia</th></tr></thead>
        <tbody>
          <tr>
            <td data-label="">Efectivo</td>
            <td data-label="Teórico" class="mono">{{ arqueo.teorico.por_tipo.efectivo | clp }}</td>
            <td data-label="Contado">
              <input class="ui-control" type="text" inputmode="numeric" appClpInput formControlName="efectivo" />
            </td>
            <td data-label="Diferencia" class="mono" [class.neg]="diferencia().efectivo < 0" [class.pos]="diferencia().efectivo > 0">
              {{ diferencia().efectivo | clp }}
            </td>
          </tr>
          <tr>
            <td data-label="">Tarjeta</td>
            <td data-label="Teórico" class="mono">{{ arqueo.teorico.por_tipo.tarjeta | clp }}</td>
            <td data-label="Contado">
              <input class="ui-control" type="text" inputmode="numeric" appClpInput formControlName="tarjeta" />
            </td>
            <td data-label="Diferencia" class="mono" [class.neg]="diferencia().tarjeta < 0" [class.pos]="diferencia().tarjeta > 0">
              {{ diferencia().tarjeta | clp }}
            </td>
          </tr>
          <tr>
            <td data-label="">Transferencia</td>
            <td data-label="Teórico" class="mono">{{ arqueo.teorico.por_tipo.transferencia | clp }}</td>
            <td data-label="Contado">
              <input class="ui-control" type="text" inputmode="numeric" appClpInput formControlName="transferencia" />
            </td>
            <td data-label="Diferencia" class="mono" [class.neg]="diferencia().transferencia < 0" [class.pos]="diferencia().transferencia > 0">
              {{ diferencia().transferencia | clp }}
            </td>
          </tr>
          <tr class="total">
            <td data-label=""><strong>Total</strong></td>
            <td data-label="Teórico" class="mono"><strong>{{ arqueo.teorico.total | clp }}</strong></td>
            <td data-label="Contado" class="mono"><strong>{{ totalContado() | clp }}</strong></td>
            <td data-label="Diferencia" class="mono" [class.neg]="totalDiferencia() < 0" [class.pos]="totalDiferencia() > 0">
              <strong>{{ totalDiferencia() | clp }}</strong>
            </td>
          </tr>
        </tbody>
      </table>

      <label class="ui-field">
        Observaciones (opcional)
        <textarea class="ui-control" formControlName="observaciones" rows="2"></textarea>
      </label>

      <div class="acciones">
        <button class="ui-btn ui-btn--secondary" type="button" (click)="cancelar.emit()" [disabled]="confirmando()">
          Cancelar
        </button>
        <button class="ui-btn ui-btn--danger" type="submit" [disabled]="form.invalid || confirmando()">
          {{ confirmando() ? 'Confirmando…' : 'Confirmar cierre' }}
        </button>
      </div>
    </form>
  `,
  styles: [
    `
      .agregar-gasto { margin-bottom: 16px; padding-bottom: 16px; border-bottom: 1px dashed var(--color-border); }
      .form-gasto { display: flex; flex-direction: column; gap: 10px; max-width: 340px; }
      .form-gasto .acciones { margin-top: 4px; }
      .ayuda { color: var(--color-muted); font-size: 0.85rem; margin: 0 0 12px; }
      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
      .conteo th:first-child, .conteo td:first-child { text-align: left; }
      .conteo input.ui-control { max-width: 140px; }
      @media (min-width: 761px) {
        .conteo .total td { border-top: 2px solid var(--color-border); }
      }
      @media (max-width: 760px) {
        .conteo input.ui-control { max-width: 130px; text-align: right; }
        // La primera celda (Efectivo / Tarjeta / ... / Total) es el título de la tarjeta.
        .conteo td:first-child { justify-content: flex-start; font-weight: 700; color: var(--color-ink); }
        .conteo td:first-child::before { content: none; }
        .conteo .total { border-width: 2px; }
      }
      .neg { color: var(--color-danger-strong); }
      .pos { color: var(--color-navy); }
      .acciones { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; }
      // Celular: botones a lo ancho, el principal (confirmar/registrar) primero.
      @media (max-width: 480px) {
        .acciones { flex-direction: column-reverse; }
        .acciones .ui-btn { width: 100%; }
      }
    `,
  ],
})
export class CierreCajaComponent {
  private readonly fb = inject(FormBuilder);
  private readonly caja = inject(CajaService);
  private readonly toast = inject(ToastService);

  @Input({ required: true }) arqueo!: Arqueo;
  @Output() cerrado = new EventEmitter<Arqueo>();
  @Output() cancelar = new EventEmitter<void>();

  readonly error = signal<string | null>(null);
  readonly confirmando = signal(false);

  readonly mostrandoGasto = signal(false);
  readonly registrandoMovimiento = signal(false);
  readonly archivoAdjunto = signal<File | null>(null);
  @ViewChild('adjuntoInput') private adjuntoInputRef?: ElementRef<HTMLInputElement>;

  readonly form = this.fb.nonNullable.group({
    efectivo: [null as number | null, [Validators.required, Validators.min(0)]],
    tarjeta: [null as number | null, [Validators.required, Validators.min(0)]],
    transferencia: [null as number | null, [Validators.required, Validators.min(0)]],
    observaciones: [''],
  });

  readonly formMovimiento = this.fb.nonNullable.group({
    tipo: ['gasto' as TipoMovimiento, [Validators.required]],
    tipoPago: ['efectivo' as TipoPago, [Validators.required]],
    monto: [null as number | null, [Validators.required, Validators.min(1)]],
    descripcion: [''],
  });

  // Diferencia calculada en el navegador (sin llamar al backend), recalculada
  // en cada cambio del formulario reactivo.
  diferencia(): PorTipo {
    const v = this.form.getRawValue();
    return {
      efectivo: (v.efectivo ?? 0) - this.arqueo.teorico.por_tipo.efectivo,
      tarjeta: (v.tarjeta ?? 0) - this.arqueo.teorico.por_tipo.tarjeta,
      transferencia: (v.transferencia ?? 0) - this.arqueo.teorico.por_tipo.transferencia,
    };
  }

  totalContado(): number {
    const v = this.form.getRawValue();
    return (v.efectivo ?? 0) + (v.tarjeta ?? 0) + (v.transferencia ?? 0);
  }

  totalDiferencia(): number {
    const d = this.diferencia();
    return d.efectivo + d.tarjeta + d.transferencia;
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

  cancelarGasto(): void {
    this.formMovimiento.reset({ tipo: 'gasto', tipoPago: 'efectivo', monto: null, descripcion: '' });
    this.limpiarAdjunto();
    this.mostrandoGasto.set(false);
  }

  // Registra el gasto/retiro y refresca el arqueo compartido (caja.arqueo()),
  // que fluye de vuelta a este componente por el @Input arqueo del padre —
  // así el teórico mostrado en la tabla de conteo queda al día sin salir del cierre.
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
          this.toast.exito('Movimiento registrado.');
          this.cancelarGasto();
          this.caja.refrescar().subscribe();
        },
        error: (err) => {
          this.registrandoMovimiento.set(false);
          this.error.set(err?.error?.message ?? 'No se pudo registrar el movimiento.');
        },
      });
  }

  confirmar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.confirmando.set(true);
    const v = this.form.getRawValue();
    const conteo = [
      { tipo_pago: 'efectivo' as const, monto_contado: v.efectivo as number },
      { tipo_pago: 'tarjeta' as const, monto_contado: v.tarjeta as number },
      { tipo_pago: 'transferencia' as const, monto_contado: v.transferencia as number },
    ];
    this.caja.cerrar(conteo, v.observaciones || undefined).subscribe({
      next: (arqueoFinal) => {
        this.confirmando.set(false);
        this.toast.exito('Caja cerrada.');
        this.caja.refrescar().subscribe();
        this.cerrado.emit(arqueoFinal);
      },
      error: (err) => {
        this.confirmando.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo cerrar la caja.');
      },
    });
  }
}
