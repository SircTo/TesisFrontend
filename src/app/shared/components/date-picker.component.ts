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
import { NgIcon } from '@ng-icons/core';

import { PosicionPanel, calcularPosicionPanel } from './posicion-panel.util';

// Medidas aproximadas del panel abierto, para decidir hacia dónde abrirlo.
const ANCHO_PANEL = 280;
const ALTO_PANEL = 330;

/**
 * Selector de fecha propio (calendario estilizado, no depende del nativo del navegador).
 * Valor en formato 'YYYY-MM-DD' (o '' = sin fecha). Abre al hacer clic en cualquier parte.
 * Compatible con formularios reactivos (formControlName) y con [value]/(valueChange).
 */
@Component({
  selector: 'app-date-picker',
  standalone: true,
  imports: [CommonModule, NgIcon],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DatePickerComponent), multi: true }],
  template: `
    <button
      type="button"
      class="dp-trigger ui-control"
      [class.abierto]="abierto()"
      [disabled]="deshabilitado()"
      (click)="toggle()"
    >
      <span [class.placeholder]="!valor()">{{ etiqueta() }}</span>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <rect x="3" y="4.5" width="18" height="16.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6" />
        <path d="M3 9h18M8 2.5v4M16 2.5v4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
      </svg>
    </button>

    <div class="dp-panel" *ngIf="abierto()" [class.a-la-derecha]="posicion().derecha" [class.hacia-arriba]="posicion().arriba">
      <div class="dp-head">
        <button type="button" class="dp-nav" (click)="cambiarMes(-1)" aria-label="Mes anterior">
          <ng-icon name="matChevronLeftOutline" size="20" aria-hidden="true"></ng-icon>
        </button>
        <strong>{{ nombreMes() }} {{ vistaAnio() }}</strong>
        <button type="button" class="dp-nav" (click)="cambiarMes(1)" aria-label="Mes siguiente">
          <ng-icon name="matChevronRightOutline" size="20" aria-hidden="true"></ng-icon>
        </button>
      </div>
      <div class="dp-semana">
        <span *ngFor="let d of diasSemana">{{ d }}</span>
      </div>
      <div class="dp-grid">
        <ng-container *ngFor="let celda of celdas()">
          <button
            *ngIf="celda !== null"
            type="button"
            class="dp-dia"
            [class.sel]="esSeleccion(celda)"
            [class.hoy]="esHoy(celda)"
            (click)="elegir(celda)"
          >
            {{ celda }}
          </button>
          <span *ngIf="celda === null"></span>
        </ng-container>
      </div>
      <div class="dp-pie">
        <button type="button" class="dp-limpiar" (click)="limpiar()">Limpiar</button>
      </div>
    </div>
  `,
  styles: [
    `
      :host { position: relative; display: block; }

      .dp-trigger {
        display: inline-flex; align-items: center; justify-content: space-between; gap: 10px;
        width: 100%; cursor: pointer; color: var(--color-ink); text-align: left;
      }
      .dp-trigger .placeholder { color: var(--color-muted); font-weight: 400; }
      .dp-trigger svg { color: var(--color-muted); flex: 0 0 auto; }
      .dp-trigger.abierto { border-color: var(--color-navy); box-shadow: 0 0 0 3px rgba(29, 53, 87, 0.15); }
      .dp-trigger:disabled { opacity: 0.6; cursor: default; }

      .dp-panel {
        position: absolute; z-index: 40; top: calc(100% + 6px); left: 0;
        width: 280px; max-width: 88vw; padding: 12px;
        background: var(--color-surface); border: 1px solid var(--color-border);
        border-radius: var(--radius-md); box-shadow: var(--shadow-overlay);
      }
      .dp-panel.a-la-derecha { left: auto; right: 0; }
      .dp-panel.hacia-arriba { top: auto; bottom: calc(100% + 6px); }
      .dp-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
      .dp-head strong { font-size: 0.95rem; }
      .dp-nav {
        width: 40px; height: 40px; display: grid; place-items: center;
        border: 1px solid var(--color-border); border-radius: 8px;
        background: var(--color-surface); color: var(--color-navy); cursor: pointer;
      }

      .dp-semana, .dp-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
      .dp-semana {
        margin-bottom: 4px; text-align: center; font-size: 0.68rem; font-weight: 700;
        text-transform: uppercase; letter-spacing: 0.03em; color: var(--color-muted);
      }
      .dp-dia {
        aspect-ratio: 1 / 1; min-height: 34px; border: 1px solid transparent; border-radius: 8px;
        background: none; color: var(--color-ink-2); font: inherit; font-size: 0.85rem;
        font-variant-numeric: tabular-nums; cursor: pointer;
      }
      @media (hover: hover) {
        .dp-nav:hover, .dp-dia:hover { background: var(--color-canvas); }
        .dp-limpiar:hover { text-decoration: underline; }
      }
      .dp-dia.hoy { border-color: var(--color-border); font-weight: 700; }
      .dp-dia.sel { background: var(--color-navy); color: #fff; border-color: var(--color-navy); font-weight: 600; }

      .dp-pie { margin-top: 8px; display: flex; justify-content: flex-end; }
      .dp-limpiar {
        min-height: 40px; padding: 0 12px; border: 0; border-radius: 8px;
        background: none; color: var(--color-navy); font: inherit; font-size: 0.85rem; font-weight: 600; cursor: pointer;
      }
    `,
  ],
})
export class DatePickerComponent implements ControlValueAccessor {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly nombresMes = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
  ];
  readonly diasSemana = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

  readonly abierto = signal(false);
  readonly posicion = signal<PosicionPanel>({ derecha: false, arriba: false });
  readonly deshabilitado = signal(false);
  readonly valor = signal<string>('');

  private readonly hoy = new Date();
  readonly vistaAnio = signal(this.hoy.getFullYear());
  readonly vistaMes = signal(this.hoy.getMonth()); // 0-11

  @Input() placeholder = 'Fecha';
  @Input() set value(v: string | null) {
    this.fijarDesdeValor(v);
  }
  @Output() valueChange = new EventEmitter<string>();

  private onChange: (v: string) => void = () => {};
  private onTouched: () => void = () => {};

  etiqueta(): string {
    const v = this.valor();
    if (!v) return this.placeholder;
    const [a, m, d] = v.split('-');
    return `${d}/${m}/${a}`;
  }

  nombreMes(): string {
    return this.nombresMes[this.vistaMes()];
  }

  // Celdas del mes: null para los huecos antes del día 1 (semana empieza en lunes).
  celdas(): (number | null)[] {
    const anio = this.vistaAnio();
    const mes = this.vistaMes();
    const offset = (new Date(anio, mes, 1).getDay() + 6) % 7; // 0 = lunes
    const dias = new Date(anio, mes + 1, 0).getDate();
    const celdas: (number | null)[] = [];
    for (let i = 0; i < offset; i++) celdas.push(null);
    for (let d = 1; d <= dias; d++) celdas.push(d);
    return celdas;
  }

  esSeleccion(dia: number): boolean {
    return this.valor() === this.clave(dia);
  }

  esHoy(dia: number): boolean {
    return (
      this.hoy.getFullYear() === this.vistaAnio() &&
      this.hoy.getMonth() === this.vistaMes() &&
      this.hoy.getDate() === dia
    );
  }

  toggle(): void {
    if (this.deshabilitado()) return;
    if (!this.abierto()) this.posicion.set(calcularPosicionPanel(this.host.nativeElement, ANCHO_PANEL, ALTO_PANEL));
    this.abierto.update((v) => !v);
  }

  cambiarMes(delta: number): void {
    const total = this.vistaMes() + delta;
    this.vistaAnio.update((a) => a + Math.floor(total / 12));
    this.vistaMes.set(((total % 12) + 12) % 12);
  }

  elegir(dia: number): void {
    this.emitir(this.clave(dia));
    this.abierto.set(false);
  }

  limpiar(): void {
    this.emitir('');
    this.abierto.set(false);
  }

  private clave(dia: number): string {
    return `${this.vistaAnio()}-${String(this.vistaMes() + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  }

  private emitir(v: string): void {
    this.valor.set(v);
    this.onChange(v);
    this.valueChange.emit(v);
    this.onTouched();
  }

  private fijarDesdeValor(v: string | null): void {
    this.valor.set(v || '');
    if (v) {
      const [a, m] = v.split('-');
      this.vistaAnio.set(Number(a));
      this.vistaMes.set(Number(m) - 1);
    }
  }

  writeValue(v: string | null): void {
    this.fijarDesdeValor(v);
  }
  registerOnChange(fn: (v: string) => void): void {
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
