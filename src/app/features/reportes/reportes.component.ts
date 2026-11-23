import { Component, DestroyRef, ViewChild, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { NgIcon } from '@ng-icons/core';
import { Subscription } from 'rxjs';

import { ReportesService } from './reportes.service';
import { Periodo, Pestana, Preset, hoyChile, nombreArchivo, resolverPreset } from './reportes.util';
import { TabDetalleComponent } from './tab-detalle.component';
import { TabOperacionComponent } from './tab-operacion.component';
import { TabProductosComponent } from './tab-productos.component';
import { TabVentasComponent } from './tab-ventas.component';
import { InventarioService } from '../inventario/inventario.service';
import { DatePickerComponent } from '../../shared/components/date-picker.component';
import { SelectComponent, SelectOption } from '../../shared/components/select.component';

const CLAVE_PESTANA = 'reportes.pestana';
const PESTANAS: Pestana[] = ['ventas', 'productos', 'operacion', 'detalle'];

function pestanaGuardada(): Pestana {
  try {
    const p = localStorage.getItem(CLAVE_PESTANA) as Pestana | null;
    return p && PESTANAS.includes(p) ? p : 'ventas';
  } catch {
    return 'ventas';
  }
}

/**
 * Panel de reportes: barra de período común, pestañas y exportación a Excel de la pestaña activa.
 * Cada pestaña recibe el período y consulta sus propios datos.
 */
@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [
    CommonModule,
    NgIcon,
    DatePickerComponent,
    SelectComponent,
    TabDetalleComponent,
    TabOperacionComponent,
    TabProductosComponent,
    TabVentasComponent,
  ],
  template: `
    <div class="head">
      <h2>Reportes</h2>
      <p class="sub">Ventas, productos y operación del período, comparados con el período anterior.</p>
    </div>

    <!-- Barra de período: fija bajo la cabecera mientras se recorre la pestaña. -->
    <div class="barra">
      <div class="barra-in">
        <div class="presets" role="group" aria-label="Período">
          <button
            type="button"
            class="ui-pill"
            *ngFor="let p of presets"
            [class.on]="preset() === p.id"
            [attr.aria-pressed]="preset() === p.id"
            (click)="elegirPreset(p.id)"
          >
            {{ p.label }}
          </button>
        </div>

        <!-- Filtro propio de la pestaña Productos. -->
        <label class="categoria" *ngIf="pestana() === 'productos'">
          <span class="categoria-label">Categoría</span>
          <app-select [options]="categorias()" [value]="categoriaId()" (valueChange)="categoriaId.set($any($event))"></app-select>
        </label>

        <button type="button" class="ui-btn ui-btn--secondary exportar" [disabled]="exportando()" (click)="exportar()">
          <ng-icon name="matFileDownloadOutline" size="20" aria-hidden="true"></ng-icon>
          {{ exportando() ? 'Exportando…' : 'Exportar Excel' }}
        </button>

        <div class="rango" *ngIf="preset() === 'personalizado'">
          <label class="ui-field campo">
            Desde
            <app-date-picker [value]="desdeEdit()" (valueChange)="cambiarFecha('desde', $event)"></app-date-picker>
          </label>
          <label class="ui-field campo">
            Hasta
            <app-date-picker [value]="hastaEdit()" (valueChange)="cambiarFecha('hasta', $event)"></app-date-picker>
          </label>
          <p class="aviso" *ngIf="rangoInvalido()">Desde no puede ser posterior a Hasta.</p>
        </div>
      </div>
    </div>

    <p class="ui-alert" *ngIf="errorExport()">{{ errorExport() }}</p>

    <div class="tabs" role="tablist" aria-label="Pestañas de reportes">
      <button
        type="button"
        role="tab"
        class="tab"
        *ngFor="let t of pestanas"
        [id]="'tab-' + t.id"
        [attr.aria-selected]="pestana() === t.id"
        [attr.aria-controls]="'panel-' + t.id"
        [attr.tabindex]="pestana() === t.id ? 0 : -1"
        [class.on]="pestana() === t.id"
        (click)="elegirPestana(t.id)"
        (keydown)="moverConTeclado($event)"
      >
        {{ t.label }}
      </button>
    </div>

    <div class="panel" role="tabpanel" [id]="'panel-' + pestana()" [attr.aria-labelledby]="'tab-' + pestana()">
      <ng-container [ngSwitch]="pestana()">
        <app-tab-ventas *ngSwitchCase="'ventas'" [periodo]="periodo()"></app-tab-ventas>
        <app-tab-productos
          *ngSwitchCase="'productos'"
          [periodo]="periodo()"
          [categoriaId]="categoriaId()"
          [categoriaNombre]="categoriaNombre()"
        ></app-tab-productos>
        <app-tab-operacion *ngSwitchCase="'operacion'" [periodo]="periodo()"></app-tab-operacion>
        <app-tab-detalle *ngSwitchCase="'detalle'" [periodo]="periodo()"></app-tab-detalle>
      </ng-container>
    </div>
  `,
  styles: [
    `
      .head { margin-bottom: 10px; }
      h2 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
      .sub { margin: 4px 0 0; color: var(--color-muted); font-size: 0.9rem; }

      // Fija bajo la cabecera de la app (56px + 46px de menú). El fondo del lienzo
      // tapa el contenido que pasa por debajo.
      .barra {
        position: sticky;
        top: 102px;
        z-index: 30;
        background: var(--color-canvas);
        padding: 8px 0 12px;
      }
      .barra-in {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        padding: 10px 12px;
      }
      .presets { display: flex; flex-wrap: wrap; gap: 6px; flex: 1 1 auto; min-width: 0; }
      .presets .ui-pill { min-height: 36px; padding: 0 14px; }
      .exportar { flex: none; gap: 8px; }
      .categoria { flex: 0 1 220px; min-width: 0; display: flex; align-items: center; gap: 8px; }
      .categoria-label { flex: none; font-size: 0.85rem; font-weight: 600; color: var(--color-muted); }
      .categoria app-select { flex: 1 1 auto; min-width: 0; }
      // Más bajo que un campo de formulario, a la altura de los presets.
      .categoria ::ng-deep .sel-trigger { min-height: 36px; font-size: 0.9rem; }
      .rango {
        flex: 1 1 100%;
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: 12px;
        padding-top: 10px;
        border-top: 1px solid var(--color-border);
      }
      .rango .campo { flex: 0 1 200px; min-width: 0; }
      .aviso { margin: 0; align-self: center; color: var(--color-danger-strong); font-size: 0.85rem; font-weight: 600; }

      .ui-alert { margin: 0 0 12px; }

      // Pestañas: subrayado navy en la activa; se deslizan hacia el lado si no caben.
      .tabs {
        display: flex;
        gap: 4px;
        margin-bottom: 14px;
        border-bottom: 1px solid var(--color-border);
        overflow-x: auto;
        scrollbar-width: none;
      }
      .tabs::-webkit-scrollbar { display: none; }
      .tab {
        flex: none;
        min-height: 44px;
        padding: 0 16px;
        margin-bottom: -1px;
        border: 0;
        border-bottom: 2px solid transparent;
        background: none;
        color: var(--color-muted);
        font: inherit;
        font-size: 0.95rem;
        font-weight: 600;
        white-space: nowrap;
        cursor: pointer;
      }
      .tab:hover { color: var(--color-ink); }
      .tab.on { color: var(--color-navy); border-bottom-color: var(--color-navy); }
      .tab:focus-visible { outline: 2px solid var(--color-navy); outline-offset: -2px; border-radius: 4px 4px 0 0; }

      .muted { margin: 0; color: var(--color-muted); font-size: 0.9rem; }

      // En celular la barra no queda fija: con los presets en dos filas taparía media pantalla.
      @media (max-width: 760px) {
        .barra { position: static; padding-top: 4px; }
        .exportar { flex: 1 1 100%; justify-content: center; }
        .categoria { flex: 1 1 100%; }
        // En celular, de 16px: con menos, Safari iOS hace zoom al tocar el buscador.
        .categoria ::ng-deep .sel-trigger { min-height: 40px; font-size: 1rem; }
        .rango .campo { flex: 1 1 140px; }
      }
      @media (max-width: 480px) {
        .barra-in { padding: 10px; gap: 10px; }
        .presets .ui-pill { padding: 0 12px; font-size: 0.85rem; }
        // Las cuatro pestañas caben a 360px; si no, se deslizan (y la activa se trae a la vista).
        .tab { flex: 1 0 auto; padding: 0 8px; font-size: 0.9rem; }
      }
    `,
  ],
})
export class ReportesComponent {
  private readonly service = inject(ReportesService);
  private readonly inventario = inject(InventarioService);

  readonly presets: { id: Preset; label: string }[] = [
    { id: 'hoy', label: 'Hoy' },
    { id: '7d', label: '7 días' },
    { id: '30d', label: '30 días' },
    { id: '3m', label: '3 meses' },
    { id: '6m', label: '6 meses' },
    { id: '12m', label: '12 meses' },
    { id: 'personalizado', label: 'Personalizado' },
  ];
  readonly pestanas: { id: Pestana; label: string }[] = [
    { id: 'ventas', label: 'Ventas' },
    { id: 'productos', label: 'Productos' },
    { id: 'operacion', label: 'Operación' },
    { id: 'detalle', label: 'Detalle' },
  ];

  readonly preset = signal<Preset>('7d');
  /** Período aplicado: lo reciben las pestañas. */
  readonly periodo = signal<Periodo>(resolverPreset('7d', hoyChile()));
  // Fechas en edición de "Personalizado"; se aplican cuando el rango es válido.
  readonly desdeEdit = signal('');
  readonly hastaEdit = signal('');
  readonly rangoInvalido = signal(false);

  readonly pestana = signal<Pestana>(pestanaGuardada());
  readonly exportando = signal(false);
  readonly errorExport = signal<string | null>(null);

  /** Filtro de categoría de la pestaña Productos (null = todas). */
  readonly categoriaId = signal<number | null>(null);
  private readonly listaCategorias = signal<{ id: number; nombre: string }[]>([]);
  readonly categorias = computed<SelectOption[]>(() => [
    { value: null, label: 'Todas' },
    ...this.listaCategorias().map((c) => ({ value: c.id, label: c.nombre })),
  ]);
  readonly categoriaNombre = computed(() => this.listaCategorias().find((c) => c.id === this.categoriaId())?.nombre ?? null);
  private categoriasPedidas = false;

  @ViewChild(TabDetalleComponent) private tabDetalle?: TabDetalleComponent;
  private descarga?: Subscription;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.descarga?.unsubscribe());
    this.mostrarPestana(this.pestana());
  }

  elegirPreset(p: Preset): void {
    this.preset.set(p);
    if (p === 'personalizado') {
      // Parte del rango vigente para ajustarlo.
      this.desdeEdit.set(this.periodo().desde);
      this.hastaEdit.set(this.periodo().hasta);
      this.rangoInvalido.set(false);
      return;
    }
    this.aplicar(resolverPreset(p, hoyChile()));
  }

  cambiarFecha(campo: 'desde' | 'hasta', valor: string): void {
    (campo === 'desde' ? this.desdeEdit : this.hastaEdit).set(valor);
    const desde = this.desdeEdit();
    const hasta = this.hastaEdit();
    if (!desde || !hasta) return;
    this.rangoInvalido.set(desde > hasta);
    if (desde <= hasta) this.aplicar({ desde, hasta });
  }

  elegirPestana(p: Pestana): void {
    this.pestana.set(p);
    this.errorExport.set(null);
    this.mostrarPestana(p);
    try {
      localStorage.setItem(CLAVE_PESTANA, p);
    } catch {
      // Sin almacenamiento (modo privado): la pestaña simplemente no se recuerda.
    }
  }

  // Flechas izquierda/derecha entre pestañas (patrón WAI-ARIA de tabs).
  moverConTeclado(e: KeyboardEvent): void {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const i = PESTANAS.indexOf(this.pestana());
    const sig = PESTANAS[(i + (e.key === 'ArrowRight' ? 1 : PESTANAS.length - 1)) % PESTANAS.length];
    this.elegirPestana(sig);
    document.getElementById('tab-' + sig)?.focus();
  }

  exportar(): void {
    const pestana = this.pestana();
    const { desde, hasta } = this.periodo();
    const params =
      pestana === 'detalle' && this.tabDetalle
        ? this.tabDetalle.paramsExport()
        : pestana === 'productos'
          ? { desde, hasta, categoria_id: this.categoriaId() }
          : { desde, hasta };
    this.errorExport.set(null);
    this.exportando.set(true);
    this.descarga?.unsubscribe();
    this.descarga = this.service.exportar(pestana, params).subscribe({
      next: (r) => {
        this.exportando.set(false);
        if (!r.body) return;
        const porDefecto = `Reporte-${pestana}_${desde}_${hasta}.xlsx`;
        this.descargar(r.body, nombreArchivo(r.headers.get('Content-Disposition'), porDefecto));
      },
      error: (err: HttpErrorResponse) => {
        this.exportando.set(false);
        this.mensajeError(err).then((m) => this.errorExport.set(m));
      },
    });
  }

  private aplicar(p: Periodo): void {
    const actual = this.periodo();
    if (actual.desde === p.desde && actual.hasta === p.hasta) return;
    this.periodo.set(p);
    this.errorExport.set(null);
  }

  // En celular la fila de pestañas se desliza: la activa no debe quedar cortada en el borde.
  private mostrarPestana(p: Pestana): void {
    if (p === 'productos') this.cargarCategorias();
    setTimeout(() => document.getElementById('tab-' + p)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  }

  // Las categorías del filtro se piden la primera vez que se abre Productos. Si fallan, queda solo "Todas".
  private cargarCategorias(): void {
    if (this.categoriasPedidas) return;
    this.categoriasPedidas = true;
    this.inventario.listarCategorias().subscribe({
      next: (l) => this.listaCategorias.set([...l].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))),
      error: () => {
        this.categoriasPedidas = false;
      },
    });
  }

  private descargar(blob: Blob, nombre: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Se revoca unos segundos después del clic: Safari y Firefox en celular toman
    // el archivo de forma asíncrona y fallan si la URL se revoca de inmediato.
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  // Con responseType 'blob' el cuerpo del error también llega como Blob: se lee el { message } del JSON.
  private async mensajeError(err: HttpErrorResponse): Promise<string> {
    const porDefecto = 'No se pudo exportar el reporte.';
    try {
      const cuerpo = err.error instanceof Blob ? JSON.parse(await err.error.text()) : err.error;
      return cuerpo?.message ?? porDefecto;
    } catch {
      return porDefecto;
    }
  }
}
