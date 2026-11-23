import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  forwardRef,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import { calcularPosicionPanel } from './posicion-panel.util';
import { filtrarOpciones } from './select.util';

// Alto máximo del panel (igual al max-height del CSS).
const ALTO_MAX_PANEL = 260;

export interface SelectOption {
  value: string | number | null;
  label: string;
}

/**
 * Select propio con lista desplegable estilizada (misma estética que el resto de la app).
 * Funciona con formularios reactivos (formControlName) y también con [value]/(valueChange).
 *
 * Uso:
 *   <app-select [options]="opciones" formControlName="rol"></app-select>
 *   <app-select [options]="opciones" [value]="mesa()" (valueChange)="elegir($event)"></app-select>
 *   <app-select [options]="productos" [buscable]="true" ...></app-select>   (campo para filtrar la lista)
 */
@Component({
  selector: 'app-select',
  standalone: true,
  imports: [CommonModule],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SelectComponent), multi: true }],
  template: `
    <button
      type="button"
      class="sel-trigger ui-control"
      [class.abierto]="abierto()"
      [disabled]="deshabilitado()"
      (click)="toggle()"
    >
      <span [class.placeholder]="!haySeleccion()">{{ textoActual() }}</span>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <polyline points="6 9 12 15 18 9" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>

    <div class="sel-panel" *ngIf="abierto()" role="listbox" [class.hacia-arriba]="haciaArriba()">
      <input
        #buscador
        *ngIf="buscable"
        type="search"
        class="sel-buscar ui-control"
        [placeholder]="textoBuscar"
        [attr.aria-label]="textoBuscar"
        autocomplete="off"
        [value]="filtro()"
        (input)="filtro.set(buscador.value)"
        (keydown.enter)="elegirPrimera($event)"
      />
      <p class="sel-vacio" *ngIf="buscable && visibles().length === 0">Sin resultados</p>
      <button
        type="button"
        class="sel-opt"
        *ngFor="let o of visibles()"
        role="option"
        [class.sel]="esIgual(o.value, valor())"
        [attr.aria-selected]="esIgual(o.value, valor())"
        (click)="elegir(o)"
      >
        {{ o.label }}
      </button>
    </div>
  `,
  styles: [
    `
      :host { position: relative; display: block; }

      .sel-trigger {
        display: inline-flex; align-items: center; justify-content: space-between; gap: 10px;
        width: 100%; cursor: pointer; color: var(--color-ink); text-align: left;
      }
      .sel-trigger span { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .sel-trigger .placeholder { color: var(--color-muted); font-weight: 400; }
      .sel-trigger svg { color: var(--color-muted); flex: 0 0 auto; }
      .sel-trigger.abierto { border-color: var(--color-navy); box-shadow: 0 0 0 3px rgba(29, 53, 87, 0.15); }
      .sel-trigger:disabled { opacity: 0.6; cursor: default; }

      .sel-panel {
        position: absolute; z-index: 40; top: calc(100% + 6px); left: 0; right: 0;
        max-height: 260px; overflow-y: auto; padding: 6px;
        background: var(--color-surface); border: 1px solid var(--color-border);
        border-radius: var(--radius-md); box-shadow: var(--shadow-overlay);
        display: flex; flex-direction: column; gap: 2px;
        overscroll-behavior: contain;
      }
      .sel-panel.hacia-arriba { top: auto; bottom: calc(100% + 6px); }
      .sel-opt {
        flex: none; text-align: left; min-height: 40px; padding: 0 12px; border: 0; border-radius: 8px;
        background: none; color: var(--color-ink-2); font: inherit; font-size: 0.9rem; cursor: pointer;
      }
      @media (pointer: coarse) { .sel-opt { min-height: 44px; } }
      @media (hover: hover) { .sel-opt:hover { background: var(--color-canvas); } }
      .sel-opt.sel { background: var(--color-navy); color: #fff; font-weight: 600; }
      // Buscador: queda arriba mientras la lista se desplaza.
      .sel-buscar {
        position: sticky; top: 0; z-index: 1; flex: none; width: 100%;
        min-height: 40px; margin-bottom: 4px; padding: 0 10px; border-radius: 8px;
      }
      .sel-vacio { margin: 0; padding: 8px 12px; color: var(--color-muted); font-size: 0.9rem; }
    `,
  ],
})
export class SelectComponent implements ControlValueAccessor {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  @Input() options: SelectOption[] = [];
  @Input() placeholder = 'Seleccionar…';
  /** Muestra un campo para filtrar la lista (útil con muchas opciones). */
  @Input() buscable = false;
  @Input() textoBuscar = 'Buscar…';
  @Input() set value(v: string | number | null) {
    this.valor.set(v ?? null);
  }
  @Output() valueChange = new EventEmitter<string | number | null>();

  readonly valor = signal<string | number | null>(null);
  readonly abierto = signal(false);
  readonly haciaArriba = signal(false);
  readonly deshabilitado = signal(false);
  readonly filtro = signal('');

  private onChange: (v: string | number | null) => void = () => {};
  private onTouched: () => void = () => {};

  haySeleccion(): boolean {
    return this.options.some((o) => this.esIgual(o.value, this.valor()));
  }

  textoActual(): string {
    const opt = this.options.find((o) => this.esIgual(o.value, this.valor()));
    return opt ? opt.label : this.placeholder;
  }

  esIgual(a: string | number | null, b: string | number | null): boolean {
    return a === b || (a === null && b === undefined) || (a === undefined && b === null);
  }

  visibles(): SelectOption[] {
    return this.buscable ? filtrarOpciones(this.options, this.filtro()) : this.options;
  }

  toggle(): void {
    if (this.deshabilitado()) return;
    if (!this.abierto()) {
      const alto = Math.min(ALTO_MAX_PANEL, this.options.length * 46 + 14 + (this.buscable ? 44 : 0));
      this.haciaArriba.set(calcularPosicionPanel(this.host.nativeElement, 0, alto).arriba);
      this.filtro.set('');
      // El buscador aparece al abrir: se enfoca cuando ya está en el DOM.
      if (this.buscable) setTimeout(() => this.host.nativeElement.querySelector<HTMLInputElement>('.sel-buscar')?.focus());
    }
    this.abierto.update((v) => !v);
  }

  // Enter en el buscador elige la primera coincidencia (sin enviar el formulario que lo contenga).
  elegirPrimera(e: Event): void {
    e.preventDefault();
    const primera = this.visibles()[0];
    if (primera) this.elegir(primera);
  }

  elegir(o: SelectOption): void {
    this.valor.set(o.value);
    this.onChange(o.value);
    this.valueChange.emit(o.value);
    this.onTouched();
    this.abierto.set(false);
  }

  writeValue(v: string | number | null): void {
    this.valor.set(v ?? null);
  }
  registerOnChange(fn: (v: string | number | null) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(d: boolean): void {
    this.deshabilitado.set(d);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(e: MouseEvent): void {
    if (this.abierto() && !this.host.nativeElement.contains(e.target as Node)) {
      this.abierto.set(false);
    }
  }

  @HostListener('keydown.escape')
  onEscape(): void {
    this.abierto.set(false);
  }
}
