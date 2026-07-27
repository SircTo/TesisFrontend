import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { CajaService } from '../../core/services/caja.service';
import { ToastService } from '../../shared/services/toast.service';
import { ClpPipe } from '../../shared/pipes/clp.pipe';
import { ClpInputDirective } from '../../shared/directives/clp-input.directive';
import { Arqueo, PorTipo } from '../../core/models/caja.model';

@Component({
  selector: 'app-cierre-caja',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ClpPipe, ClpInputDirective],
  template: `
    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>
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
      .ayuda { color: var(--color-muted); font-size: 0.85rem; margin: 0 0 12px; }
      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
      .conteo th:first-child, .conteo td:first-child { text-align: left; }
      .conteo input.ui-control { max-width: 140px; }
      .conteo .total td { border-top: 2px solid var(--color-border); }
      @media (max-width: 600px) {
        .conteo input.ui-control { max-width: 130px; text-align: right; }
      }
      .neg { color: var(--color-danger-strong); }
      .pos { color: var(--color-navy); }
      .acciones { display: flex; gap: 10px; margin-top: 14px; }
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

  readonly form = this.fb.nonNullable.group({
    efectivo: [null as number | null, [Validators.required, Validators.min(0)]],
    tarjeta: [null as number | null, [Validators.required, Validators.min(0)]],
    transferencia: [null as number | null, [Validators.required, Validators.min(0)]],
    observaciones: [''],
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
