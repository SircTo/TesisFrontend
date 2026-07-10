import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { ComandasService } from './comandas.service';
import { Comanda, ComandaDetallada, ComandaItem } from '../../core/models/comanda.model';
import { Mesa } from '../../core/models/mesa.model';
import { Producto } from '../../core/models/producto.model';
import { TipoCliente } from '../../core/models/tipo-cliente.model';
import { AuthService } from '../../core/services/auth.service';
import { ZonasMesasService } from '../zonas-mesas/zonas-mesas.service';
import { InventarioService } from '../inventario/inventario.service';
import { TiposClienteService } from '../tipos-cliente/tipos-cliente.service';

@Component({
  selector: 'app-comandas',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  // HTML plano y sin estilos a propósito: el diseño se define más adelante.
  template: `
    <h2>Comandas</h2>
    <p *ngIf="error()">{{ error() }}</p>

    <section *ngIf="puedeOperar()">
      <h3>Nueva comanda</h3>
      <form [formGroup]="formCrear" (ngSubmit)="crear()">
        <p>
          <label>
            Mesa (libre)
            <select formControlName="mesaId">
              <option [ngValue]="null" disabled>Selecciona una mesa</option>
              <option *ngFor="let m of mesasLibres()" [ngValue]="m.id">
                Mesa {{ m.numero }}
              </option>
            </select>
          </label>
        </p>
        <p>
          <label>
            Tipo de cliente
            <select formControlName="tipoClienteId">
              <option [ngValue]="null">— sin tipo —</option>
              <option *ngFor="let t of tipos()" [ngValue]="t.id">{{ t.nombre }} ({{ t.porcentaje_descuento }}%)</option>
            </select>
          </label>
        </p>
        <p><label>Observaciones <input formControlName="observaciones" /></label></p>
        <button type="submit">Crear comanda</button>
      </form>
    </section>

    <section>
      <h3>Comandas</h3>
      <table>
        <thead><tr><th>#</th><th>Mesa</th><th>Estado</th><th>Acción</th></tr></thead>
        <tbody>
          <tr *ngFor="let c of comandas()">
            <td>{{ c.id }}</td>
            <td>{{ nombreMesa(c.mesa_id) }}</td>
            <td>{{ c.estado }}</td>
            <td><button type="button" (click)="seleccionar(c.id)">Gestionar</button></td>
          </tr>
          <tr *ngIf="comandas().length === 0"><td colspan="4">No hay comandas.</td></tr>
        </tbody>
      </table>
    </section>

    <section *ngIf="sel() as c">
      <h3>Comanda #{{ c.id }} — Mesa {{ nombreMesa(c.mesa_id) }}</h3>
      <p>
        Estado: <strong>{{ c.estado }}</strong>
        | Tipo de cliente: {{ nombreTipo(c.tipo_cliente_id) }}
      </p>
      <p *ngIf="c.observaciones">Observaciones: {{ c.observaciones }}</p>

      <table>
        <thead>
          <tr><th>Producto</th><th>Cantidad</th><th>Precio</th><th>Desc. %</th><th>Subtotal</th><th *ngIf="c.estado === 'abierta'"></th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let it of c.items">
            <td>{{ it.producto_nombre }}</td>
            <td>{{ it.cantidad }}</td>
            <td>{{ it.precio_unitario }}</td>
            <td>{{ it.descuento_porcentaje }}</td>
            <td>{{ subtotalItem(it) }}</td>
            <td *ngIf="c.estado === 'abierta'">
              <button type="button" (click)="quitarItem(it.id)">Quitar</button>
            </td>
          </tr>
          <tr *ngIf="c.items.length === 0"><td colspan="6">Sin productos.</td></tr>
        </tbody>
      </table>

      <p>
        Subtotal: {{ c.resumen.subtotal }}
        | Descuento tipo cliente: {{ c.resumen.descuento_tipo_cliente }}
        | <strong>Total: {{ c.resumen.total }}</strong>
      </p>

      <!-- Editar comanda (solo admin, solo abierta) -->
      <div *ngIf="c.estado === 'abierta' && esAdmin()">
        <h4>Editar comanda</h4>
        <form [formGroup]="formEditar" (ngSubmit)="guardarEdicion()">
          <label>
            Tipo de cliente
            <select formControlName="tipoClienteId">
              <option [ngValue]="null">— sin tipo —</option>
              <option *ngFor="let t of tipos()" [ngValue]="t.id">{{ t.nombre }} ({{ t.porcentaje_descuento }}%)</option>
            </select>
          </label>
          <label>Observaciones <input formControlName="observaciones" /></label>
          <button type="submit">Guardar cambios</button>
        </form>
      </div>

      <!-- Agregar productos (comanda abierta; incluye jefe de cocina para descuentos por producto, RF_15) -->
      <div *ngIf="c.estado === 'abierta' && puedeAgregarItems()">
        <h4>Agregar producto</h4>
        <form [formGroup]="formItem" (ngSubmit)="agregarItem()">
          <p>
            <label>
              Producto
              <select formControlName="productoId">
                <option [ngValue]="null" disabled>Selecciona un producto</option>
                <option *ngFor="let p of productosDisponibles()" [ngValue]="p.id">
                  {{ p.nombre }} (stock: {{ p.stock }}, {{ p.precio }})
                </option>
              </select>
            </label>
          </p>
          <p><label>Cantidad <input type="number" formControlName="cantidad" /></label></p>
          <p><label>Descuento línea (%) <input type="number" formControlName="descuentoPorcentaje" /></label></p>
          <button type="submit">Agregar</button>
        </form>
      </div>

      <!-- Acciones de estado -->
      <div *ngIf="puedeOperar()">
        <button type="button" *ngIf="c.estado === 'abierta'" (click)="cambiarEstado('en_preparacion')">
          Confirmar (enviar a preparación)
        </button>
        <button type="button" *ngIf="c.estado === 'en_preparacion'" (click)="cambiarEstado('entregada')">
          Marcar entregada
        </button>
        <button type="button" *ngIf="c.estado === 'entregada'" (click)="solicitarCuenta()">
          Solicitar cuenta
        </button>
        <span *ngIf="c.estado === 'entregada'"> Lista para cobro (ir a Ventas).</span>
      </div>

      <p *ngIf="esAdmin() && (c.estado === 'abierta' || c.estado === 'en_preparacion' || c.estado === 'entregada')">
        <button type="button" (click)="anular()">Anular comanda</button>
      </p>
    </section>
  `,
})
export class ComandasComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ComandasService);
  private readonly mesasService = inject(ZonasMesasService);
  private readonly inventarioService = inject(InventarioService);
  private readonly tiposService = inject(TiposClienteService);
  readonly auth = inject(AuthService);

  readonly comandas = signal<Comanda[]>([]);
  readonly sel = signal<ComandaDetallada | null>(null);
  readonly mesas = signal<Mesa[]>([]);
  readonly productos = signal<Producto[]>([]);
  readonly tipos = signal<TipoCliente[]>([]);
  readonly error = signal<string | null>(null);

  readonly formCrear = this.fb.nonNullable.group({
    mesaId: [null as number | null, [Validators.required]],
    tipoClienteId: [null as number | null],
    observaciones: [''],
  });

  readonly formItem = this.fb.nonNullable.group({
    productoId: [null as number | null, [Validators.required]],
    cantidad: [1 as number | null, [Validators.required, Validators.min(1)]],
    descuentoPorcentaje: [0 as number | null, [Validators.min(0), Validators.max(100)]],
  });

  readonly formEditar = this.fb.nonNullable.group({
    tipoClienteId: [null as number | null],
    observaciones: [''],
  });

  constructor() {
    // Mantiene el formulario de edición sincronizado con la comanda seleccionada.
    effect(() => {
      const c = this.sel();
      if (c) {
        this.formEditar.patchValue(
          { tipoClienteId: c.tipo_cliente_id, observaciones: c.observaciones ?? '' },
          { emitEvent: false }
        );
      }
    });
  }

  puedeOperar(): boolean {
    return this.auth.tieneRol('garzon', 'administrador');
  }

  puedeAgregarItems(): boolean {
    return this.auth.tieneRol('garzon', 'jefe_cocina', 'administrador');
  }

  esAdmin(): boolean {
    return this.auth.tieneRol('administrador');
  }

  mesasLibres(): Mesa[] {
    return this.mesas().filter((m) => m.estado === 'libre');
  }

  productosDisponibles(): Producto[] {
    return this.productos().filter((p) => p.disponibilidad && p.estado === 'activo');
  }

  ngOnInit(): void {
    this.cargarComandas();
    this.cargarMesas();
    this.tiposService.listar().subscribe({ next: (l) => this.tipos.set(l), error: () => {} });
    this.inventarioService.listarProductos().subscribe({ next: (l) => this.productos.set(l), error: () => {} });
  }

  nombreMesa(id: number): string {
    const m = this.mesas().find((x) => x.id === id);
    return m ? String(m.numero) : `#${id}`;
  }

  nombreTipo(id: number | null): string {
    if (id === null) return '—';
    return this.tipos().find((t) => t.id === id)?.nombre ?? '—';
  }

  subtotalItem(it: ComandaItem): number {
    const bruto = it.precio_unitario * it.cantidad;
    return Math.round(bruto * (1 - Number(it.descuento_porcentaje) / 100));
  }

  cargarComandas(): void {
    this.service.listar().subscribe({
      next: (l) => this.comandas.set(l),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las comandas.'),
    });
  }

  cargarMesas(): void {
    this.mesasService.listarMesas().subscribe({ next: (l) => this.mesas.set(l), error: () => {} });
  }

  seleccionar(id: number): void {
    this.error.set(null);
    this.service.obtener(id).subscribe({
      next: (c) => this.sel.set(c),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cargar la comanda.'),
    });
  }

  crear(): void {
    if (this.formCrear.invalid) {
      this.formCrear.markAllAsTouched();
      return;
    }
    const v = this.formCrear.getRawValue();
    this.error.set(null);
    this.service
      .crear({ mesa_id: v.mesaId as number, tipo_cliente_id: v.tipoClienteId, observaciones: v.observaciones || undefined })
      .subscribe({
        next: (c) => {
          this.sel.set(c);
          this.formCrear.reset();
          this.cargarComandas();
          this.cargarMesas();
        },
        error: (err) => this.error.set(err?.error?.message ?? 'No se pudo crear la comanda.'),
      });
  }

  agregarItem(): void {
    const c = this.sel();
    if (!c || this.formItem.invalid) {
      this.formItem.markAllAsTouched();
      return;
    }
    const v = this.formItem.getRawValue();
    this.error.set(null);
    this.service
      .agregarItem(c.id, {
        producto_id: v.productoId as number,
        cantidad: v.cantidad as number,
        descuento_porcentaje: v.descuentoPorcentaje ?? 0,
      })
      .subscribe({
        next: (actualizada) => {
          this.sel.set(actualizada);
          this.formItem.reset({ cantidad: 1, descuentoPorcentaje: 0 });
        },
        error: (err) => this.error.set(err?.error?.message ?? 'No se pudo agregar el producto.'),
      });
  }

  quitarItem(itemId: number): void {
    const c = this.sel();
    if (!c) return;
    this.error.set(null);
    this.service.eliminarItem(c.id, itemId).subscribe({
      next: (actualizada) => this.sel.set(actualizada),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo quitar el producto.'),
    });
  }

  cambiarEstado(estado: 'en_preparacion' | 'entregada'): void {
    const c = this.sel();
    if (!c) return;
    this.error.set(null);
    this.service.cambiarEstado(c.id, estado).subscribe({
      next: (actualizada) => {
        this.sel.set(actualizada);
        this.cargarComandas();
        this.inventarioService.listarProductos().subscribe({ next: (l) => this.productos.set(l), error: () => {} });
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cambiar el estado.'),
    });
  }

  anular(): void {
    const c = this.sel();
    if (!c) return;
    this.error.set(null);
    this.service.anular(c.id).subscribe({
      next: (actualizada) => {
        this.sel.set(actualizada);
        this.cargarComandas();
        this.cargarMesas();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo anular la comanda.'),
    });
  }

  guardarEdicion(): void {
    const c = this.sel();
    if (!c) return;
    const v = this.formEditar.getRawValue();
    this.error.set(null);
    this.service.actualizar(c.id, { tipo_cliente_id: v.tipoClienteId, observaciones: v.observaciones }).subscribe({
      next: (actualizada) => this.sel.set(actualizada),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo editar la comanda.'),
    });
  }

  solicitarCuenta(): void {
    const c = this.sel();
    if (!c) return;
    this.error.set(null);
    this.service.solicitarCuenta(c.id).subscribe({
      next: (actualizada) => {
        this.sel.set(actualizada);
        this.cargarMesas();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo solicitar la cuenta.'),
    });
  }
}
