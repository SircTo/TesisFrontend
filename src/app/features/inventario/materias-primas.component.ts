import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { InventarioService } from './inventario.service';
import { MateriaPrima, MateriaPrimaPorVencer, EstadoMateriaPrima } from '../../core/models/materia-prima.model';
import { AvisoStockMateriaPrima } from '../../core/models/aviso-stock-materia-prima.model';
import { ConfiguracionMateriaPrima } from '../../core/models/configuracion-materia-prima.model';
import { AuthService } from '../../core/services/auth.service';
import { StockInputDirective } from '../../shared/directives/stock-input.directive';
import { SelectComponent, SelectOption } from '../../shared/components/select.component';
import { ToastService } from '../../shared/services/toast.service';
import { PaginacionComponent } from '../../shared/components/paginacion.component';
import { HistorialStockMateriaPrimaComponent } from './historial-stock-materia-prima.component';

@Component({
  selector: 'app-materias-primas',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    StockInputDirective,
    SelectComponent,
    PaginacionComponent,
    HistorialStockMateriaPrimaComponent,
  ],
  template: `
    <div class="head">
      <h2>Materias primas</h2>
      <p class="sub">Insumos comprados a proveedores, independientes del catálogo de productos.</p>
    </div>

    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>

    <div class="stack">
      <!-- Interruptor global de descuento automático (Fase 2) -->
      <section class="ui-card config">
        <h3>Descuento automático de materia prima</h3>
        <label class="ui-check">
          <input
            type="checkbox"
            [checked]="configuracion().descuenta_automatico"
            [disabled]="!puedeConfigurar() || guardandoConfiguracion()"
            (change)="cambiarDescuentoAutomatico($any($event.target).checked)"
          />
          Descontar materia prima automáticamente al confirmar comandas
        </label>
        <small class="hint" *ngIf="!puedeConfigurar()">Solo el administrador puede cambiar este ajuste.</small>
      </section>

      <!-- Nueva materia prima -->
      <section class="ui-card" *ngIf="puedeGestionar()">
        <h3>Nueva materia prima</h3>
        <form [formGroup]="formCrear" (ngSubmit)="crear()" class="form-grid">
          <label class="ui-field">Nombre <input class="ui-control" formControlName="nombre" /></label>
          <label class="ui-field">Unidad de medida <input class="ui-control" placeholder="kg, litros, unidades…" formControlName="unidadMedida" /></label>
          <label class="ui-field">
            Stock inicial
            <input class="ui-control" type="number" step="0.001" min="0" appStockInput formControlName="stock" />
          </label>
          <label class="ui-field">
            Stock mínimo
            <input class="ui-control" type="number" step="0.001" min="0" appStockInput formControlName="stockMinimo" />
          </label>
          <label class="ui-field">
            Costo unitario (opcional)
            <input class="ui-control" type="number" step="0.01" min="0" inputmode="decimal" formControlName="costoUnitario" />
            <small class="muted ayuda-campo">Por unidad de medida. Se usa para el costo de mercadería vendida.</small>
          </label>
          <label class="ui-field">
            Fecha de caducidad
            <input class="ui-control" type="date" formControlName="fechaCaducidad" />
          </label>
          <div class="form-actions">
            <button class="ui-btn ui-btn--primary" type="submit" [disabled]="creando()">
              {{ creando() ? 'Creando…' : 'Crear materia prima' }}
            </button>
          </div>
        </form>
      </section>

      <!-- Listado (paginado: solo trae la página visible) -->
      <section class="ui-card">
        <h3>Materias primas</h3>
        <input
          class="ui-control buscar-input"
          type="text"
          placeholder="Buscar por nombre…"
          [value]="filtroNombre()"
          (input)="buscarInput($any($event.target).value)"
        />
        <table class="ui-table ui-table--cards">
          <thead>
            <tr>
              <th>Nombre</th><th>Unidad</th><th>Stock</th><th>Mínimo</th><th>Estado</th>
              <th class="ta-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let m of tabla()">
              <td data-label="Nombre">{{ m.nombre }}</td>
              <td data-label="Unidad">{{ m.unidad_medida }}</td>
              <td data-label="Stock" class="mono" [class.bajo]="m.stock <= m.stock_minimo">{{ m.stock | number: '1.0-3' }}</td>
              <td data-label="Mínimo" class="mono">{{ m.stock_minimo | number: '1.0-3' }}</td>
              <td data-label="Estado">
                <span class="ui-badge" [ngClass]="m.estado === 'activo' ? '' : 'ui-badge--muted'">{{ m.estado }}</span>
              </td>
              <td data-label="Acción" class="ta-right">
                <div class="acciones-fila">
                  <button
                    class="ui-btn ui-btn--secondary ui-btn--sm"
                    type="button"
                    *ngIf="puedeGestionar()"
                    (click)="iniciarEdicion(m)"
                  >
                    Editar
                  </button>
                  <button class="ui-btn ui-btn--secondary ui-btn--sm" type="button" (click)="verHistorial(m)">
                    Historial
                  </button>
                </div>
              </td>
            </tr>
            <tr *ngIf="tabla().length === 0">
              <td colspan="6" class="muted ui-cell-full">{{ cargandoTabla() ? 'Cargando…' : 'No hay materias primas.' }}</td>
            </tr>
          </tbody>
        </table>
        <app-paginacion [page]="pagina()" [total]="total()" [pageSize]="pageSize" (pageChange)="irAPagina($event)"></app-paginacion>
      </section>

      <!-- Editar -->
      <section class="ui-card editar" *ngIf="editando() as e">
        <h3>Editar materia prima: {{ e.nombre }}</h3>
        <form [formGroup]="formEditar" (ngSubmit)="guardarEdicion()" class="form-grid">
          <label class="ui-field">Nombre <input class="ui-control" formControlName="nombre" /></label>
          <label class="ui-field">Unidad de medida <input class="ui-control" formControlName="unidadMedida" /></label>
          <label class="ui-field">
            Stock mínimo
            <input class="ui-control" type="number" step="0.001" min="0" appStockInput formControlName="stockMinimo" />
          </label>
          <label class="ui-field">
            Costo unitario (opcional)
            <input class="ui-control" type="number" step="0.01" min="0" inputmode="decimal" formControlName="costoUnitario" />
            <small class="muted ayuda-campo">Por unidad de medida. Se usa para el costo de mercadería vendida.</small>
          </label>
          <label class="ui-field">
            Estado
            <app-select [options]="estadoOptions" formControlName="estado"></app-select>
          </label>
          <label class="ui-field">
            Fecha de caducidad
            <input class="ui-control" type="date" formControlName="fechaCaducidad" />
          </label>
          <div class="form-actions">
            <button class="ui-btn ui-btn--primary" type="submit" [disabled]="guardandoEdicion()">
              {{ guardandoEdicion() ? 'Guardando…' : 'Guardar cambios' }}
            </button>
            <button class="ui-btn ui-btn--secondary" type="button" (click)="cancelarEdicion()">Cancelar</button>
          </div>
        </form>
      </section>

      <!-- Ajustar stock -->
      <section class="ui-card" *ngIf="puedeGestionar()">
        <h3>Ajustar stock</h3>
        <form [formGroup]="formStock" (ngSubmit)="ajustarStock()" class="form-grid">
          <label class="ui-field">
            Materia prima
            <app-select
              [options]="materiaPrimaOptions()"
              placeholder="Selecciona una materia prima"
              formControlName="materiaPrimaId"
            ></app-select>
          </label>
          <label class="ui-field">
            Cantidad
            <input class="ui-control" type="number" step="0.001" formControlName="cantidad" />
            <small class="hint">+ ingresa, − descuenta (puede dejar el stock en negativo)</small>
          </label>
          <label class="ui-field">Motivo <input class="ui-control" formControlName="motivo" /></label>
          <div class="form-actions">
            <button class="ui-btn ui-btn--primary" type="submit" [disabled]="ajustando()">
              {{ ajustando() ? 'Aplicando…' : 'Aplicar ajuste' }}
            </button>
          </div>
        </form>
      </section>

      <!-- Alertas de stock bajo -->
      <section class="ui-card" *ngIf="puedeVerAvisos()">
        <h3>Alertas de stock bajo (sin resolver)</h3>
        <table class="ui-table ui-table--cards">
          <thead><tr><th>Materia prima</th><th>Stock al generar</th><th>Fecha</th></tr></thead>
          <tbody>
            <tr *ngFor="let a of avisos()">
              <td data-label="Materia prima">{{ nombreMateriaPrima(a.materia_prima_id) }}</td>
              <td data-label="Stock al generar" class="mono">{{ a.stock_al_generar | number: '1.0-3' }} {{ unidadMateriaPrima(a.materia_prima_id) }}</td>
              <td data-label="Fecha">{{ a.created_at | date: 'dd/MM/yyyy' }}</td>
            </tr>
            <tr *ngIf="avisos().length === 0"><td colspan="3" class="muted ui-cell-full">Sin avisos pendientes.</td></tr>
          </tbody>
        </table>
      </section>

      <!-- Materias primas por vencer/vencidas -->
      <section class="ui-card" *ngIf="puedeVerAvisos()">
        <h3>Materias primas por vencer</h3>
        <table class="ui-table ui-table--cards">
          <thead><tr><th>Materia prima</th><th>Fecha de caducidad</th><th>Estado</th></tr></thead>
          <tbody>
            <tr *ngFor="let m of materiasPrimasPorVencer()">
              <td data-label="Materia prima">{{ m.nombre }}</td>
              <td data-label="Fecha de caducidad">{{ m.fecha_caducidad | date: 'dd/MM/yyyy' }}</td>
              <td data-label="Estado">
                <span class="ui-badge" [class.badge-vencido]="m.vencido">{{ m.vencido ? 'Vencido' : 'Por vencer' }}</span>
              </td>
            </tr>
            <tr *ngIf="materiasPrimasPorVencer().length === 0"><td colspan="3" class="muted ui-cell-full">Sin materias primas por vencer.</td></tr>
          </tbody>
        </table>
      </section>
    </div>

    <app-historial-stock-materia-prima
      *ngIf="historialAbierto() as h"
      [materiaPrimaId]="h.id"
      [nombreMateriaPrima]="h.nombre"
      [unidadMedida]="h.unidadMedida"
      (cerrar)="cerrarHistorial()"
    ></app-historial-stock-materia-prima>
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
      .hint { font-weight: 400; font-size: 0.72rem; color: var(--color-muted); }

      .buscar-input { width: 100%; margin-bottom: 14px; }

      // scroll-margin: al llevar el formulario a la vista no queda bajo la cabecera fija.
      .editar { border-color: var(--color-navy); scroll-margin-top: 110px; }
      .config .ui-check { display: flex; align-items: center; gap: 8px; font-weight: 600; }
      .config .hint { display: block; margin-top: 6px; }
      .muted { color: var(--color-muted); font-size: 0.9rem; }
      .ayuda-campo { font-weight: 400; font-size: 0.78rem; line-height: 1.35; }
      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
      .bajo { color: var(--color-danger-strong); font-weight: 700; }
      .badge-vencido { background: var(--color-danger-strong); color: #fff; }
      .ta-right { text-align: right; }
      .acciones-fila { display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
    `,
  ],
})
export class MateriasPrimasComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(InventarioService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly materiasPrimas = signal<MateriaPrima[]>([]);
  readonly avisos = signal<AvisoStockMateriaPrima[]>([]);
  readonly materiasPrimasPorVencer = signal<MateriaPrimaPorVencer[]>([]);
  readonly configuracion = signal<ConfiguracionMateriaPrima>({ descuenta_automatico: false });
  readonly guardandoConfiguracion = signal(false);
  readonly error = signal<string | null>(null);

  readonly creando = signal(false);
  readonly guardandoEdicion = signal(false);
  readonly ajustando = signal(false);

  readonly pageSize = 20;
  readonly tabla = signal<MateriaPrima[]>([]);
  readonly pagina = signal(1);
  readonly total = signal(0);
  readonly cargandoTabla = signal(false);
  readonly filtroNombre = signal('');
  private buscarTimer?: ReturnType<typeof setTimeout>;

  readonly estadoOptions: SelectOption[] = [
    { value: 'activo', label: 'Activo' },
    { value: 'inactivo', label: 'Inactivo' },
  ];

  materiaPrimaOptions(): SelectOption[] {
    return this.materiasPrimas().map((m) => ({ value: m.id, label: `${m.nombre} (stock: ${m.stock} ${m.unidad_medida})` }));
  }

  readonly formCrear = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    unidadMedida: ['', [Validators.required]],
    stock: [0 as number | null, [Validators.min(0)]],
    stockMinimo: [0 as number | null, [Validators.min(0)]],
    costoUnitario: [null as number | null, [Validators.min(0)]],
    fechaCaducidad: [null as string | null],
  });

  readonly formStock = this.fb.nonNullable.group({
    materiaPrimaId: [null as number | null, [Validators.required]],
    cantidad: [null as number | null, [Validators.required]],
    motivo: [''],
  });

  readonly historialAbierto = signal<{ id: number; nombre: string; unidadMedida: string } | null>(null);

  readonly editando = signal<MateriaPrima | null>(null);
  readonly formEditar = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    unidadMedida: ['', [Validators.required]],
    stockMinimo: [0 as number | null, [Validators.min(0)]],
    costoUnitario: [null as number | null, [Validators.min(0)]],
    estado: this.fb.nonNullable.control<EstadoMateriaPrima>('activo', [Validators.required]),
    fechaCaducidad: [null as string | null],
  });

  puedeGestionar(): boolean {
    return this.auth.tieneRol('jefe_cocina', 'administrador');
  }

  puedeVerAvisos(): boolean {
    return this.auth.tieneRol('administrador', 'jefe_cocina');
  }

  puedeConfigurar(): boolean {
    return this.auth.tieneRol('administrador');
  }

  ngOnInit(): void {
    this.cargarMateriasPrimas();
    this.cargarTabla();
    this.cargarConfiguracion();
    if (this.puedeVerAvisos()) {
      this.cargarAvisos();
      this.cargarMateriasPrimasPorVencer();
    }
  }

  cargarMateriasPrimasPorVencer(): void {
    this.service.listarMateriasPrimasPorVencer().subscribe({
      next: (lista) => this.materiasPrimasPorVencer.set(lista),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las materias primas por vencer.'),
    });
  }

  buscarInput(valor: string): void {
    this.filtroNombre.set(valor);
    clearTimeout(this.buscarTimer);
    this.buscarTimer = setTimeout(() => {
      this.pagina.set(1);
      this.cargarTabla();
    }, 300);
  }

  irAPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargarTabla();
  }

  cargarTabla(): void {
    this.cargandoTabla.set(true);
    this.service
      .listarMateriasPrimasPagina({ nombre: this.filtroNombre() || undefined, page: this.pagina(), pageSize: this.pageSize })
      .subscribe({
        next: (r) => {
          this.tabla.set(r.data);
          this.total.set(r.total);
          this.cargandoTabla.set(false);
        },
        error: (err) => {
          this.error.set(err?.error?.message ?? 'No se pudieron cargar las materias primas.');
          this.cargandoTabla.set(false);
        },
      });
  }

  nombreMateriaPrima(id: number): string {
    return this.materiasPrimas().find((m) => m.id === id)?.nombre ?? `#${id}`;
  }

  unidadMateriaPrima(id: number): string {
    return this.materiasPrimas().find((m) => m.id === id)?.unidad_medida ?? '';
  }

  cargarMateriasPrimas(): void {
    this.service.listarMateriasPrimas().subscribe({
      next: (lista) => this.materiasPrimas.set(lista),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las materias primas.'),
    });
  }

  cargarAvisos(): void {
    this.service.listarAvisosMateriaPrima('pendiente').subscribe({
      next: (lista) => this.avisos.set(lista),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar los avisos.'),
    });
  }

  cargarConfiguracion(): void {
    this.service.obtenerConfiguracionMateriaPrima().subscribe({
      next: (c) => this.configuracion.set(c),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cargar la configuración.'),
    });
  }

  cambiarDescuentoAutomatico(valor: boolean): void {
    const anterior = this.configuracion();
    this.error.set(null);
    this.configuracion.set({ ...anterior, descuenta_automatico: valor });
    this.guardandoConfiguracion.set(true);
    this.service.actualizarConfiguracionMateriaPrima(valor).subscribe({
      next: (c) => {
        this.configuracion.set(c);
        this.guardandoConfiguracion.set(false);
        this.toast.exito(c.descuenta_automatico ? 'Descuento automático activado.' : 'Descuento automático desactivado.');
      },
      error: (err) => {
        this.configuracion.set(anterior);
        this.guardandoConfiguracion.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo actualizar la configuración.');
      },
    });
  }

  crear(): void {
    if (this.formCrear.invalid) {
      this.formCrear.markAllAsTouched();
      return;
    }
    const v = this.formCrear.getRawValue();
    this.error.set(null);
    this.creando.set(true);
    this.service
      .crearMateriaPrima({
        nombre: v.nombre,
        unidad_medida: v.unidadMedida,
        stock: v.stock ?? 0,
        stock_minimo: v.stockMinimo ?? 0,
        fecha_caducidad: v.fechaCaducidad || null,
        costo_unitario: v.costoUnitario ?? null,
      })
      .subscribe({
        next: () => {
          this.creando.set(false);
          this.formCrear.reset({ stock: 0, stockMinimo: 0, fechaCaducidad: null, costoUnitario: null });
          this.cargarMateriasPrimas();
          this.cargarTabla();
          if (this.puedeVerAvisos()) {
            this.cargarAvisos();
            this.cargarMateriasPrimasPorVencer();
          }
          this.toast.exito('Materia prima creada.');
        },
        error: (err) => {
          this.creando.set(false);
          this.error.set(err?.error?.message ?? 'No se pudo crear la materia prima.');
        },
      });
  }

  iniciarEdicion(m: MateriaPrima): void {
    this.editando.set(m);
    this.formEditar.reset({
      nombre: m.nombre,
      unidadMedida: m.unidad_medida,
      stockMinimo: m.stock_minimo,
      costoUnitario: m.costo_unitario ?? null,
      estado: m.estado,
      fechaCaducidad: m.fecha_caducidad,
    });
    // El formulario aparece bajo la lista: se lleva a la vista para que se note que se abrió.
    setTimeout(() => document.querySelector('.editar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  cancelarEdicion(): void {
    this.editando.set(null);
  }

  verHistorial(m: MateriaPrima): void {
    this.historialAbierto.set({ id: m.id, nombre: m.nombre, unidadMedida: m.unidad_medida });
  }

  cerrarHistorial(): void {
    this.historialAbierto.set(null);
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
      .actualizarMateriaPrima(e.id, {
        nombre: v.nombre,
        unidad_medida: v.unidadMedida,
        stock_minimo: v.stockMinimo ?? 0,
        estado: v.estado,
        fecha_caducidad: v.fechaCaducidad || null,
        // Siempre se envía: vacío (null) borra el costo guardado.
        costo_unitario: v.costoUnitario ?? null,
      })
      .subscribe({
        next: () => {
          this.guardandoEdicion.set(false);
          this.editando.set(null);
          this.cargarMateriasPrimas();
          this.cargarTabla();
          if (this.puedeVerAvisos()) {
            this.cargarAvisos();
            this.cargarMateriasPrimasPorVencer();
          }
          this.toast.exito('Materia prima actualizada.');
        },
        error: (err) => {
          this.guardandoEdicion.set(false);
          this.error.set(err?.error?.message ?? 'No se pudo actualizar la materia prima.');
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
    this.ajustando.set(true);
    this.service
      .ajustarStockMateriaPrima(v.materiaPrimaId as number, { cantidad: v.cantidad as number, motivo: v.motivo || undefined })
      .subscribe({
        next: () => {
          this.ajustando.set(false);
          this.formStock.reset();
          this.cargarMateriasPrimas();
          this.cargarTabla();
          if (this.puedeVerAvisos()) this.cargarAvisos();
          this.toast.exito('Stock ajustado.');
        },
        error: (err) => {
          this.ajustando.set(false);
          this.error.set(err?.error?.message ?? 'No se pudo ajustar el stock.');
        },
      });
  }
}
