import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { InventarioService } from './inventario.service';
import { Categoria } from '../../core/models/categoria.model';
import { AreaProducto, EstadoProducto, Producto, ProductoPorVencer } from '../../core/models/producto.model';
import { AvisoStock } from '../../core/models/aviso-stock.model';
import { MateriaPrima } from '../../core/models/materia-prima.model';
import { AuthService } from '../../core/services/auth.service';
import { ClpPipe } from '../../shared/pipes/clp.pipe';
import { ClpInputDirective } from '../../shared/directives/clp-input.directive';
import { StockInputDirective } from '../../shared/directives/stock-input.directive';
import { SelectComponent, SelectOption } from '../../shared/components/select.component';
import { ToastService } from '../../shared/services/toast.service';
import { PaginacionComponent } from '../../shared/components/paginacion.component';
import { HistorialStockComponent } from './historial-stock.component';

@Component({
  selector: 'app-inventario',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ClpPipe,
    ClpInputDirective,
    StockInputDirective,
    SelectComponent,
    PaginacionComponent,
    HistorialStockComponent,
  ],
  template: `
    <div class="head">
      <h2>Inventario</h2>
      <p class="sub">Productos, stock y alertas de reposición.</p>
    </div>

    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

    <div class="stack">
      <!-- Nuevo producto -->
      <section class="ui-card" *ngIf="puedeGestionar()">
        <h3>Nuevo producto</h3>
        <form [formGroup]="formProducto" (ngSubmit)="crearProducto()" class="form-grid">
          <label class="ui-field">Nombre <input class="ui-control" formControlName="nombre" /></label>
          <label class="ui-field">
            Categoría
            <app-select [options]="categoriaOptions()" formControlName="categoriaId"></app-select>
          </label>
          <label class="ui-field">
            Precio
            <input class="ui-control" type="text" inputmode="numeric" appClpInput formControlName="precio" />
          </label>
          <label class="ui-field">
            Costo (opcional)
            <input class="ui-control" type="text" inputmode="numeric" appClpInput formControlName="costo" />
            <small class="ayuda-campo">Para productos sin receta, como bebidas en lata.</small>
          </label>
          <label class="ui-field">
            Stock inicial
            <input class="ui-control" type="number" min="0" appStockInput formControlName="stock" />
          </label>
          <label class="ui-field">
            Stock mínimo
            <input class="ui-control" type="number" min="0" appStockInput formControlName="stockMinimo" />
          </label>
          <label class="ui-field">
            Área
            <app-select [options]="areaOptions" formControlName="area"></app-select>
          </label>
          <label class="ui-field">
            Fecha de caducidad
            <input class="ui-control" type="date" formControlName="fechaCaducidad" />
          </label>
          <label class="ui-check"><input type="checkbox" formControlName="disponibilidad" /> Disponible</label>
          <div class="form-actions">
            <button class="ui-btn ui-btn--primary" type="submit" [disabled]="creandoProducto()">
              {{ creandoProducto() ? 'Creando…' : 'Crear producto' }}
            </button>
          </div>
        </form>
      </section>

      <!-- Listado de productos (paginado: solo trae la página visible) -->
      <section class="ui-card">
        <h3>Productos</h3>
        <div class="filtros-tabla">
          <input
            class="ui-control buscar-input"
            type="text"
            placeholder="Buscar por nombre…"
            [value]="filtroNombreTabla()"
            (input)="buscarProductoInput($any($event.target).value)"
          />
          <app-select
            [options]="categoriaFiltroOptions()"
            [value]="filtroCategoriaTabla()"
            (valueChange)="cambiarCategoriaFiltro($any($event))"
          ></app-select>
        </div>
        <table class="ui-table ui-table--cards">
          <thead>
            <tr>
              <th>Nombre</th><th>Categoría</th><th>Precio</th><th>Stock</th>
              <th>Mínimo</th><th>Disp.</th><th>Área</th><th>Estado</th>
              <th class="ta-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let p of productosTabla()">
              <td data-label="Nombre">{{ p.nombre }}</td>
              <td data-label="Categoría">{{ nombreCategoria(p.categoria_id) }}</td>
              <td data-label="Precio" class="mono">{{ p.precio | clp }}</td>
              <td data-label="Stock" class="mono" [class.bajo]="p.stock <= p.stock_minimo">{{ p.stock }}</td>
              <td data-label="Mínimo" class="mono">{{ p.stock_minimo }}</td>
              <td data-label="Disp.">
                <span class="ui-badge" [ngClass]="p.disponibilidad ? '' : 'ui-badge--muted'">
                  {{ p.disponibilidad ? 'Sí' : 'No' }}
                </span>
              </td>
              <td data-label="Área">{{ areaLabel(p.area) }}</td>
              <td data-label="Estado">
                <span class="ui-badge" [ngClass]="p.estado === 'activo' ? '' : 'ui-badge--muted'">{{ p.estado }}</span>
              </td>
              <td data-label="Acción" class="ta-right">
                <div class="acciones-fila">
                  <button
                    class="ui-btn ui-btn--secondary ui-btn--sm"
                    type="button"
                    *ngIf="puedeGestionar()"
                    (click)="iniciarEdicion(p)"
                  >
                    Editar
                  </button>
                  <button class="ui-btn ui-btn--secondary ui-btn--sm" type="button" (click)="verHistorial(p)">
                    Historial
                  </button>
                </div>
              </td>
            </tr>
            <tr *ngIf="productosTabla().length === 0">
              <td colspan="9" class="muted ui-cell-full">{{ cargandoTabla() ? 'Cargando…' : 'No hay productos.' }}</td>
            </tr>
          </tbody>
        </table>
        <app-paginacion
          [page]="pageProductos()"
          [total]="totalProductos()"
          [pageSize]="pageSizeProductos"
          (pageChange)="irAPaginaProductos($event)"
        ></app-paginacion>
      </section>

      <!-- Editar producto (RF_06, RF_18): info y stock mínimo (el stock se ajusta aparte) -->
      <section class="ui-card editar" *ngIf="editando() as e">
        <h3>Editar producto: {{ e.nombre }}</h3>
        <form [formGroup]="formEditar" (ngSubmit)="guardarEdicion()" class="form-grid">
          <label class="ui-field">Nombre <input class="ui-control" formControlName="nombre" /></label>
          <label class="ui-field">
            Categoría
            <app-select [options]="categoriaOptions()" formControlName="categoriaId"></app-select>
          </label>
          <label class="ui-field">
            Precio
            <input class="ui-control" type="text" inputmode="numeric" appClpInput formControlName="precio" />
          </label>
          <label class="ui-field">
            Costo (opcional)
            <input class="ui-control" type="text" inputmode="numeric" appClpInput formControlName="costo" />
            <small class="ayuda-campo">Para productos sin receta, como bebidas en lata.</small>
          </label>
          <label class="ui-field">
            Stock mínimo
            <input class="ui-control" type="number" min="0" appStockInput formControlName="stockMinimo" />
          </label>
          <label class="ui-field">
            Área
            <app-select [options]="areaOptions" formControlName="area"></app-select>
          </label>
          <label class="ui-field">
            Estado
            <app-select [options]="estadoProductoOptions" formControlName="estado"></app-select>
          </label>
          <label class="ui-field">
            Fecha de caducidad
            <input class="ui-control" type="date" formControlName="fechaCaducidad" />
          </label>
          <label class="ui-check"><input type="checkbox" formControlName="disponibilidad" /> Disponible</label>
          <div class="form-actions">
            <button class="ui-btn ui-btn--primary" type="submit" [disabled]="guardandoEdicion()">
              {{ guardandoEdicion() ? 'Guardando…' : 'Guardar datos del producto' }}
            </button>
            <button class="ui-btn ui-btn--secondary" type="button" (click)="cancelarEdicion()">Cancelar</button>
          </div>
        </form>

        <div class="receta" [formGroup]="formReceta">
          <h4>Receta (materias primas)</h4>
          <table class="ui-table ui-table--cards" formArrayName="items">
            <thead>
              <tr><th>Materia prima</th><th>Cantidad</th><th></th></tr>
            </thead>
            <tbody>
              <tr *ngFor="let it of itemsReceta.controls; let i = index" [formGroupName]="i">
                <td data-label="Materia prima">
                  <app-select [options]="materiaPrimaOptions()" formControlName="materiaPrimaId"></app-select>
                </td>
                <td data-label="Cantidad">
                  <input class="ui-control input-num" type="number" step="0.001" min="0" formControlName="cantidad" />
                </td>
                <td data-label="Acción">
                  <button class="ui-btn ui-btn--secondary ui-btn--sm" type="button" (click)="quitarLineaReceta(i)">Quitar</button>
                </td>
              </tr>
              <tr *ngIf="itemsReceta.length === 0">
                <td colspan="3" class="muted ui-cell-full">Sin receta definida.</td>
              </tr>
            </tbody>
          </table>
          <div class="form-actions">
            <button class="ui-btn ui-btn--secondary" type="button" (click)="agregarLineaReceta()">Agregar línea</button>
            <button class="ui-btn ui-btn--primary" type="button" [disabled]="guardandoReceta()" (click)="guardarReceta()">
              {{ guardandoReceta() ? 'Guardando…' : 'Guardar receta' }}
            </button>
          </div>
        </div>
      </section>

      <!-- Ajustar stock -->
      <section class="ui-card" *ngIf="puedeGestionar()">
        <h3>Ajustar stock</h3>
        <form [formGroup]="formStock" (ngSubmit)="ajustarStock()" class="form-grid">
          <label class="ui-field">
            Producto
            <app-select
              [options]="productoOptions()"
              placeholder="Selecciona un producto"
              formControlName="productoId"
            ></app-select>
          </label>
          <label class="ui-field">
            Cantidad
            <input class="ui-control" type="number" formControlName="cantidad" />
            <small class="hint">+ ingresa, − descuenta</small>
          </label>
          <label class="ui-field">Motivo <input class="ui-control" formControlName="motivo" /></label>
          <div class="form-actions">
            <button class="ui-btn ui-btn--primary" type="submit" [disabled]="ajustandoStock()">
              {{ ajustandoStock() ? 'Aplicando…' : 'Aplicar ajuste' }}
            </button>
          </div>
        </form>
      </section>

      <!-- Categorías -->
      <section class="ui-card">
        <h3>Categorías</h3>
        <form
          *ngIf="auth.tieneRol('administrador')"
          [formGroup]="formCategoria"
          (ngSubmit)="crearCategoria()"
          class="inline-form"
        >
          <input class="ui-control" formControlName="nombre" placeholder="Nueva categoría" />
          <button class="ui-btn ui-btn--primary" type="submit" [disabled]="creandoCategoria()">
            {{ creandoCategoria() ? 'Creando…' : 'Crear' }}
          </button>
        </form>
        <div class="chips">
          <span class="chip" *ngFor="let c of categorias()" [class.off]="c.estado !== 'activo'">{{ c.nombre }}</span>
          <span class="muted" *ngIf="categorias().length === 0">No hay categorías.</span>
        </div>
      </section>

      <!-- Alertas de stock bajo -->
      <section class="ui-card" *ngIf="puedeVerAvisos()">
        <h3>Alertas de stock bajo (sin resolver)</h3>
        <table class="ui-table ui-table--cards">
          <thead><tr><th>Producto</th><th>Stock al generar</th><th>Fecha</th></tr></thead>
          <tbody>
            <tr *ngFor="let a of avisos()">
              <td data-label="Producto">{{ nombreProducto(a.producto_id) }}</td>
              <td data-label="Stock al generar" class="mono">{{ a.stock_al_generar }}</td>
              <td data-label="Fecha">{{ a.created_at | date: 'dd/MM/yyyy' }}</td>
            </tr>
            <tr *ngIf="avisos().length === 0"><td colspan="3" class="muted ui-cell-full">Sin avisos pendientes.</td></tr>
          </tbody>
        </table>
      </section>

      <!-- Productos por vencer/vencidos -->
      <section class="ui-card" *ngIf="puedeVerAvisos()">
        <h3>Productos por vencer</h3>
        <table class="ui-table ui-table--cards">
          <thead><tr><th>Producto</th><th>Fecha de caducidad</th><th>Estado</th></tr></thead>
          <tbody>
            <tr *ngFor="let p of productosPorVencer()">
              <td data-label="Producto">{{ p.nombre }}</td>
              <td data-label="Fecha de caducidad">{{ p.fecha_caducidad | date: 'dd/MM/yyyy' }}</td>
              <td data-label="Estado">
                <span class="ui-badge" [class.badge-vencido]="p.vencido">{{ p.vencido ? 'Vencido' : 'Por vencer' }}</span>
              </td>
            </tr>
            <tr *ngIf="productosPorVencer().length === 0"><td colspan="3" class="muted ui-cell-full">Sin productos por vencer.</td></tr>
          </tbody>
        </table>
      </section>
    </div>

    <app-historial-stock
      *ngIf="historialProducto() as h"
      [productoId]="h.id"
      [nombreProducto]="h.nombre"
      (cerrar)="cerrarHistorial()"
    ></app-historial-stock>
  `,
  styles: [
    `
      .head { margin-bottom: 14px; }
      h2 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
      .sub { margin: 4px 0 0; color: var(--color-muted); font-size: 0.9rem; }

      .stack { display: flex; flex-direction: column; gap: 16px; }
      h3 { font-size: 1rem; font-weight: 700; margin: 0 0 14px; }

      .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; align-items: start; }
      .form-actions { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 10px; }
      @media (max-width: 480px) { .form-actions .ui-btn { flex: 1 1 auto; } }
      // Alinea el checkbox al fondo de su celda y lo centra con la altura del control (46px).
      .ui-check { align-self: end; min-height: 46px; }
      .hint { font-weight: 400; font-size: 0.72rem; color: var(--color-muted); }
      .ayuda-campo { font-weight: 400; font-size: 0.78rem; line-height: 1.35; color: var(--color-muted); }

      .inline-form { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
      .inline-form .ui-control { flex: 1 1 200px; }

      .filtros-tabla { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
      .buscar-input { flex: 1 1 220px; }
      .filtros-tabla app-select { flex: 1 1 200px; }

      .chips { display: flex; flex-wrap: wrap; gap: 8px; }
      .chip {
        padding: 4px 12px; border-radius: 999px; font-size: 0.85rem; font-weight: 600;
        background: var(--color-occupied); color: var(--color-navy);
      }
      .chip.off { background: var(--color-canvas); color: var(--color-muted); text-decoration: line-through; }

      // scroll-margin: al llevar el formulario a la vista no queda bajo la cabecera fija.
      .editar { border-color: var(--color-navy); scroll-margin-top: 110px; }
      .receta { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--color-border); }
      .receta h4 { font-size: 0.9rem; font-weight: 700; margin: 0 0 10px; }
      .receta td app-select { flex: 1 1 auto; min-width: 0; }
      .input-num { max-width: 120px; }
      .muted { color: var(--color-muted); font-size: 0.9rem; }
      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
      .bajo { color: var(--color-danger-strong); font-weight: 700; }
      .badge-vencido { background: var(--color-danger-strong); color: #fff; }
      .ta-right { text-align: right; }
      .acciones-fila { display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
    `,
  ],
})
export class InventarioComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(InventarioService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly categorias = signal<Categoria[]>([]);
  readonly productos = signal<Producto[]>([]);
  readonly avisos = signal<AvisoStock[]>([]);
  readonly productosPorVencer = signal<ProductoPorVencer[]>([]);
  readonly materiasPrimas = signal<MateriaPrima[]>([]);
  readonly error = signal<string | null>(null);

  readonly creandoCategoria = signal(false);
  readonly creandoProducto = signal(false);
  readonly guardandoEdicion = signal(false);
  readonly guardandoReceta = signal(false);
  readonly ajustandoStock = signal(false);

  // Tabla de productos: paginada por el servidor (solo trae la página visible).
  readonly pageSizeProductos = 20;
  readonly productosTabla = signal<Producto[]>([]);
  readonly pageProductos = signal(1);
  readonly totalProductos = signal(0);
  readonly cargandoTabla = signal(false);
  readonly filtroNombreTabla = signal('');
  readonly filtroCategoriaTabla = signal<number | null>(null);
  private buscarProductoTimer?: ReturnType<typeof setTimeout>;

  readonly areaOptions: SelectOption[] = [
    { value: 'cocina', label: 'Cocina' },
    { value: 'barra', label: 'Barra' },
  ];
  readonly estadoProductoOptions: SelectOption[] = [
    { value: 'activo', label: 'Activo' },
    { value: 'inactivo', label: 'Inactivo' },
  ];

  categoriaOptions(): SelectOption[] {
    return [
      { value: null, label: '— sin categoría —' },
      ...this.categorias().map((c) => ({ value: c.id, label: c.nombre })),
    ];
  }

  categoriaFiltroOptions(): SelectOption[] {
    return [
      { value: null, label: 'Todas las categorías' },
      ...this.categorias().map((c) => ({ value: c.id, label: c.nombre })),
    ];
  }

  productoOptions(): SelectOption[] {
    return this.productos().map((p) => ({ value: p.id, label: `${p.nombre} (stock: ${p.stock})` }));
  }

  readonly formCategoria = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
  });

  readonly formProducto = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    categoriaId: [null as number | null],
    precio: [null as number | null, [Validators.required, Validators.min(0)]],
    costo: [null as number | null, [Validators.min(0)]],
    stock: [0 as number | null, [Validators.min(0)]],
    stockMinimo: [0 as number | null, [Validators.min(0)]],
    area: this.fb.nonNullable.control<AreaProducto>('cocina', [Validators.required]),
    disponibilidad: [true],
    fechaCaducidad: [null as string | null],
  });

  readonly formStock = this.fb.nonNullable.group({
    productoId: [null as number | null, [Validators.required]],
    cantidad: [null as number | null, [Validators.required]],
    motivo: [''],
  });

  // Historial de stock (diálogo)
  readonly historialProducto = signal<{ id: number; nombre: string } | null>(null);

  // Edición de producto (RF_06/RF_18)
  readonly editando = signal<Producto | null>(null);
  readonly formEditar = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    categoriaId: [null as number | null],
    precio: [0 as number | null, [Validators.required, Validators.min(0)]],
    costo: [null as number | null, [Validators.min(0)]],
    stockMinimo: [0 as number | null, [Validators.min(0)]],
    area: this.fb.nonNullable.control<AreaProducto>('cocina', [Validators.required]),
    disponibilidad: [true],
    estado: this.fb.nonNullable.control<EstadoProducto>('activo', [Validators.required]),
    fechaCaducidad: [null as string | null],
  });

  readonly formReceta = this.fb.group({ items: this.fb.array<FormGroup>([]) });

  get itemsReceta(): FormArray {
    return this.formReceta.get('items') as FormArray;
  }

  materiaPrimaOptions(): SelectOption[] {
    return this.materiasPrimas().map((m) => ({ value: m.id, label: `${m.nombre} (${m.unidad_medida})` }));
  }

  puedeGestionar(): boolean {
    return this.auth.tieneRol('jefe_cocina', 'administrador');
  }

  puedeVerAvisos(): boolean {
    return this.auth.tieneRol('administrador', 'jefe_cocina');
  }

  ngOnInit(): void {
    this.cargarCategorias();
    this.cargarProductos();
    this.cargarProductosTabla();
    this.cargarMateriasPrimas();
    if (this.puedeVerAvisos()) {
      this.cargarAvisos();
      this.cargarProductosPorVencer();
    }
  }

  cargarProductosPorVencer(): void {
    this.service.listarProductosPorVencer().subscribe({
      next: (lista) => this.productosPorVencer.set(lista),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar los productos por vencer.'),
    });
  }

  cargarMateriasPrimas(): void {
    this.service.listarMateriasPrimas().subscribe({
      next: (lista) => this.materiasPrimas.set(lista),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las materias primas.'),
    });
  }

  // Búsqueda con debounce: evita disparar una consulta por cada tecla.
  buscarProductoInput(valor: string): void {
    this.filtroNombreTabla.set(valor);
    clearTimeout(this.buscarProductoTimer);
    this.buscarProductoTimer = setTimeout(() => {
      this.pageProductos.set(1);
      this.cargarProductosTabla();
    }, 300);
  }

  cambiarCategoriaFiltro(categoriaId: number | null): void {
    this.filtroCategoriaTabla.set(categoriaId);
    this.pageProductos.set(1);
    this.cargarProductosTabla();
  }

  irAPaginaProductos(pagina: number): void {
    this.pageProductos.set(pagina);
    this.cargarProductosTabla();
  }

  cargarProductosTabla(): void {
    this.cargandoTabla.set(true);
    this.service
      .listarProductosPagina({
        nombre: this.filtroNombreTabla() || undefined,
        categoriaId: this.filtroCategoriaTabla(),
        page: this.pageProductos(),
        pageSize: this.pageSizeProductos,
      })
      .subscribe({
        next: (r) => {
          this.productosTabla.set(r.data);
          this.totalProductos.set(r.total);
          this.cargandoTabla.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message ?? 'No se pudieron cargar los productos.');
          this.cargandoTabla.set(false);
        },
      });
  }

  areaLabel(area: AreaProducto): string {
    return area === 'barra' ? 'Barra' : 'Cocina';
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
    this.creandoCategoria.set(true);
    this.service.crearCategoria(this.formCategoria.getRawValue()).subscribe({
      next: () => {
        this.creandoCategoria.set(false);
        this.formCategoria.reset();
        this.cargarCategorias();
        this.toast.exito('Categoría creada.');
      },
      error: (err) => {
        this.creandoCategoria.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo crear la categoría.');
      },
    });
  }

  crearProducto(): void {
    if (this.formProducto.invalid) {
      this.formProducto.markAllAsTouched();
      return;
    }
    const v = this.formProducto.getRawValue();
    this.error.set(null);
    this.creandoProducto.set(true);
    this.service
      .crearProducto({
        nombre: v.nombre,
        categoria_id: v.categoriaId,
        precio: v.precio as number,
        stock: v.stock ?? 0,
        stock_minimo: v.stockMinimo ?? 0,
        disponibilidad: v.disponibilidad,
        area: v.area,
        fecha_caducidad: v.fechaCaducidad || null,
        costo: v.costo ?? null,
      })
      .subscribe({
        next: () => {
          this.creandoProducto.set(false);
          this.formProducto.reset({ area: 'cocina', disponibilidad: true, stock: 0, stockMinimo: 0, fechaCaducidad: null, costo: null });
          this.cargarProductos();
          this.cargarProductosTabla();
          if (this.puedeVerAvisos()) {
            this.cargarAvisos();
            this.cargarProductosPorVencer();
          }
          this.toast.exito('Producto creado.');
        },
        error: (err) => {
          this.creandoProducto.set(false);
          this.error.set(err?.error?.message ?? 'No se pudo crear el producto.');
        },
      });
  }

  iniciarEdicion(p: Producto): void {
    this.editando.set(p);
    this.formEditar.reset({
      nombre: p.nombre,
      categoriaId: p.categoria_id,
      precio: p.precio,
      costo: p.costo ?? null,
      stockMinimo: p.stock_minimo,
      area: p.area,
      disponibilidad: p.disponibilidad,
      estado: p.estado,
      fechaCaducidad: p.fecha_caducidad,
    });
    // El formulario aparece bajo la lista: se lleva a la vista para que se note que se abrió.
    setTimeout(() => document.querySelector('.editar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    const idEnEdicion = p.id;
    this.service.obtenerReceta(p.id).subscribe({
      next: (lineas) => {
        if (this.editando()?.id !== idEnEdicion) return; // llegó tarde: ya se está editando otro producto
        this.itemsReceta.clear();
        for (const l of lineas) {
          this.itemsReceta.push(
            this.fb.group({ materiaPrimaId: [l.materia_prima_id], cantidad: [l.cantidad, [Validators.required, Validators.min(0.001)]] })
          );
        }
      },
      error: (err) => {
        if (this.editando()?.id !== idEnEdicion) return; // llegó tarde: ya se está editando otro producto
        this.itemsReceta.clear();
        this.error.set(err?.error?.message ?? 'No se pudo cargar la receta.');
      },
    });
  }

  cancelarEdicion(): void {
    this.editando.set(null);
    this.itemsReceta.clear();
  }

  verHistorial(p: Producto): void {
    this.historialProducto.set({ id: p.id, nombre: p.nombre });
  }

  cerrarHistorial(): void {
    this.historialProducto.set(null);
  }

  guardarEdicion(): void {
    const e = this.editando();
    if (!e || this.formEditar.invalid) {
      this.formEditar.markAllAsTouched();
      return;
    }
    const v = this.formEditar.getRawValue();
    this.error.set(null);
    this.guardandoEdicion.set(true);
    this.service
      .actualizarProducto(e.id, {
        nombre: v.nombre,
        categoria_id: v.categoriaId,
        precio: v.precio as number,
        stock_minimo: v.stockMinimo ?? 0,
        area: v.area,
        disponibilidad: v.disponibilidad,
        estado: v.estado,
        fecha_caducidad: v.fechaCaducidad || null,
        // Siempre se envía: vacío (null) borra el costo guardado.
        costo: v.costo ?? null,
      })
      .subscribe({
        next: () => {
          this.guardandoEdicion.set(false);
          this.editando.set(null);
          this.cargarProductos();
          this.cargarProductosTabla();
          if (this.puedeVerAvisos()) {
            this.cargarAvisos();
            this.cargarProductosPorVencer();
          }
          this.toast.exito('Producto actualizado.');
        },
        error: (err) => {
          this.guardandoEdicion.set(false);
          this.error.set(err?.error?.message ?? 'No se pudo actualizar el producto.');
        },
      });
  }

  agregarLineaReceta(): void {
    this.itemsReceta.push(
      this.fb.group({ materiaPrimaId: [null as number | null, [Validators.required]], cantidad: [null as number | null, [Validators.required, Validators.min(0.001)]] })
    );
  }

  quitarLineaReceta(i: number): void {
    this.itemsReceta.removeAt(i);
  }

  guardarReceta(): void {
    const e = this.editando();
    if (!e || this.formReceta.invalid) {
      this.formReceta.markAllAsTouched();
      return;
    }
    const idGuardado = e.id;
    const items = this.itemsReceta.controls.map((c) => ({
      materia_prima_id: c.value.materiaPrimaId as number,
      cantidad: c.value.cantidad as number,
    }));
    this.error.set(null);
    this.guardandoReceta.set(true);
    this.service.guardarReceta(idGuardado, items).subscribe({
      next: (lineas) => {
        this.guardandoReceta.set(false);
        this.toast.exito('Receta guardada.');
        if (this.editando()?.id !== idGuardado) return; // se cambió de producto mientras guardaba: no tocar su formulario
        this.itemsReceta.clear();
        for (const l of lineas) {
          this.itemsReceta.push(
            this.fb.group({ materiaPrimaId: [l.materia_prima_id], cantidad: [l.cantidad, [Validators.required, Validators.min(0.001)]] })
          );
        }
      },
      error: (err) => {
        this.guardandoReceta.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo guardar la receta.');
      },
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
    this.ajustandoStock.set(true);
    this.service
      .ajustarStock(v.productoId as number, { cantidad: v.cantidad as number, motivo: v.motivo || undefined })
      .subscribe({
        next: () => {
          this.ajustandoStock.set(false);
          this.formStock.reset();
          this.cargarProductos();
          this.cargarProductosTabla();
          if (this.puedeVerAvisos()) this.cargarAvisos();
          this.toast.exito('Stock ajustado.');
        },
        error: (err) => {
          this.ajustandoStock.set(false);
          this.error.set(err?.error?.message ?? 'No se pudo ajustar el stock.');
        },
      });
  }
}
