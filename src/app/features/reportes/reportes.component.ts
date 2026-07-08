import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

import {
  IngresosReporte,
  MovimientoReporte,
  ProductoVendido,
  ReportesService,
  ReporteVenta,
  StockItem,
} from './reportes.service';

@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [CommonModule],
  // HTML plano y sin estilos a propósito: el diseño se define más adelante.
  template: `
    <h2>Reportes</h2>
    <p *ngIf="error()">{{ error() }}</p>

    <section>
      <h3>Reporte de ventas</h3>
      <div>
        Desde <input #vDesde type="date" />
        Hasta <input #vHasta type="date" />
        Producto ID <input #vProd type="number" />
        Usuario ID <input #vUser type="number" />
        <button type="button" (click)="consultarVentas(vDesde.value, vHasta.value, vProd.value, vUser.value)">
          Consultar
        </button>
      </div>
      <table>
        <thead>
          <tr><th>#</th><th>Fecha</th><th>Mesa</th><th>Usuario</th><th>Tipo cliente</th><th>Total</th><th>Propina</th><th>Pagos</th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let v of ventas()">
            <td>{{ v.id }}</td>
            <td>{{ v.fecha }}</td>
            <td>{{ v.mesa_numero }}</td>
            <td>{{ v.usuario }}</td>
            <td>{{ v.tipo_cliente ?? '—' }}</td>
            <td>{{ v.total }}</td>
            <td>{{ v.propina }}</td>
            <td>{{ v.tipos_pago ?? '—' }}</td>
          </tr>
          <tr *ngIf="ventas().length === 0"><td colspan="8">Sin resultados.</td></tr>
        </tbody>
      </table>
    </section>

    <section>
      <h3>Productos más vendidos</h3>
      <div>
        Desde <input #mDesde type="date" />
        Hasta <input #mHasta type="date" />
        <button type="button" (click)="consultarMasVendidos(mDesde.value, mHasta.value)">Consultar</button>
      </div>
      <table>
        <thead><tr><th>Producto</th><th>Cantidad vendida</th><th>Total bruto</th></tr></thead>
        <tbody>
          <tr *ngFor="let p of masVendidos()">
            <td>{{ p.nombre }}</td>
            <td>{{ p.cantidad_vendida }}</td>
            <td>{{ p.total_bruto }}</td>
          </tr>
          <tr *ngIf="masVendidos().length === 0"><td colspan="3">Sin resultados.</td></tr>
        </tbody>
      </table>
    </section>

    <section>
      <h3>Ingresos</h3>
      <div>
        Desde <input #iDesde type="date" />
        Hasta <input #iHasta type="date" />
        <button type="button" (click)="consultarIngresos(iDesde.value, iHasta.value)">Consultar</button>
      </div>
      <div *ngIf="ingresos() as ing">
        <p>
          Ventas: {{ ing.resumen.cantidad_ventas }}
          | Ingresos totales: {{ ing.resumen.ingresos_totales }}
          | Propinas: {{ ing.resumen.propinas_totales }}
        </p>
        <table>
          <thead><tr><th>Tipo de pago</th><th>Monto</th></tr></thead>
          <tbody>
            <tr *ngFor="let t of ing.por_tipo_pago"><td>{{ t.tipo_pago }}</td><td>{{ t.monto }}</td></tr>
            <tr *ngIf="ing.por_tipo_pago.length === 0"><td colspan="2">Sin pagos.</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section>
      <h3>Stock actual</h3>
      <div>
        Área
        <select #sArea>
          <option value="">Todas</option>
          <option value="cocina">Cocina</option>
          <option value="barra">Barra</option>
        </select>
        <label><input #sBajo type="checkbox" /> Solo bajo mínimo</label>
        <button type="button" (click)="consultarStock(sArea.value, sBajo.checked)">Consultar</button>
      </div>
      <table>
        <thead><tr><th>Producto</th><th>Categoría</th><th>Stock</th><th>Mínimo</th><th>Área</th><th>Bajo mínimo</th></tr></thead>
        <tbody>
          <tr *ngFor="let s of stock()">
            <td>{{ s.nombre }}</td>
            <td>{{ s.categoria ?? '—' }}</td>
            <td>{{ s.stock }}</td>
            <td>{{ s.stock_minimo }}</td>
            <td>{{ s.area }}</td>
            <td>{{ s.bajo_minimo ? 'Sí' : 'No' }}</td>
          </tr>
          <tr *ngIf="stock().length === 0"><td colspan="6">Sin resultados.</td></tr>
        </tbody>
      </table>
    </section>

    <section>
      <h3>Historial de movimientos</h3>
      <div>
        Usuario ID <input #moUser type="number" />
        Desde <input #moDesde type="date" />
        Hasta <input #moHasta type="date" />
        <button type="button" (click)="consultarMovimientos(moUser.value, moDesde.value, moHasta.value)">Consultar</button>
      </div>
      <table>
        <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Entidad</th><th>Detalle</th></tr></thead>
        <tbody>
          <tr *ngFor="let m of movimientos()">
            <td>{{ m.created_at }}</td>
            <td>{{ m.usuario ?? '—' }}</td>
            <td>{{ m.accion }}</td>
            <td>{{ m.entidad }}</td>
            <td>{{ m.detalle }}</td>
          </tr>
          <tr *ngIf="movimientos().length === 0"><td colspan="5">Sin resultados.</td></tr>
        </tbody>
      </table>
    </section>
  `,
})
export class ReportesComponent {
  private readonly service = inject(ReportesService);

  readonly ventas = signal<ReporteVenta[]>([]);
  readonly masVendidos = signal<ProductoVendido[]>([]);
  readonly ingresos = signal<IngresosReporte | null>(null);
  readonly stock = signal<StockItem[]>([]);
  readonly movimientos = signal<MovimientoReporte[]>([]);
  readonly error = signal<string | null>(null);

  private fallo(mensaje: string) {
    return (err: { error?: { message?: string } }) => this.error.set(err?.error?.message ?? mensaje);
  }

  consultarVentas(desde: string, hasta: string, productoId: string, usuarioId: string): void {
    this.error.set(null);
    this.service.ventas({ desde, hasta, producto_id: productoId, usuario_id: usuarioId }).subscribe({
      next: (l) => this.ventas.set(l),
      error: this.fallo('No se pudo obtener el reporte de ventas.'),
    });
  }

  consultarMasVendidos(desde: string, hasta: string): void {
    this.error.set(null);
    this.service.productosMasVendidos({ desde, hasta }).subscribe({
      next: (l) => this.masVendidos.set(l),
      error: this.fallo('No se pudo obtener el reporte de productos más vendidos.'),
    });
  }

  consultarIngresos(desde: string, hasta: string): void {
    this.error.set(null);
    this.service.ingresos({ desde, hasta }).subscribe({
      next: (r) => this.ingresos.set(r),
      error: this.fallo('No se pudo obtener el reporte de ingresos.'),
    });
  }

  consultarStock(area: string, bajoMinimo: boolean): void {
    this.error.set(null);
    this.service.stock({ area, bajo_minimo: bajoMinimo ? 'true' : '' }).subscribe({
      next: (l) => this.stock.set(l),
      error: this.fallo('No se pudo obtener el reporte de stock.'),
    });
  }

  consultarMovimientos(usuarioId: string, desde: string, hasta: string): void {
    this.error.set(null);
    this.service.movimientos({ usuario_id: usuarioId, desde, hasta }).subscribe({
      next: (l) => this.movimientos.set(l),
      error: this.fallo('No se pudo obtener el historial de movimientos.'),
    });
  }
}
