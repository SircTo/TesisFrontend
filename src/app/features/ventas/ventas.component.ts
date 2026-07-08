import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { VentasService } from './ventas.service';
import { ComandasService } from '../comandas/comandas.service';
import { Comanda, ComandaDetallada } from '../../core/models/comanda.model';
import { TipoPago, Venta } from '../../core/models/venta.model';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-ventas',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  // HTML plano y sin estilos a propósito: el diseño se define más adelante.
  template: `
    <h2>Ventas</h2>
    <p *ngIf="error()">{{ error() }}</p>

    <section>
      <h3>Cobrar comanda</h3>
      <form [formGroup]="form" (ngSubmit)="cobrar()">
        <p>
          <label>
            Comanda entregada
            <select formControlName="comandaId">
              <option [ngValue]="null" disabled>Selecciona una comanda</option>
              <option *ngFor="let c of entregadas()" [ngValue]="c.id">
                Comanda #{{ c.id }} (mesa {{ c.mesa_id }})
              </option>
            </select>
          </label>
        </p>

        <p *ngIf="comandaSel() as c">Total de la comanda: <strong>{{ c.resumen.total }}</strong></p>

        <p><label>Propina <input type="number" formControlName="propina" /></label></p>

        <fieldset formArrayName="pagos">
          <legend>Pagos</legend>
          <div *ngFor="let pago of pagos.controls; let i = index" [formGroupName]="i">
            <select formControlName="tipoPago">
              <option value="efectivo">Efectivo</option>
              <option value="tarjeta">Tarjeta</option>
              <option value="transferencia">Transferencia</option>
            </select>
            <input type="number" formControlName="monto" placeholder="Monto" />
            <button type="button" (click)="quitarPago(i)" *ngIf="pagos.length > 1">Quitar</button>
          </div>
          <button type="button" (click)="agregarPago()">Agregar pago</button>
        </fieldset>

        <p>
          Monto a pagar: <strong>{{ montoAPagar() }}</strong>
          | Suma de pagos: {{ sumaPagos() }}
        </p>

        <button type="submit">Registrar cobro</button>
      </form>
    </section>

    <section *ngIf="esAdmin()">
      <h3>Ventas registradas</h3>
      <table>
        <thead>
          <tr><th>#</th><th>Comanda</th><th>Subtotal</th><th>Descuento</th><th>Propina</th><th>Total</th><th>Fecha</th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let v of ventas()">
            <td>{{ v.id }}</td>
            <td>{{ v.comanda_id }}</td>
            <td>{{ v.subtotal }}</td>
            <td>{{ v.descuento_total }}</td>
            <td>{{ v.propina }}</td>
            <td>{{ v.total }}</td>
            <td>{{ v.created_at }}</td>
          </tr>
          <tr *ngIf="ventas().length === 0"><td colspan="7">No hay ventas registradas.</td></tr>
        </tbody>
      </table>
    </section>
  `,
})
export class VentasComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly ventasService = inject(VentasService);
  private readonly comandasService = inject(ComandasService);
  private readonly auth = inject(AuthService);

  readonly entregadas = signal<Comanda[]>([]);
  readonly comandaSel = signal<ComandaDetallada | null>(null);
  readonly ventas = signal<Venta[]>([]);
  readonly error = signal<string | null>(null);

  readonly form = this.fb.group({
    comandaId: this.fb.control<number | null>(null, [Validators.required]),
    propina: this.fb.control<number | null>(0, [Validators.min(0)]),
    pagos: this.fb.array([this.nuevoPago()]),
  });

  get pagos(): FormArray {
    return this.form.get('pagos') as FormArray;
  }

  esAdmin(): boolean {
    return this.auth.tieneRol('administrador');
  }

  ngOnInit(): void {
    this.cargarEntregadas();
    if (this.esAdmin()) this.cargarVentas();

    // Al elegir una comanda, se carga su detalle para mostrar el total.
    this.form.controls.comandaId.valueChanges.subscribe((id) => {
      this.comandaSel.set(null);
      if (id) {
        this.comandasService.obtener(id).subscribe({
          next: (c) => this.comandaSel.set(c),
          error: () => {},
        });
      }
    });
  }

  private nuevoPago() {
    return this.fb.group({
      tipoPago: this.fb.control<TipoPago>('efectivo', [Validators.required]),
      monto: this.fb.control<number | null>(null, [Validators.required, Validators.min(1)]),
    });
  }

  agregarPago(): void {
    this.pagos.push(this.nuevoPago());
  }

  quitarPago(i: number): void {
    if (this.pagos.length > 1) this.pagos.removeAt(i);
  }

  montoAPagar(): number {
    const total = this.comandaSel()?.resumen.total ?? 0;
    const propina = this.form.controls.propina.value ?? 0;
    return total + propina;
  }

  sumaPagos(): number {
    return this.pagos.controls.reduce((suma, ctrl) => suma + (ctrl.get('monto')?.value ?? 0), 0);
  }

  cobrar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    this.error.set(null);
    this.ventasService
      .crear({
        comanda_id: raw.comandaId as number,
        propina: raw.propina ?? 0,
        pagos: (raw.pagos as { tipoPago: TipoPago; monto: number }[]).map((p) => ({
          tipo_pago: p.tipoPago,
          monto: p.monto,
        })),
      })
      .subscribe({
        next: () => {
          this.resetForm();
          this.comandaSel.set(null);
          this.cargarEntregadas();
          if (this.esAdmin()) this.cargarVentas();
        },
        error: (err) => this.error.set(err?.error?.message ?? 'No se pudo registrar el cobro.'),
      });
  }

  private resetForm(): void {
    this.pagos.clear();
    this.pagos.push(this.nuevoPago());
    this.form.reset({ comandaId: null, propina: 0 });
  }

  private cargarEntregadas(): void {
    this.comandasService.listar('entregada').subscribe({
      next: (l) => this.entregadas.set(l),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las comandas entregadas.'),
    });
  }

  private cargarVentas(): void {
    this.ventasService.listar().subscribe({
      next: (l) => this.ventas.set(l),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las ventas.'),
    });
  }
}
