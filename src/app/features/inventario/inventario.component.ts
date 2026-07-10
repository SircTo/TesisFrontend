import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { InventarioService } from './inventario.service';
import { Categoria } from '../../core/models/categoria.model';
import { AreaProducto, EstadoProducto, Producto } from '../../core/models/producto.model';
import { AvisoStock } from '../../core/models/aviso-stock.model';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-inventario',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  // HTML plano y sin estilos a propósito: el diseño se define más adelante.
  template: `
    <h2>Inventario</h2>
    <p *ngIf="error()">{{ error() }}</p>

    <section>
      <h3>Categorías</h3>
      <form *ngIf="auth.tieneRol('administrador')" [formGroup]="formCategoria" (ngSubmit)="crearCategoria()">
        <label>Nombre <input formControlName="nombre" /></label>
        <button type="submit">Crear categoría</button>
      </form>
      <ul>
        <li *ngFor="let c of categorias()">{{ c.nombre }} ({{ c.estado }})</li>
        <li *ngIf="categorias().length === 0">No hay categorías.</li>
      </ul>
    </section>

    <section>
      <h3>Productos</h3>

      <form *ngIf="puedeGestionar()" [formGroup]="formProducto" (ngSubmit)="crearProducto()">
        <p><label>Nombre <input formControlName="nombre" /></label></p>
        <p>
          <label>
            Categoría
            <select formControlName="categoriaId">
              <option [ngValue]="null">— sin categoría —</option>
              <option *ngFor="let c of categorias()" [ngValue]="c.id">{{ c.nombre }}</option>
            </select>
          </label>
        </p>
        <p><label>Precio <input type="number" formControlName="precio" /></label></p>
        <p><label>Stock inicial <input type="number" formControlName="stock" /></label></p>
        <p><label>Stock mínimo <input type="number" formControlName="stockMinimo" /></label></p>
        <p>
          <label>
            Área
            <select formControlName="area">
              <option value="cocina">Cocina</option>
              <option value="barra">Barra</option>
            </select>
          </label>
        </p>
        <p><label><input type="checkbox" formControlName="disponibilidad" /> Disponible</label></p>
        <button type="submit">Crear producto</button>
      </form>

      <table>
        <thead>
          <tr>
            <th>Nombre</th><th>Categoría</th><th>Precio</th><th>Stock</th>
            <th>Mínimo</th><th>Disp.</th><th>Área</th><th>Estado</th>
            <th *ngIf="puedeGestionar()">Acción</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let p of productos()">
            <td>{{ p.nombre }}</td>
            <td>{{ nombreCategoria(p.categoria_id) }}</td>
            <td>{{ p.precio }}</td>
            <td>{{ p.stock }}</td>
            <td>{{ p.stock_minimo }}</td>
            <td>{{ p.disponibilidad ? 'Sí' : 'No' }}</td>
            <td>{{ p.area }}</td>
            <td>{{ p.estado }}</td>
            <td *ngIf="puedeGestionar()">
              <button type="button" (click)="iniciarEdicion(p)">Editar</button>
            </td>
          </tr>
          <tr *ngIf="productos().length === 0"><td colspan="8">No hay productos.</td></tr>
        </tbody>
      </table>

      <!-- Editar producto (RF_06, RF_18): modifica info y stock mínimo (el stock se ajusta aparte) -->
      <div *ngIf="editando() as e">
        <h4>Editar producto: {{ e.nombre }}</h4>
        <form [formGroup]="formEditar" (ngSubmit)="guardarEdicion()">
          <p><label>Nombre <input formControlName="nombre" /></label></p>
          <p>
            <label>
              Categoría
              <select formControlName="categoriaId">
                <option [ngValue]="null">— sin categoría —</option>
                <option *ngFor="let c of categorias()" [ngValue]="c.id">{{ c.nombre }}</option>
              </select>
            </label>
          </p>
          <p><label>Precio <input type="number" formControlName="precio" /></label></p>
          <p><label>Stock mínimo <input type="number" formControlName="stockMinimo" /></label></p>
          <p>
            <label>
              Área
              <select formControlName="area">
                <option value="cocina">Cocina</option>
                <option value="barra">Barra</option>
              </select>
            </label>
          </p>
          <p><label><input type="checkbox" formControlName="disponibilidad" /> Disponible</label></p>
          <p>
            <label>
              Estado
              <select formControlName="estado">
                <option value="activo">Activo</option>
                <option value="inactivo">Inactivo</option>
              </select>
            </label>
          </p>
          <button type="submit">Guardar cambios</button>
          <button type="button" (click)="cancelarEdicion()">Cancelar</button>
        </form>
      </div>
    </section>

    <section *ngIf="puedeGestionar()">
      <h3>Ajustar stock</h3>
      <form [formGroup]="formStock" (ngSubmit)="ajustarStock()">
        <p>
          <label>
            Producto
            <select formControlName="productoId">
              <option [ngValue]="null" disabled>Selecciona un producto</option>
              <option *ngFor="let p of productos()" [ngValue]="p.id">{{ p.nombre }} (stock: {{ p.stock }})</option>
            </select>
          </label>
        </p>
        <p><label>Cantidad (+ ingresa, − descuenta) <input type="number" formControlName="cantidad" /></label></p>
        <p><label>Motivo <input formControlName="motivo" /></label></p>
        <button type="submit">Aplicar ajuste</button>
      </form>
    </section>

    <section *ngIf="puedeVerAvisos()">
      <h3>Alertas de stock bajo (sin resolver)</h3>
      <table>
        <thead><tr><th>Producto</th><th>Stock al generar</th><th>Fecha</th></tr></thead>
        <tbody>
          <tr *ngFor="let a of avisos()">
            <td>{{ nombreProducto(a.producto_id) }}</td>
            <td>{{ a.stock_al_generar }}</td>
            <td>{{ a.created_at }}</td>
          </tr>
          <tr *ngIf="avisos().length === 0"><td colspan="3">Sin avisos pendientes.</td></tr>
        </tbody>
      </table>
    </section>
  `,
})
export class InventarioComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(InventarioService);
  readonly auth = inject(AuthService);

  readonly categorias = signal<Categoria[]>([]);
  readonly productos = signal<Producto[]>([]);
  readonly avisos = signal<AvisoStock[]>([]);
  readonly error = signal<string | null>(null);

  readonly formCategoria = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
  });

  readonly formProducto = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    categoriaId: [null as number | null],
    precio: [null as number | null, [Validators.required, Validators.min(0)]],
    stock: [0 as number | null, [Validators.min(0)]],
    stockMinimo: [0 as number | null, [Validators.min(0)]],
    area: this.fb.nonNullable.control<AreaProducto>('cocina', [Validators.required]),
    disponibilidad: [true],
  });

  readonly formStock = this.fb.nonNullable.group({
    productoId: [null as number | null, [Validators.required]],
    cantidad: [null as number | null, [Validators.required]],
    motivo: [''],
  });

  // Edición de producto (RF_06/RF_18)
  readonly editando = signal<Producto | null>(null);
  readonly formEditar = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    categoriaId: [null as number | null],
    precio: [0 as number | null, [Validators.required, Validators.min(0)]],
    stockMinimo: [0 as number | null, [Validators.min(0)]],
    area: this.fb.nonNullable.control<AreaProducto>('cocina', [Validators.required]),
    disponibilidad: [true],
    estado: this.fb.nonNullable.control<EstadoProducto>('activo', [Validators.required]),
  });

  puedeGestionar(): boolean {
    return this.auth.tieneRol('jefe_cocina', 'administrador');
  }

  puedeVerAvisos(): boolean {
    return this.auth.tieneRol('administrador', 'jefe_cocina');
  }

  ngOnInit(): void {
    this.cargarCategorias();
    this.cargarProductos();
    if (this.puedeVerAvisos()) this.cargarAvisos();
  }

  nombreCategoria(id: number | null): string {
    if (id === null) return '—';
    return this.categorias().find((c) => c.id === id)?.nombre ?? '—';
  }

  nombreProducto(id: number): string {
    return this.productos().find((p) => p.id === id)?.nombre ?? `#${id}`;
  }

  cargarCategorias(): void {
    this.service.listarCategorias().subscribe({
      next: (lista) => this.categorias.set(lista),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las categorías.'),
    });
  }

  cargarProductos(): void {
    this.service.listarProductos().subscribe({
      next: (lista) => this.productos.set(lista),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar los productos.'),
    });
  }

  cargarAvisos(): void {
    this.service.listarAvisos('pendiente').subscribe({
      next: (lista) => this.avisos.set(lista),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar los avisos.'),
    });
  }

  crearCategoria(): void {
    if (this.formCategoria.invalid) {
      this.formCategoria.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.service.crearCategoria(this.formCategoria.getRawValue()).subscribe({
      next: () => {
        this.formCategoria.reset();
        this.cargarCategorias();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo crear la categoría.'),
    });
  }

  crearProducto(): void {
    if (this.formProducto.invalid) {
      this.formProducto.markAllAsTouched();
      return;
    }
    const v = this.formProducto.getRawValue();
    this.error.set(null);
    this.service
      .crearProducto({
        nombre: v.nombre,
        categoria_id: v.categoriaId,
        precio: v.precio as number,
        stock: v.stock ?? 0,
        stock_minimo: v.stockMinimo ?? 0,
        disponibilidad: v.disponibilidad,
        area: v.area,
      })
      .subscribe({
        next: () => {
          this.formProducto.reset({ area: 'cocina', disponibilidad: true, stock: 0, stockMinimo: 0 });
          this.cargarProductos();
          if (this.puedeVerAvisos()) this.cargarAvisos();
        },
        error: (err) => this.error.set(err?.error?.message ?? 'No se pudo crear el producto.'),
      });
  }

  iniciarEdicion(p: Producto): void {
    this.editando.set(p);
    this.formEditar.reset({
      nombre: p.nombre,
      categoriaId: p.categoria_id,
      precio: p.precio,
      stockMinimo: p.stock_minimo,
      area: p.area,
      disponibilidad: p.disponibilidad,
      estado: p.estado,
    });
  }

  cancelarEdicion(): void {
    this.editando.set(null);
  }

  guardarEdicion(): void {
    const e = this.editando();
    if (!e || this.formEditar.invalid) {
      this.formEditar.markAllAsTouched();
      return;
    }
    const v = this.formEditar.getRawValue();
    this.error.set(null);
    this.service
      .actualizarProducto(e.id, {
        nombre: v.nombre,
        categoria_id: v.categoriaId,
        precio: v.precio as number,
        stock_minimo: v.stockMinimo ?? 0,
        area: v.area,
        disponibilidad: v.disponibilidad,
        estado: v.estado,
      })
      .subscribe({
        next: () => {
          this.editando.set(null);
          this.cargarProductos();
          if (this.puedeVerAvisos()) this.cargarAvisos();
        },
        error: (err) => this.error.set(err?.error?.message ?? 'No se pudo actualizar el producto.'),
      });
  }

  ajustarStock(): void {
    const v = this.formStock.getRawValue();
    if (this.formStock.invalid || v.cantidad === 0) {
      this.formStock.markAllAsTouched();
      this.error.set(v.cantidad === 0 ? 'La cantidad del ajuste no puede ser 0.' : null);
      return;
    }
    this.error.set(null);
    this.service
      .ajustarStock(v.productoId as number, { cantidad: v.cantidad as number, motivo: v.motivo || undefined })
      .subscribe({
        next: () => {
          this.formStock.reset();
          this.cargarProductos();
          if (this.puedeVerAvisos()) this.cargarAvisos();
        },
        error: (err) => this.error.set(err?.error?.message ?? 'No se pudo ajustar el stock.'),
      });
  }
}
