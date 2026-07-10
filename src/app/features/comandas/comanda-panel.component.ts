import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { ComandasService } from './comandas.service';
import { VentasService } from '../ventas/ventas.service';
import { InventarioService } from '../inventario/inventario.service';
import { TiposClienteService } from '../tipos-cliente/tipos-cliente.service';
import { ComandaDetallada, ComandaItem, EstadoComanda } from '../../core/models/comanda.model';
import { Producto } from '../../core/models/producto.model';
import { TipoCliente } from '../../core/models/tipo-cliente.model';
import { TipoPago } from '../../core/models/venta.model';
import { AuthService } from '../../core/services/auth.service';

/**
 * Panel de gestión de una comanda (se abre al tocar una mesa).
 * Cubre agregar/quitar productos, tipo de cliente, cambios de estado,
 * solicitar cuenta, anular y el cobro con pago dividido.
 */
@Component({
  selector: 'app-comanda-panel',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="panel" *ngIf="sel() as c">
      <header class="ph">
        <div>
          <strong>Comanda #{{ c.id }}</strong>
          <span class="mesa" *ngIf="mesaNumero"> · Mesa {{ mesaNumero }}</span>
          <span class="ui-badge estado" [ngClass]="c.estado">{{ c.estado }}</span>
        </div>
        <button type="button" class="x" aria-label="Cerrar" (click)="cerrar.emit()">×</button>
      </header>

      <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

      <label class="ui-field tc" *ngIf="c.estado === 'abierta'">
        Tipo de cliente
        <select class="ui-control" [value]="c.tipo_cliente_id ?? ''" (change)="cambiarTipoCliente($any($event.target).value)">
          <option value="">— sin tipo —</option>
          <option *ngFor="let t of tipos()" [value]="t.id">{{ t.nombre }} ({{ t.porcentaje_descuento }}%)</option>
        </select>
      </label>

      <table class="ui-table">
        <thead>
          <tr>
            <th>Producto</th><th>Cant.</th><th>Precio</th><th>Desc.%</th><th>Subtotal</th>
            <th *ngIf="c.estado === 'abierta'"></th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let it of c.items">
            <td>{{ it.producto_nombre }}</td>
            <td>{{ it.cantidad }}</td>
            <td class="mono">{{ it.precio_unitario }}</td>
            <td>{{ it.descuento_porcentaje }}</td>
            <td class="mono">{{ subtotalItem(it) }}</td>
            <td *ngIf="c.estado === 'abierta'">
              <button type="button" class="ui-btn ui-btn--danger ui-btn--sm" (click)="quitarItem(it.id)">Quitar</button>
            </td>
          </tr>
          <tr *ngIf="c.items.length === 0"><td colspan="6">Sin productos.</td></tr>
        </tbody>
      </table>

      <div class="resumen mono">
        <span>Subtotal: {{ c.resumen.subtotal }}</span>
        <span>Descuento: {{ c.resumen.descuento_tipo_cliente }}</span>
        <strong>Total: {{ c.resumen.total }}</strong>
      </div>

      <form class="add" *ngIf="c.estado === 'abierta'" [formGroup]="formItem" (ngSubmit)="agregarItem()">
        <select class="ui-control" formControlName="productoId">
          <option [ngValue]="null" disabled>Producto…</option>
          <option *ngFor="let p of productosDisponibles()" [ngValue]="p.id">{{ p.nombre }} (stock {{ p.stock }})</option>
        </select>
        <input class="ui-control" type="number" formControlName="cantidad" placeholder="Cant." />
        <input class="ui-control" type="number" formControlName="descuentoPorcentaje" placeholder="Desc.%" />
        <button class="ui-btn ui-btn--primary" type="submit">Agregar</button>
      </form>

      <div class="acciones">
        <button class="ui-btn ui-btn--primary" type="button" *ngIf="c.estado === 'abierta'" (click)="cambiarEstado('en_preparacion')">
          Confirmar (enviar a cocina)
        </button>
        <button class="ui-btn ui-btn--primary" type="button" *ngIf="c.estado === 'en_preparacion'" (click)="cambiarEstado('entregada')">
          Marcar entregada
        </button>
        <button class="ui-btn ui-btn--secondary" type="button" *ngIf="c.estado === 'entregada'" (click)="solicitarCuenta()">
          Solicitar cuenta
        </button>
        <button class="ui-btn ui-btn--danger" type="button" *ngIf="esAdmin() && activa(c)" (click)="anular()">Anular</button>
      </div>

      <!-- Cobro -->
      <div class="cobro" *ngIf="c.estado === 'entregada'">
        <h4>Cobro</h4>
        <form [formGroup]="formCobro" (ngSubmit)="cobrar()">
          <label class="ui-field">Propina <input class="ui-control" type="number" formControlName="propina" /></label>

          <div formArrayName="pagos" class="pagos">
            <div class="pago" *ngFor="let p of pagos.controls; let i = index" [formGroupName]="i">
              <span class="pn">Pago {{ i + 1 }}</span>
              <select class="ui-control" formControlName="tipoPago">
                <option value="efectivo">Efectivo</option>
                <option value="tarjeta">Tarjeta</option>
                <option value="transferencia">Transferencia</option>
              </select>
              <input class="ui-control" type="number" formControlName="monto" placeholder="Monto" />
              <button type="button" class="ui-btn ui-btn--danger ui-btn--sm" *ngIf="pagos.length > 1" (click)="quitarPago(i)">×</button>
            </div>
            <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" (click)="agregarPago()">Agregar pago</button>
          </div>

          <table class="ui-table">
            <thead><tr><th>Producto</th><th>Monto</th><th>Pago</th></tr></thead>
            <tbody>
              <tr *ngFor="let it of c.items">
                <td>{{ it.producto_nombre }}</td>
                <td class="mono">{{ montoProducto(it) }}</td>
                <td>
                  <select class="ui-control" (change)="asignar(it.id, $any($event.target).value)">
                    <option value="">—</option>
                    <option
                      *ngFor="let p of pagos.controls; let i = index"
                      [value]="p.get('id')?.value"
                      [selected]="asignaciones()[it.id] === p.get('id')?.value"
                    >
                      Pago {{ i + 1 }}
                    </option>
                  </select>
                </td>
              </tr>
            </tbody>
          </table>

          <div class="mono totales">
            Monto a pagar: <strong>{{ montoAPagar() }}</strong> · Suma de pagos: {{ sumaPagos() }}
          </div>
          <button class="ui-btn ui-btn--primary ui-btn--block" type="submit">Registrar cobro</button>
        </form>
      </div>
    </div>
  `,
  styles: [
    `
      .ph { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
      .ph strong { font-size: 1.05rem; }
      .estado { margin-left: 8px; text-transform: capitalize; }
      .estado.ocupada, .estado.en_preparacion { color: var(--color-navy); background: var(--color-occupied); }
      .estado.entregada { color: #166534; background: #dcfce7; }
      .estado.pagada { color: var(--color-muted); background: var(--color-canvas); }
      .x { border: 0; background: none; font-size: 1.6rem; line-height: 1; color: var(--color-muted); cursor: pointer; padding: 4px 8px; }
      .tc { max-width: 320px; margin-bottom: 14px; }
      .resumen { display: flex; flex-wrap: wrap; gap: 16px; margin: 12px 0; font-variant-numeric: tabular-nums; color: var(--color-ink-2); }
      .add { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
      .add .ui-control { min-width: 0; }
      .add select.ui-control { flex: 2 1 160px; }
      .add input.ui-control { flex: 1 1 80px; }
      .acciones { display: flex; flex-wrap: wrap; gap: 10px; margin: 14px 0; }
      .cobro { border-top: 1px solid var(--color-border); margin-top: 16px; padding-top: 14px; }
      .cobro h4 { margin: 0 0 12px; font-size: 0.95rem; font-weight: 700; }
      .cobro form { display: flex; flex-direction: column; gap: 12px; }
      .cobro .ui-field { max-width: 200px; }
      .pagos { display: flex; flex-direction: column; gap: 8px; }
      .pago { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .pago .pn { font-size: 0.8rem; font-weight: 600; color: var(--color-muted); min-width: 56px; }
      .pago .ui-control { flex: 1 1 auto; min-width: 0; }
      .totales { color: var(--color-ink-2); }
      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
    `,
  ],
})
export class ComandaPanelComponent implements OnInit {
  @Input({ required: true }) comandaId!: number;
  @Input() mesaNumero?: number;
  @Output() cerrar = new EventEmitter<void>();
  @Output() cambiado = new EventEmitter<void>();

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ComandasService);
  private readonly ventasService = inject(VentasService);
  private readonly inventarioService = inject(InventarioService);
  private readonly tiposService = inject(TiposClienteService);
  private readonly auth = inject(AuthService);

  readonly sel = signal<ComandaDetallada | null>(null);
  readonly productos = signal<Producto[]>([]);
  readonly tipos = signal<TipoCliente[]>([]);
  readonly error = signal<string | null>(null);
  readonly asignaciones = signal<Record<number, number | null>>({});
  private contadorPago = 0;

  readonly formItem = this.fb.nonNullable.group({
    productoId: [null as number | null, [Validators.required]],
    cantidad: [1 as number | null, [Validators.required, Validators.min(1)]],
    descuentoPorcentaje: [0 as number | null, [Validators.min(0), Validators.max(100)]],
  });

  readonly formCobro = this.fb.group({
    propina: this.fb.control<number | null>(0, [Validators.min(0)]),
    pagos: this.fb.array([this.nuevoPago()]),
  });

  get pagos(): FormArray {
    return this.formCobro.get('pagos') as FormArray;
  }

  ngOnInit(): void {
    this.cargar();
    this.inventarioService.listarProductos().subscribe({ next: (l) => this.productos.set(l), error: () => {} });
    this.tiposService.listar().subscribe({ next: (l) => this.tipos.set(l), error: () => {} });
  }

  esAdmin(): boolean {
    return this.auth.tieneRol('administrador');
  }

  activa(c: ComandaDetallada): boolean {
    return c.estado === 'abierta' || c.estado === 'en_preparacion' || c.estado === 'entregada';
  }

  productosDisponibles(): Producto[] {
    return this.productos().filter((p) => p.disponibilidad && p.estado === 'activo');
  }

  subtotalItem(it: ComandaItem): number {
    return Math.round(it.precio_unitario * it.cantidad * (1 - Number(it.descuento_porcentaje) / 100));
  }

  montoProducto(it: ComandaItem): number {
    const c = this.sel();
    if (!c) return 0;
    const sub = c.resumen.subtotal;
    if (sub <= 0) return 0;
    return Math.round((this.subtotalItem(it) * c.resumen.total) / sub);
  }

  private cargar(): void {
    this.service.obtener(this.comandaId).subscribe({
      next: (c) => this.sel.set(c),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cargar la comanda.'),
    });
  }

  private tras(actualizada: ComandaDetallada): void {
    this.sel.set(actualizada);
    this.cambiado.emit();
  }

  cambiarTipoCliente(valor: string): void {
    const tipoClienteId = valor === '' ? null : Number(valor);
    this.error.set(null);
    this.service.actualizar(this.comandaId, { tipo_cliente_id: tipoClienteId }).subscribe({
      next: (c) => this.tras(c),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cambiar el tipo de cliente.'),
    });
  }

  agregarItem(): void {
    if (this.formItem.invalid) {
      this.formItem.markAllAsTouched();
      return;
    }
    const v = this.formItem.getRawValue();
    this.error.set(null);
    this.service
      .agregarItem(this.comandaId, {
        producto_id: v.productoId as number,
        cantidad: v.cantidad as number,
        descuento_porcentaje: v.descuentoPorcentaje ?? 0,
      })
      .subscribe({
        next: (c) => {
          this.tras(c);
          this.formItem.reset({ cantidad: 1, descuentoPorcentaje: 0 });
        },
        error: (err) => this.error.set(err?.error?.message ?? 'No se pudo agregar el producto.'),
      });
  }

  quitarItem(itemId: number): void {
    this.error.set(null);
    this.service.eliminarItem(this.comandaId, itemId).subscribe({
      next: (c) => this.tras(c),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo quitar el producto.'),
    });
  }

  cambiarEstado(estado: 'en_preparacion' | 'entregada'): void {
    this.error.set(null);
    this.service.cambiarEstado(this.comandaId, estado as EstadoComanda).subscribe({
      next: (c) => this.tras(c),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cambiar el estado.'),
    });
  }

  solicitarCuenta(): void {
    this.error.set(null);
    this.service.solicitarCuenta(this.comandaId).subscribe({
      next: (c) => this.tras(c),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo solicitar la cuenta.'),
    });
  }

  anular(): void {
    this.error.set(null);
    this.service.anular(this.comandaId).subscribe({
      next: () => {
        this.cambiado.emit();
        this.cerrar.emit();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo anular la comanda.'),
    });
  }

  // ---------- Cobro ----------
  private nuevoPago() {
    return this.fb.group({
      id: this.fb.control<number>(++this.contadorPago, { nonNullable: true }),
      tipoPago: this.fb.control<TipoPago>('efectivo', [Validators.required]),
      monto: this.fb.control<number | null>(null, [Validators.required, Validators.min(1)]),
    });
  }

  agregarPago(): void {
    this.pagos.push(this.nuevoPago());
  }

  quitarPago(i: number): void {
    if (this.pagos.length <= 1) return;
    const id = this.pagos.at(i).get('id')?.value as number;
    this.pagos.removeAt(i);
    this.asignaciones.update((a) => {
      const copia: Record<number, number | null> = { ...a };
      for (const k of Object.keys(copia)) if (copia[Number(k)] === id) copia[Number(k)] = null;
      return copia;
    });
    this.recalcular();
  }

  asignar(itemId: number, valor: string): void {
    const pagoId = valor === '' ? null : Number(valor);
    this.asignaciones.update((a) => ({ ...a, [itemId]: pagoId }));
    this.recalcular();
  }

  private recalcular(): void {
    const c = this.sel();
    if (!c) return;
    const sumas = new Map<number, number>();
    for (const it of c.items) {
      const pagoId = this.asignaciones()[it.id];
      if (pagoId == null) continue;
      sumas.set(pagoId, (sumas.get(pagoId) ?? 0) + this.montoProducto(it));
    }
    for (const ctrl of this.pagos.controls) {
      const id = ctrl.get('id')?.value as number;
      if (sumas.has(id)) ctrl.get('monto')?.setValue(sumas.get(id) as number);
    }
  }

  montoAPagar(): number {
    const total = this.sel()?.resumen.total ?? 0;
    return total + (this.formCobro.controls.propina.value ?? 0);
  }

  sumaPagos(): number {
    return this.pagos.controls.reduce((s, c) => s + (c.get('monto')?.value ?? 0), 0);
  }

  cobrar(): void {
    if (this.formCobro.invalid) {
      this.formCobro.markAllAsTouched();
      return;
    }
    const raw = this.formCobro.getRawValue();
    this.error.set(null);
    this.ventasService
      .crear({
        comanda_id: this.comandaId,
        propina: raw.propina ?? 0,
        pagos: (raw.pagos as { tipoPago: TipoPago; monto: number }[]).map((p) => ({ tipo_pago: p.tipoPago, monto: p.monto })),
      })
      .subscribe({
        next: () => {
          this.cambiado.emit();
          this.cerrar.emit();
        },
        error: (err) => this.error.set(err?.error?.message ?? 'No se pudo registrar el cobro.'),
      });
  }
}
