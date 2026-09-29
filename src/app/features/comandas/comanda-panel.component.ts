import { Component, EventEmitter, Input, OnInit, Output, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { ComandasService } from './comandas.service';
import { VentasService } from '../ventas/ventas.service';
import { InventarioService } from '../inventario/inventario.service';
import { TiposClienteService } from '../tipos-cliente/tipos-cliente.service';
import { ComandaDetallada, ComandaItem } from '../../core/models/comanda.model';
import { Producto } from '../../core/models/producto.model';
import { Categoria } from '../../core/models/categoria.model';
import { TipoCliente } from '../../core/models/tipo-cliente.model';
import { TipoPago } from '../../core/models/venta.model';
import { AuthService } from '../../core/services/auth.service';
import { ClpPipe } from '../../shared/pipes/clp.pipe';
import { redondearPorcentaje } from '../../shared/pipes/porcentaje.pipe';
import { SelectComponent, SelectOption } from '../../shared/components/select.component';
import { ToastService } from '../../shared/services/toast.service';
import { agruparPorEnvio, estadoItem } from './comanda.util';

/**
 * Panel de gestión de una comanda (se abre al tocar una mesa).
 * Los productos se añaden tocándolos en el catálogo; la cantidad se ajusta con − / +.
 */
@Component({
  selector: 'app-comanda-panel',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ClpPipe, SelectComponent],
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

      <!-- Catálogo: elegir productos tocándolos (solo comanda abierta) -->
      <div class="catalogo" *ngIf="editable(c)">
        <div class="buscar">
          <input
            class="ui-control"
            type="text"
            placeholder="Buscar producto…"
            [value]="busqueda()"
            (input)="busqueda.set($any($event.target).value)"
          />
          <button type="button" class="buscar-x" *ngIf="busqueda()" aria-label="Limpiar búsqueda" (click)="busqueda.set('')">
            ×
          </button>
        </div>

        <div class="cat-pills">
          <button type="button" class="ui-pill" [class.on]="categoriaFiltro() === null" (click)="categoriaFiltro.set(null)">Todas</button>
          <button
            type="button"
            class="ui-pill"
            *ngFor="let cat of categorias()"
            [class.on]="categoriaFiltro() === cat.id"
            (click)="categoriaFiltro.set(cat.id)"
          >
            {{ cat.nombre }}
          </button>
        </div>
        <div class="prod-grid">
          <button
            type="button"
            class="prod"
            *ngFor="let p of productosFiltrados()"
            [class.busy]="agregandoId() === p.id"
            [disabled]="agregandoId() !== null"
            (click)="agregar(p.id)"
          >
            <span class="pnombre">{{ p.nombre }}</span>
            <span class="pprecio mono" *ngIf="agregandoId() !== p.id">{{ p.precio | clp }}</span>
            <span class="pprecio mono" *ngIf="agregandoId() === p.id">Añadiendo…</span>
          </button>
        </div>
        <p class="empty" *ngIf="productosFiltrados().length === 0 && !busqueda()">No hay productos disponibles.</p>
        <p class="empty" *ngIf="productosFiltrados().length === 0 && busqueda()">
          Sin resultados para “{{ busqueda() }}”.
        </p>
      </div>

      <!-- Productos: primero lo que falta enviar, luego cada envío con su estado -->
      <ng-container *ngIf="grupos() as g">
        <ng-container *ngIf="g.porEnviar.length > 0">
          <h4 class="gt">Por enviar</h4>
          <div class="items-scroll">
            <table class="ui-table ui-table--cards">
              <thead><tr><th>Producto</th><th>Cantidad</th><th>Subtotal</th><th></th></tr></thead>
              <tbody>
                <tr *ngFor="let it of g.porEnviar" [class.busy]="procesandoItemId() === it.id">
                  <td data-label="Producto">{{ it.producto_nombre }}</td>
                  <td data-label="Cantidad">
                    <div class="qty">
                      <button type="button" class="qbtn" [disabled]="procesandoItemId() !== null" aria-label="Quitar uno" (click)="decrementar(it)">−</button>
                      <span class="qval">{{ it.cantidad }}</span>
                      <button type="button" class="qbtn" [disabled]="procesandoItemId() !== null" aria-label="Agregar uno" (click)="incrementar(it)">+</button>
                    </div>
                  </td>
                  <td data-label="Subtotal" class="mono">{{ subtotalItem(it) | clp }}</td>
                  <td data-label="">
                    <button type="button" class="ui-btn ui-btn--danger ui-btn--sm" [disabled]="procesandoItemId() !== null" aria-label="Quitar producto" (click)="quitarItem(it.id)">×</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </ng-container>

        <ng-container *ngFor="let e of g.envios">
          <h4 class="gt">Envío {{ e.numero }}<ng-container *ngIf="e.createdAt"> · {{ e.createdAt | date: 'HH:mm' }}</ng-container></h4>
          <div class="items-scroll">
            <table class="ui-table ui-table--cards">
              <thead><tr><th>Producto</th><th>Cantidad</th><th>Subtotal</th><th>Estado</th><th></th></tr></thead>
              <tbody>
                <tr *ngFor="let it of e.items" [class.busy]="procesandoItemId() === it.id">
                  <td data-label="Producto">{{ it.producto_nombre }}</td>
                  <td data-label="Cantidad">{{ it.cantidad }}</td>
                  <td data-label="Subtotal" class="mono">{{ subtotalItem(it) | clp }}</td>
                  <td data-label="Estado"><span class="ui-badge est-item" [ngClass]="estado(it)">{{ etiquetaEstado(it) }}</span></td>
                  <td data-label="">
                    <button
                      type="button"
                      class="ui-btn ui-btn--secondary ui-btn--sm"
                      *ngIf="c.estado === 'en_preparacion' && !it.entregado"
                      [disabled]="procesandoItemId() !== null"
                      (click)="entregarItem(it.id)"
                    >
                      Entregar
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </ng-container>

        <p class="empty" *ngIf="c.items.length === 0">Aún no hay productos.</p>
      </ng-container>

      <label class="ui-field tc" *ngIf="c.estado === 'abierta'">
        Tipo de cliente
        <app-select
          [options]="tipoClienteOptions()"
          [value]="tipoClienteValor(c)"
          (valueChange)="cambiarTipoCliente($any($event))"
        ></app-select>
      </label>

      <div class="resumen mono">
        <span>Subtotal: {{ c.resumen.subtotal | clp }}</span>
        <span>Descuento: {{ c.resumen.descuento_tipo_cliente | clp }}</span>
        <strong>Total: {{ c.resumen.total | clp }}</strong>
      </div>

      <div class="acciones">
        <button
          class="ui-btn ui-btn--primary"
          type="button"
          *ngIf="editable(c) && grupos().porEnviar.length > 0"
          [disabled]="accionEnCurso() !== null"
          (click)="enviar()"
        >
          {{ accionEnCurso() === 'enviar' ? 'Enviando…' : 'Enviar (' + grupos().porEnviar.length + ')' }}
        </button>
        <button
          class="ui-btn ui-btn--secondary"
          type="button"
          *ngIf="c.estado === 'en_preparacion' && grupos().porEnviar.length === 0"
          [disabled]="accionEnCurso() !== null"
          (click)="marcarEntregada()"
        >
          {{ accionEnCurso() === 'entregar' ? 'Marcando…' : 'Marcar entregada' }}
        </button>
        <button
          class="ui-btn ui-btn--secondary"
          type="button"
          *ngIf="c.estado === 'entregada'"
          [disabled]="accionEnCurso() !== null"
          (click)="solicitarCuenta()"
        >
          {{ accionEnCurso() === 'cuenta' ? 'Solicitando…' : 'Solicitar cuenta' }}
        </button>
        <button
          class="ui-btn ui-btn--danger"
          type="button"
          *ngIf="esAdmin() && editable(c)"
          [disabled]="accionEnCurso() !== null"
          (click)="anular()"
        >
          {{ accionEnCurso() === 'anular' ? 'Anulando…' : 'Anular' }}
        </button>
      </div>

      <!-- Cobro -->
      <div class="cobro" *ngIf="c.estado === 'entregada'">
        <h4>Cobro</h4>
        <form [formGroup]="formCobro" (ngSubmit)="cobrar()">
          <div formArrayName="pagos" class="pagos">
            <div class="pago" *ngFor="let p of pagos.controls; let i = index" [formGroupName]="i">
              <span class="pn">Pago {{ i + 1 }}</span>
              <app-select [options]="tipoPagoOptions" formControlName="tipoPago"></app-select>
              <input class="ui-control" type="number" formControlName="monto" placeholder="Monto" />
              <button type="button" class="ui-btn ui-btn--danger ui-btn--sm" *ngIf="pagos.length > 1" (click)="quitarPago(i)">×</button>
            </div>
            <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" (click)="agregarPago()">Agregar pago</button>
          </div>

          <!-- Con un solo pago, todos los productos se asocian a él automáticamente. -->
          <table class="ui-table" *ngIf="pagos.length > 1">
            <thead><tr><th>Producto</th><th>Monto</th><th>Pago</th></tr></thead>
            <tbody>
              <tr *ngFor="let it of c.items">
                <td>{{ it.producto_nombre }}</td>
                <td class="mono">{{ montoProducto(it) | clp }}</td>
                <td>
                  <app-select
                    [options]="pagoOptions()"
                    [value]="asignaciones()[it.id] ?? null"
                    (valueChange)="asignar(it.id, $any($event))"
                  ></app-select>
                </td>
              </tr>
            </tbody>
          </table>

          <div class="propina">
            <span class="pl">Propina</span>
            <div class="pct-row">
              <input
                class="ui-control pct-input"
                type="number"
                min="0"
                max="100"
                list="propina-sugeridas"
                placeholder="%"
                [value]="propinaManual() ? '' : (propinaPorcentaje() ?? '')"
                (change)="cambiarPropinaPctManual($any($event.target).value)"
              />
              <datalist id="propina-sugeridas">
                <option *ngFor="let pct of propinaPcts" [value]="pct"></option>
              </datalist>
              <span class="pct-signo">%</span>
              <input
                class="ui-control pct-monto"
                type="number"
                min="0"
                formControlName="propina"
                (input)="onPropinaMontoInput()"
              />
            </div>
          </div>

          <div class="mono totales">
            Monto a pagar: <strong>{{ montoAPagar() | clp }}</strong> · Suma de pagos: {{ sumaPagos() | clp }}
          </div>
          <button class="ui-btn ui-btn--primary ui-btn--block" type="submit" [disabled]="cobrando()">
            {{ cobrando() ? 'Registrando…' : 'Registrar cobro' }}
          </button>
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

      .catalogo { margin: 12px 0 16px; }
      .buscar { position: relative; margin-bottom: 10px; }
      .buscar .ui-control { width: 100%; padding-right: 36px; }
      .buscar-x {
        position: absolute; top: 0; right: 0; height: 100%; width: 36px;
        border: 0; background: none; color: var(--color-muted); font-size: 1.2rem; line-height: 1; cursor: pointer;
      }
      .buscar-x:hover { color: var(--color-ink); }
      .cat-pills { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
      .prod-grid {
        display: grid; grid-template-columns: repeat(auto-fill, minmax(122px, 1fr)); gap: 8px;
        max-height: min(320px, 42vh); overflow-y: auto; padding-right: 4px;
      }
      .prod {
        display: flex; flex-direction: column; gap: 4px; align-items: flex-start; text-align: left;
        min-height: 58px; padding: 10px 12px; border: 1px solid var(--color-border); border-radius: var(--radius-sm);
        background: var(--color-surface); font: inherit; cursor: pointer;
      }
      .prod:hover { border-color: var(--color-navy); background: var(--color-canvas); }
      .prod:disabled { opacity: 0.55; cursor: default; }
      .prod.busy { opacity: 1; border-color: var(--color-navy); }
      .prod .pnombre { font-weight: 600; font-size: 0.9rem; line-height: 1.15; }
      .prod .pprecio { font-size: 0.8rem; color: var(--color-muted); }
      .prod.busy .pprecio { color: var(--color-navy); font-weight: 600; }
      .empty { color: var(--color-muted); font-size: 0.9rem; }

      .items-scroll { max-height: min(280px, 34vh); overflow-y: auto; margin-bottom: 12px; }
      .items-scroll thead th { position: sticky; top: 0; background: var(--color-surface); z-index: 1; }
      .items-scroll tbody tr.busy { opacity: 0.55; }
      .gt { margin: 14px 0 6px; font-size: 0.85rem; font-weight: 700; color: var(--color-ink-2); text-transform: uppercase; letter-spacing: 0.03em; }
      // .ui-badge capitaliza cada palabra; estas etiquetas son frases ("Listo para retirar").
      .est-item { text-transform: none; }
      .est-item.pendiente { background: var(--color-canvas); color: var(--color-muted); }
      .est-item.listo { background: #dcfce7; color: #166534; }
      .est-item.entregado { background: var(--color-occupied); color: var(--color-navy); }

      .qty { display: inline-flex; align-items: center; gap: 8px; }
      .qbtn {
        width: 32px; height: 32px; border: 1px solid var(--color-border); border-radius: 8px;
        background: var(--color-surface); color: var(--color-navy); font: inherit; font-size: 1.1rem; line-height: 1; cursor: pointer;
      }
      .qbtn:hover { background: var(--color-canvas); }
      .qval { min-width: 22px; text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; }

      .resumen { display: flex; flex-wrap: wrap; gap: 16px; margin: 12px 0; font-variant-numeric: tabular-nums; color: var(--color-ink-2); }
      .acciones { display: flex; flex-wrap: wrap; gap: 10px; margin: 14px 0; }
      .cobro { border-top: 1px solid var(--color-border); margin-top: 16px; padding-top: 14px; }
      .cobro h4 { margin: 0 0 12px; font-size: 0.95rem; font-weight: 700; }
      .cobro form { display: flex; flex-direction: column; gap: 12px; }
      .cobro .ui-field { max-width: 200px; }
      .pagos { display: flex; flex-direction: column; gap: 8px; }
      .pago { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .pago .pn { font-size: 0.8rem; font-weight: 600; color: var(--color-muted); min-width: 56px; }
      .pago .ui-control { flex: 1 1 auto; min-width: 0; }
      .pago app-select { flex: 1 1 auto; min-width: 0; }

      .propina { display: flex; flex-direction: column; gap: 8px; }
      .propina .pl { font-size: 0.8125rem; font-weight: 600; color: var(--color-ink-2); }
      .pct-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
      .pct-input {
        width: 60px; padding: 0 8px; text-align: center;
        -moz-appearance: textfield;
      }
      .pct-input::-webkit-outer-spin-button,
      .pct-input::-webkit-inner-spin-button {
        -webkit-appearance: none;
        margin: 0;
      }
      .pct-signo { color: var(--color-muted); font-weight: 600; }
      .pct-monto { width: 130px; margin-left: auto; }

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
  /** Se emite una vez cuando la comanda terminó de cargar (para animar el sheet ya con contenido). */
  @Output() listo = new EventEmitter<void>();

  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ComandasService);
  private readonly ventasService = inject(VentasService);
  private readonly inventarioService = inject(InventarioService);
  private readonly tiposService = inject(TiposClienteService);
  private readonly auth = inject(AuthService);
  private readonly toastService = inject(ToastService);

  readonly sel = signal<ComandaDetallada | null>(null);
  readonly productos = signal<Producto[]>([]);
  readonly categorias = signal<Categoria[]>([]);
  readonly categoriaFiltro = signal<number | null>(null);
  readonly busqueda = signal('');
  readonly tipos = signal<TipoCliente[]>([]);
  readonly error = signal<string | null>(null);
  readonly asignaciones = signal<Record<number, number | null>>({});
  private contadorPago = 0;

  // Feedback de acciones en curso: deshabilitan controles y evitan doble clic.
  readonly agregandoId = signal<number | null>(null);
  readonly procesandoItemId = signal<number | null>(null);
  readonly accionEnCurso = signal<'enviar' | 'entregar' | 'cuenta' | 'anular' | null>(null);
  readonly cobrando = signal(false);

  // Propina por porcentaje (10/20/30% o uno escrito a mano); también editable como monto.
  readonly propinaPcts = [10, 20, 30];
  readonly propinaPorcentaje = signal<number | null>(10);
  readonly propinaManual = signal(false);
  // Total de la comanda sobre el que se calcularon la propina y el Pago 1
  // (null = el cobro aún no se preparó para la entrega actual).
  private totalCobroCalculado: number | null = null;

  readonly tipoPagoOptions: SelectOption[] = [
    { value: 'efectivo', label: 'Efectivo' },
    { value: 'tarjeta', label: 'Tarjeta' },
    { value: 'transferencia', label: 'Transferencia' },
  ];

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
    this.inventarioService.listarCategorias().subscribe({ next: (l) => this.categorias.set(l), error: () => {} });
    this.tiposService.listar().subscribe({ next: (l) => this.tipos.set(l), error: () => {} });
  }

  readonly grupos = computed(() => agruparPorEnvio(this.sel()?.items ?? []));

  esAdmin(): boolean {
    return this.auth.tieneRol('administrador');
  }

  editable(c: ComandaDetallada): boolean {
    return c.estado === 'abierta' || c.estado === 'en_preparacion' || c.estado === 'entregada';
  }

  estado(it: ComandaItem) {
    return estadoItem(it);
  }

  etiquetaEstado(it: ComandaItem): string {
    const e = estadoItem(it);
    return e === 'pendiente' ? 'En preparación' : e === 'listo' ? 'Listo para retirar' : 'Entregado';
  }

  productosFiltrados(): Producto[] {
    const cat = this.categoriaFiltro();
    const q = this.normalizar(this.busqueda());
    return this.productos().filter(
      (p) =>
        p.disponibilidad &&
        p.estado === 'activo' &&
        (cat === null || p.categoria_id === cat) &&
        (q === '' || this.normalizar(p.nombre).includes(q))
    );
  }

  // Compara ignorando mayúsculas y tildes ("cafe" también encuentra "Café").
  private normalizar(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .trim();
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
      next: (c) => {
        this.sel.set(c);
        this.inicializarCobroSiCorresponde(c);
        this.listo.emit();
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'No se pudo cargar la comanda.');
        this.listo.emit();
      },
    });
  }

  private tras(actualizada: ComandaDetallada): void {
    this.sel.set(actualizada);
    this.inicializarCobroSiCorresponde(actualizada);
    this.cambiado.emit();
  }

  // Al llegar a "entregada" deja la propina en su porcentaje (10% la primera vez) y, si
  // hay un solo pago, le asigna de inmediato el monto total a pagar. Se vuelve a calcular
  // si la comanda sale de "entregada" (segunda ronda) y regresa, o si cambia su total:
  // así el cobro nunca queda armado sobre un total viejo.
  private inicializarCobroSiCorresponde(c: ComandaDetallada): void {
    if (c.estado !== 'entregada') {
      this.totalCobroCalculado = null;
      return;
    }
    if (this.totalCobroCalculado === c.resumen.total) return;
    this.totalCobroCalculado = c.resumen.total;
    if (!this.propinaManual()) this.elegirPropinaPct(this.propinaPorcentaje() ?? 10);
    this.sincronizarPagoUnico();
    this.recalcular();
  }

  // Ordenados de menor a mayor descuento; el de 0% ("General") es el que va por defecto.
  tipoClienteOptions(): SelectOption[] {
    return [...this.tipos()]
      .sort((a, b) => redondearPorcentaje(a.porcentaje_descuento) - redondearPorcentaje(b.porcentaje_descuento))
      .map((t) => ({ value: t.id, label: `${t.nombre} (${redondearPorcentaje(t.porcentaje_descuento)}%)` }));
  }

  // Si la comanda aún no tiene tipo de cliente asignado, se muestra seleccionado el de 0% (General).
  tipoClienteValor(c: ComandaDetallada): number | null {
    if (c.tipo_cliente_id !== null) return c.tipo_cliente_id;
    const general = this.tipos().find((t) => redondearPorcentaje(t.porcentaje_descuento) === 0);
    return general ? general.id : null;
  }

  cambiarTipoCliente(tipoClienteId: number | null): void {
    this.error.set(null);
    this.service.actualizar(this.comandaId, { tipo_cliente_id: tipoClienteId }).subscribe({
      next: (c) => this.tras(c),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cambiar el tipo de cliente.'),
    });
  }

  // Añade un producto tocado en el catálogo (o suma 1 si ya está en la comanda).
  agregar(productoId: number): void {
    if (this.agregandoId() !== null) return;
    this.error.set(null);
    this.agregandoId.set(productoId);
    this.service.agregarItem(this.comandaId, { producto_id: productoId, cantidad: 1 }).subscribe({
      next: (c) => {
        this.tras(c);
        this.agregandoId.set(null);
        this.toastService.exito('Producto añadido.');
      },
      error: (err) => {
        this.agregandoId.set(null);
        this.error.set(err?.error?.message ?? 'No se pudo agregar el producto.');
      },
    });
  }

  // + de un ítem ya agregado: solo indica "procesando" en su fila, sin toast (sería repetitivo).
  incrementar(it: ComandaItem): void {
    if (this.procesandoItemId() !== null) return;
    this.error.set(null);
    this.procesandoItemId.set(it.id);
    this.service.agregarItem(this.comandaId, { producto_id: it.producto_id, cantidad: 1 }).subscribe({
      next: (c) => {
        this.tras(c);
        this.procesandoItemId.set(null);
      },
      error: (err) => {
        this.procesandoItemId.set(null);
        this.error.set(err?.error?.message ?? 'No se pudo agregar el producto.');
      },
    });
  }

  decrementar(it: ComandaItem): void {
    if (this.procesandoItemId() !== null) return;
    if (it.cantidad > 1) {
      this.error.set(null);
      this.procesandoItemId.set(it.id);
      this.service.actualizarCantidadItem(this.comandaId, it.id, it.cantidad - 1).subscribe({
        next: (c) => {
          this.tras(c);
          this.procesandoItemId.set(null);
        },
        error: (err) => {
          this.procesandoItemId.set(null);
          this.error.set(err?.error?.message ?? 'No se pudo cambiar la cantidad.');
        },
      });
    } else {
      this.quitarItem(it.id);
    }
  }

  quitarItem(itemId: number): void {
    if (this.procesandoItemId() !== null) return;
    this.error.set(null);
    this.procesandoItemId.set(itemId);
    this.service.eliminarItem(this.comandaId, itemId).subscribe({
      next: (c) => {
        this.tras(c);
        this.procesandoItemId.set(null);
        this.toastService.exito('Producto eliminado.');
      },
      error: (err) => {
        this.procesandoItemId.set(null);
        this.error.set(err?.error?.message ?? 'No se pudo quitar el producto.');
      },
    });
  }

  entregarItem(itemId: number): void {
    if (this.procesandoItemId() !== null) return;
    this.error.set(null);
    this.procesandoItemId.set(itemId);
    this.service.entregarItem(this.comandaId, itemId).subscribe({
      next: (c) => {
        this.tras(c);
        this.procesandoItemId.set(null);
        this.toastService.exito('Ítem entregado.');
      },
      error: (err) => {
        this.procesandoItemId.set(null);
        this.error.set(err?.error?.message ?? 'No se pudo marcar el ítem como entregado.');
      },
    });
  }

  enviar(): void {
    if (this.accionEnCurso()) return;
    this.error.set(null);
    this.accionEnCurso.set('enviar');
    this.service.enviar(this.comandaId).subscribe({
      next: (c) => {
        this.tras(c);
        this.accionEnCurso.set(null);
        this.toastService.exito('Pedido enviado a cocina y barra.');
      },
      error: (err) => {
        this.accionEnCurso.set(null);
        this.error.set(err?.error?.message ?? 'No se pudo enviar el pedido.');
      },
    });
  }

  marcarEntregada(): void {
    if (this.accionEnCurso()) return;
    this.error.set(null);
    this.accionEnCurso.set('entregar');
    this.service.cambiarEstado(this.comandaId, 'entregada').subscribe({
      next: (c) => {
        this.tras(c);
        this.accionEnCurso.set(null);
        this.toastService.exito('Comanda marcada como entregada.');
      },
      error: (err) => {
        this.accionEnCurso.set(null);
        this.error.set(err?.error?.message ?? 'No se pudo cambiar el estado.');
      },
    });
  }

  solicitarCuenta(): void {
    if (this.accionEnCurso()) return;
    this.error.set(null);
    this.accionEnCurso.set('cuenta');
    this.service.solicitarCuenta(this.comandaId).subscribe({
      next: (c) => {
        this.tras(c);
        this.accionEnCurso.set(null);
        this.toastService.exito('Cuenta solicitada.');
      },
      error: (err) => {
        this.accionEnCurso.set(null);
        this.error.set(err?.error?.message ?? 'No se pudo solicitar la cuenta.');
      },
    });
  }

  anular(): void {
    if (this.accionEnCurso()) return;
    this.error.set(null);
    this.accionEnCurso.set('anular');
    this.service.anular(this.comandaId).subscribe({
      next: () => {
        this.accionEnCurso.set(null);
        this.toastService.exito('Comanda anulada.');
        setTimeout(() => {
          this.cambiado.emit();
          this.cerrar.emit();
        }, 900);
      },
      error: (err) => {
        this.accionEnCurso.set(null);
        this.error.set(err?.error?.message ?? 'No se pudo anular la comanda.');
      },
    });
  }

  // ---------- Cobro ----------
  private nuevoPago() {
    return this.fb.group({
      id: this.fb.control<number>(++this.contadorPago, { nonNullable: true }),
      tipoPago: this.fb.control<TipoPago>('efectivo', [Validators.required]),
      monto: this.fb.control<number | null>(null, [Validators.required, Validators.min(1)]),
      propina: this.fb.control<number>(0, { nonNullable: true }),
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
    this.sincronizarPagoUnico();
  }

  pagoOptions(): SelectOption[] {
    return [
      { value: null, label: '—' },
      ...this.pagos.controls.map((p, i) => ({ value: p.get('id')?.value as number, label: `Pago ${i + 1}` })),
    ];
  }

  asignar(itemId: number, valor: string | number | null): void {
    const pagoId = valor === null || valor === '' ? null : Number(valor);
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
    return this.pagos.controls.reduce(
      (s, c) => s + (c.get('monto')?.value ?? 0) + (c.get('propina')?.value ?? 0),
      0,
    );
  }

  private elegirPropinaPct(pct: number): void {
    this.propinaPorcentaje.set(pct);
    this.propinaManual.set(false);
    this.formCobro.controls.propina.setValue(this.calcularPropina(pct));
    this.sincronizarPagoUnico();
  }

  cambiarPropinaPctManual(valor: string): void {
    const pct = valor === '' ? null : Number(valor);
    this.propinaPorcentaje.set(Number.isFinite(pct) ? pct : null);
    this.propinaManual.set(false);
    if (pct !== null && Number.isFinite(pct)) {
      this.formCobro.controls.propina.setValue(this.calcularPropina(pct));
    }
    this.sincronizarPagoUnico();
  }

  // El monto de propina también se puede escribir a mano: deja de seguir al porcentaje.
  onPropinaMontoInput(): void {
    this.propinaManual.set(true);
    this.sincronizarPagoUnico();
  }

  private calcularPropina(pct: number): number {
    const total = this.sel()?.resumen.total ?? 0;
    return Math.round((total * pct) / 100);
  }

  // La propina no se reparte entre productos: siempre se le asigna al primer pago.
  private sincronizarPropina(): void {
    const propina = this.formCobro.controls.propina.value ?? 0;
    this.pagos.at(0)?.get('propina')?.setValue(propina);
    for (let i = 1; i < this.pagos.length; i++) {
      this.pagos.at(i).get('propina')?.setValue(0);
    }
  }

  // Con un solo método de pago no hay nada que repartir: se le asigna el consumo total.
  private sincronizarPagoUnico(): void {
    if (this.pagos.length === 1) {
      this.pagos.at(0).get('monto')?.setValue(this.sel()?.resumen.total ?? 0);
    }
    this.sincronizarPropina();
  }

  cobrar(): void {
    if (this.formCobro.invalid) {
      this.formCobro.markAllAsTouched();
      return;
    }
    if (this.cobrando()) return;
    const raw = this.formCobro.getRawValue();
    this.error.set(null);
    this.cobrando.set(true);
    this.ventasService
      .crear({
        comanda_id: this.comandaId,
        propina: raw.propina ?? 0,
        pagos: (raw.pagos as { tipoPago: TipoPago; monto: number; propina: number }[]).map((p) => ({
          tipo_pago: p.tipoPago,
          monto: p.monto,
          propina: p.propina ?? 0,
        })),
      })
      .subscribe({
        next: () => {
          this.cobrando.set(false);
          this.toastService.exito('Cobro registrado.');
          setTimeout(() => {
            this.cambiado.emit();
            this.cerrar.emit();
          }, 900);
        },
        error: (err) => {
          this.cobrando.set(false);
          this.error.set(err?.error?.message ?? 'No se pudo registrar el cobro.');
        },
      });
  }
}
