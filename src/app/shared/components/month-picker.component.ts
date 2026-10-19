import { Component, ElementRef, EventEmitter, HostListener, Input, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgIcon } from '@ng-icons/core';

import { PosicionPanel, calcularPosicionPanel } from './posicion-panel.util';

// Medidas aproximadas del panel abierto, para decidir hacia dónde abrirlo.
const ANCHO_PANEL = 260;
const ALTO_PANEL = 260;

/**
 * Selector de mes propio (estilizado, no depende del calendario nativo del navegador).
 * Valor en formato 'YYYY-MM' (o '' = sin mes). Abre al hacer clic en cualquier parte del control.
 *
 * Uso: <app-month-picker [value]="mes()" (valueChange)="cambiarMes($event)"></app-month-picker>
 */
@Component({
  selector: 'app-month-picker',
  standalone: true,
  imports: [CommonModule, NgIcon],
  template: `
    <button type="button" class="mp-trigger ui-control" (click)="toggle()" [class.abierto]="abierto()">
      <span>{{ etiqueta() }}</span>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <rect x="3" y="4.5" width="18" height="16.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6" />
        <path d="M3 9h18M8 2.5v4M16 2.5v4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
      </svg>
    </button>

    <div class="mp-panel" *ngIf="abierto()" [class.a-la-derecha]="posicion().derecha" [class.hacia-arriba]="posicion().arriba">
      <div class="mp-head">
        <button type="button" class="mp-nav" (click)="cambiarAnio(-1)" aria-label="Año anterior">
          <ng-icon name="matChevronLeftOutline" size="20" aria-hidden="true"></ng-icon>
        </button>
        <strong>{{ vistaAnio() }}</strong>
        <button type="button" class="mp-nav" (click)="cambiarAnio(1)" aria-label="Año siguiente">
          <ng-icon name="matChevronRightOutline" size="20" aria-hidden="true"></ng-icon>
        </button>
      </div>
      <div class="mp-grid">
        <button
          type="button"
          class="mp-mes"
          *ngFor="let m of meses; let i = index"
          [class.sel]="esSeleccionado(i)"
          (click)="elegir(i)"
        >
          {{ m }}
        </button>
      </div>
    </div>
  `,
  styles: [
    `
      :host { position: relative; display: inline-block; }
      // En celular ocupa el ancho disponible, como los demás controles.
      @media (max-width: 480px) { :host { display: block; } }

      .mp-trigger {
        display: inline-flex; align-items: center; justify-content: space-between; gap: 10px;
        width: 100%; min-width: 170px; cursor: pointer; color: var(--color-ink);
      }
      .mp-trigger svg { color: var(--color-muted); flex: 0 0 auto; }
      .mp-trigger.abierto { border-color: var(--color-navy); box-shadow: 0 0 0 3px rgba(29, 53, 87, 0.15); }

      .mp-panel {
        position: absolute; z-index: 40; top: calc(100% + 6px); left: 0;
        width: 260px; max-width: 84vw; padding: 12px;
        background: var(--color-surface); border: 1px solid var(--color-border);
        border-radius: var(--radius-md); box-shadow: var(--shadow-overlay);
      }
      .mp-panel.a-la-derecha { left: auto; right: 0; }
      .mp-panel.hacia-arriba { top: auto; bottom: calc(100% + 6px); }
      .mp-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
      .mp-head strong { font-size: 0.95rem; font-variant-numeric: tabular-nums; }
      .mp-nav {
        width: 40px; height: 40px; display: grid; place-items: center;
        border: 1px solid var(--color-border); border-radius: 8px;
        background: var(--color-surface); color: var(--color-navy); cursor: pointer;
      }

      .mp-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
      .mp-mes {
        min-height: 40px; border: 1px solid transparent; border-radius: 8px;
        background: var(--color-canvas); color: var(--color-ink-2);
        font: inherit; font-size: 0.85rem; font-weight: 600; cursor: pointer;
      }
      @media (hover: hover) {
        .mp-nav:hover { background: var(--color-canvas); }
        .mp-mes:hover { background: var(--color-occupied); }
      }
      .mp-mes.sel { background: var(--color-navy); color: #fff; }

      @media (prefers-reduced-motion: reduce) {
        .mp-trigger, .mp-nav, .mp-mes { transition: none; }
      }
    `,
  ],
})
export class MonthPickerComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly nombresLargos = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
  ];
  readonly meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

  readonly abierto = signal(false);
  readonly posicion = signal<PosicionPanel>({ derecha: false, arriba: false });
  readonly vistaAnio = signal(new Date().getFullYear());

  private valor = '';

  @Input() set value(v: string | null) {
    this.valor = v || '';
    if (this.valor) this.vistaAnio.set(Number(this.valor.slice(0, 4)));
  }
  @Output() valueChange = new EventEmitter<string>();

  etiqueta(): string {
    if (!this.valor) return 'Todos los meses';
    const [anio, mes] = this.valor.split('-');
    return `${this.nombresLargos[Number(mes) - 1]} ${anio}`;
  }

  toggle(): void {
    if (!this.abierto()) this.posicion.set(calcularPosicionPanel(this.host.nativeElement, ANCHO_PANEL, ALTO_PANEL));
    this.abierto.update((v) => !v);
  }

  cambiarAnio(delta: number): void {
    this.vistaAnio.update((a) => a + delta);
  }

  esSeleccionado(indice: number): boolean {
    return this.valor === this.claveMes(indice);
  }

  elegir(indice: number): void {
    this.valor = this.claveMes(indice);
    this.valueChange.emit(this.valor);
    this.abierto.set(false);
  }

  private claveMes(indice: number): string {
    return `${this.vistaAnio()}-${String(indice + 1).padStart(2, '0')}`;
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
