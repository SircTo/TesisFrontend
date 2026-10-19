import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { InventarioService } from './inventario.service';
import { StockInputDirective } from '../../shared/directives/stock-input.directive';

@Component({
  selector: 'app-revision-materias-primas',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, StockInputDirective],
  template: `
    <div class="head">
      <h2>Revisión de inventario: materias primas</h2>
      <p class="sub">Ingresa el stock real contado por materia prima. Si coincide con el sistema, déjalo igual.</p>
    </div>

    <p class="ui-alert" *ngIf="error()">{{ error() }}</p>
    <p class="aviso-ok" *ngIf="mensaje()">{{ mensaje() }}</p>

    <form [formGroup]="form" (ngSubmit)="guardar()">
      <div class="ui-card">
        <input
          class="ui-control buscar-input"
          type="text"
          placeholder="Buscar materia prima…"
          [value]="busqueda()"
          (input)="busqueda.set($any($event.target).value)"
        />
        <div class="revision-scroll">
          <table class="ui-table ui-table--cards">
            <thead>
              <tr><th>Materia prima</th><th>Unidad</th><th>Stock sistema</th><th>Stock real</th><th>Diferencia</th><th>Observación</th></tr>
            </thead>
            <tbody formArrayName="items">
              <tr
                *ngFor="let it of items.controls; let i = index"
                [formGroupName]="i"
                [style.display]="filaVisible(it) ? null : 'none'"
              >
                <td data-label="Materia prima">{{ it.value.nombre }}</td>
                <td data-label="Unidad">{{ it.value.unidadMedida }}</td>
                <td data-label="Stock sistema" class="mono">{{ it.value.stockSistema }}</td>
                <td data-label="Stock real">
                  <input class="ui-control input-num" type="number" step="0.001" min="0" appStockInput formControlName="stockReal" />
                </td>
                <td
                  data-label="Diferencia"
                  class="mono"
                  [ngClass]="{ pos: diferencia(it) > 0, neg: diferencia(it) < 0 }"
                >
                  {{ diferencia(it) > 0 ? '+' : '' }}{{ diferencia(it) | number: '1.0-3' }}
                </td>
                <td data-label="Observación" class="c-obs">
                  <input
                    class="ui-control input-obs"
                    type="text"
                    placeholder="¿Por qué hay diferencia?"
                    formControlName="observacion"
                  />
                </td>
              </tr>
              <tr *ngIf="items.length === 0"><td colspan="6" class="muted ui-cell-full">No hay materias primas.</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="acciones">
        <button class="ui-btn ui-btn--primary" type="submit" [disabled]="guardando()">
          {{ guardando() ? 'Guardando…' : 'Guardar revisión' }}
        </button>
      </div>
    </form>
  `,
  styles: [
    `
      .head { margin-bottom: 14px; }
      h2 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
      .sub { margin: 4px 0 0; color: var(--color-muted); font-size: 0.9rem; max-width: 60ch; }

      .aviso-ok {
        background: #e7f6ee; color: #1a7f47; border: 1px solid #b7e2c8;
        border-radius: var(--radius-sm); padding: 9px 12px; font-size: 0.875rem;
      }

      .input-num { max-width: 120px; }
      .input-obs { min-width: 180px; }
      .acciones { margin-top: 14px; }

      .buscar-input { width: 100%; margin-bottom: 14px; }
      .revision-scroll { max-height: min(480px, 55vh); overflow-y: auto; }
      .revision-scroll thead th { position: sticky; top: 0; background: var(--color-surface); z-index: 1; }

      // Celular (tabla en tarjetas): sin scroll propio, que scrollee la página; la observación
      // va bajo su etiqueta a lo ancho y "Guardar revisión" queda fijo abajo.
      @media (max-width: 760px) {
        .revision-scroll { max-height: none; overflow: visible; }
        td.c-obs { flex-direction: column; align-items: stretch; text-align: left; }
        .input-obs { min-width: 0; width: 100%; }
        .acciones {
          position: sticky; bottom: 0; z-index: 2;
          padding: 12px 0 calc(12px + env(safe-area-inset-bottom));
          background: var(--color-canvas); border-top: 1px solid var(--color-border);
        }
        .acciones .ui-btn { width: 100%; }
      }

      .muted { color: var(--color-muted); font-size: 0.9rem; }
      .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
      .pos { color: #1a7f47; font-weight: 700; }
      .neg { color: var(--color-danger-strong); font-weight: 700; }
    `,
  ],
})
export class RevisionMateriasPrimasComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(InventarioService);

  readonly error = signal<string | null>(null);
  readonly mensaje = signal<string | null>(null);
  readonly guardando = signal(false);
  readonly busqueda = signal('');

  readonly form = this.fb.group({ items: this.fb.array<FormGroup>([]) });

  get items(): FormArray {
    return this.form.get('items') as FormArray;
  }

  diferencia(ctrl: AbstractControl): number {
    const v = ctrl.value;
    const real = v.stockReal ?? v.stockSistema;
    return Math.round((real - v.stockSistema) * 1000) / 1000;
  }

  // Solo oculta filas que no calzan con la búsqueda (no las quita del FormArray),
  // así no se pierden ediciones sin guardar al filtrar.
  filaVisible(ctrl: AbstractControl): boolean {
    const q = this.normalizar(this.busqueda());
    if (!q) return true;
    return this.normalizar(ctrl.value.nombre).includes(q);
  }

  private normalizar(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .trim();
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.service.listarMateriasPrimas().subscribe({
      next: (lista) => {
        this.items.clear();
        for (const m of lista) {
          this.items.push(
            this.fb.group({
              materiaPrimaId: [m.id],
              nombre: [m.nombre],
              unidadMedida: [m.unidad_medida],
              stockSistema: [m.stock],
              stockReal: [m.stock, [Validators.required, Validators.min(0)]],
              observacion: [''],
            })
          );
        }
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las materias primas.'),
    });
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const cambios = this.items.controls
      .map((c) => c.value)
      .filter((v) => v.stockReal !== v.stockSistema)
      .map((v) => ({ materia_prima_id: v.materiaPrimaId, stock_real: v.stockReal, observacion: v.observacion || undefined }));

    if (cambios.length === 0) {
      this.mensaje.set('No hay diferencias que corregir.');
      return;
    }

    this.guardando.set(true);
    this.error.set(null);
    this.mensaje.set(null);
    this.service.revisarInventarioMateriasPrimas(cambios).subscribe({
      next: (r) => {
        this.guardando.set(false);
        this.mensaje.set(`Revisión guardada: ${r.corregidos} materia(s) prima(s) corregida(s).`);
        this.cargar();
      },
      error: (err) => {
        this.guardando.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo guardar la revisión.');
      },
    });
  }
}
