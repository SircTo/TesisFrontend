import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';

import { Mesa } from '../../core/models/mesa.model';
import {
  CELDA_MIN,
  CELDA_MIN_EDICION,
  Celda,
  GAP_PLANO,
  MesaUbicada,
  celdaMasCercana,
  dimensiones,
  tamanoCelda,
} from './plano.util';

// Bajo este ancho de plano (celular) las celdas pueden achicarse al editar.
const ANCHO_CELULAR = 480;
// Al arrastrar a menos de esta distancia del borde, el plano se desplaza solo.
const BORDE_AUTOSCROLL = 32;
const PASO_AUTOSCROLL = 12;

interface Arrastre {
  mesaId: number;
  pointerId: number;
  x0: number;
  y0: number;
  // scrollLeft del plano al empezar: si se desplaza durante el arrastre, se suma a dx.
  sx0: number;
  dx: number;
  dy: number;
}

/**
 * Plano de una zona: cuadrícula con las mesas en su celda. Se escala para que
 * todas las columnas quepan a lo ancho (sin bajar de CELDA_MIN; si no cabe, se
 * desplaza hacia el lado). En modo edición las mesas se arrastran con dedo o mouse.
 */
@Component({
  selector: 'app-plano-mesas',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="scroll" #scroll>
      <div
        class="plano"
        [class.editando]="editando"
        [style.gridTemplateColumns]="plantilla(dim().cols)"
        [style.gridTemplateRows]="plantilla(dim().filas)"
        [style.gap.px]="gap"
      >
        <ng-container *ngIf="editando">
          <span
            class="hueco"
            *ngFor="let c of huecos()"
            [style.gridColumn]="c.col + 1 + ''"
            [style.gridRow]="c.fila + 1 + ''"
          ></span>
        </ng-container>

        <button
          type="button"
          class="mesa"
          *ngFor="let u of lista(); trackBy: porId"
          [ngClass]="u.mesa.estado"
          [class.arrastrando]="arrastre()?.mesaId === u.mesa.id"
          [class.con-listos]="!!u.mesa.items_listos"
          [style.gridColumn]="u.col + 1 + ''"
          [style.gridRow]="u.fila + 1 + ''"
          [style.fontSize.px]="celda() * 0.4"
          [style.transform]="desplazamiento(u.mesa.id)"
          [attr.aria-label]="'Mesa ' + u.mesa.numero + ', ' + u.mesa.estado + (u.mesa.items_listos ? ', ' + u.mesa.items_listos + ' listos para retirar' : '')"
          (click)="tocar(u.mesa)"
          (pointerdown)="iniciar($event, u.mesa.id)"
          (pointermove)="arrastrar($event)"
          (pointerup)="soltar($event, u)"
          (pointercancel)="arrastre.set(null)"
        >
          {{ u.mesa.numero }}
          <span class="listos" *ngIf="u.mesa.items_listos">{{ u.mesa.items_listos }} listo{{ u.mesa.items_listos === 1 ? '' : 's' }}</span>
        </button>
      </div>
    </div>
  `,
  styles: [
    `
      :host { display: block; }
      .scroll { overflow-x: auto; padding-bottom: 4px; }
      .plano { display: grid; width: max-content; }

      .hueco { border: 1px dashed var(--color-muted-2); border-radius: var(--radius-sm); }

      .mesa {
        position: relative;
        min-width: 0; padding: 0;
        display: flex; align-items: center; justify-content: center;
        border-radius: var(--radius-sm);
        border: 1px solid var(--color-border);
        background: var(--color-surface);
        box-shadow: 0 2px 0 var(--color-border);
        font-family: inherit; font-weight: 800; line-height: 1; letter-spacing: -0.02em;
        color: var(--color-ink-2);
        cursor: pointer;
      }
      // Solo con mouse: en táctil el hover queda pegado y una mesa libre parecería ocupada.
      @media (hover: hover) { .mesa:hover { border-color: var(--color-navy); } }
      .mesa:focus-visible { outline: 3px solid rgba(29, 53, 87, 0.35); outline-offset: 2px; }
      .mesa.ocupada {
        background: var(--color-occupied); border-color: var(--color-navy);
        box-shadow: 0 2px 0 var(--color-navy); color: var(--color-navy);
      }
      .mesa.pagando {
        background: var(--color-danger-bg); border-color: var(--color-danger);
        box-shadow: 0 2px 0 var(--color-danger); color: var(--color-danger-strong);
      }

      // Modo edición: arrastrar no debe desplazar la página ni seleccionar texto.
      .editando .mesa { cursor: grab; touch-action: none; user-select: none; }
      .mesa.arrastrando {
        position: relative; z-index: 2; cursor: grabbing;
        box-shadow: var(--shadow-modal);
      }

      // Aviso "listo para retirar": franja dentro de la mesa (no sobresale, así el
      // contenedor con scroll no la recorta) y borde verde para verlo de un vistazo.
      .mesa.con-listos { border-color: #16a34a; box-shadow: 0 0 0 2px #16a34a; overflow: hidden; }
      .listos {
        position: absolute; left: 0; right: 0; bottom: 0;
        padding: 2px 4px; background: #16a34a; color: #fff;
        font-size: 11px; font-weight: 700; line-height: 1.3; letter-spacing: 0;
        text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
    `,
  ],
})
export class PlanoMesasComponent implements OnInit, OnDestroy {
  private readonly zone = inject(NgZone);

  @Input() set ubicadas(valor: MesaUbicada[]) {
    this.lista.set(valor);
  }

  @Input() set editando(valor: boolean) {
    this.editandoS.set(valor);
  }
  get editando(): boolean {
    return this.editandoS();
  }

  @Output() mesaTocada = new EventEmitter<Mesa>();
  @Output() moverMesa = new EventEmitter<{ mesaId: number; destino: Celda }>();

  @ViewChild('scroll', { static: true }) scroll!: ElementRef<HTMLElement>;

  readonly gap = GAP_PLANO;
  readonly lista = signal<MesaUbicada[]>([]);
  readonly arrastre = signal<Arrastre | null>(null);
  private readonly editandoS = signal(false);
  private readonly ancho = signal(0);

  readonly dim = computed(() => dimensiones(this.lista(), this.editandoS() ? 1 : 0));
  readonly celda = computed(() =>
    tamanoCelda(this.ancho(), this.dim().cols, this.editandoS() && this.ancho() < ANCHO_CELULAR ? CELDA_MIN_EDICION : CELDA_MIN)
  );
  readonly huecos = computed(() => {
    const { cols, filas } = this.dim();
    const celdas: Celda[] = [];
    for (let fila = 0; fila < filas; fila++) {
      for (let col = 0; col < cols; col++) celdas.push({ col, fila });
    }
    return celdas;
  });

  private observer?: ResizeObserver;

  ngOnInit(): void {
    const el = this.scroll.nativeElement;
    this.observer = new ResizeObserver(() => this.zone.run(() => this.ancho.set(el.clientWidth)));
    this.observer.observe(el);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  plantilla(n: number): string {
    return `repeat(${n}, ${this.celda()}px)`;
  }

  porId(_: number, u: MesaUbicada): number {
    return u.mesa.id;
  }

  tocar(m: Mesa): void {
    if (!this.editando) this.mesaTocada.emit(m);
  }

  iniciar(ev: PointerEvent, mesaId: number): void {
    if (!this.editando) return;
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    const sx0 = this.scroll.nativeElement.scrollLeft;
    this.arrastre.set({ mesaId, pointerId: ev.pointerId, x0: ev.clientX, y0: ev.clientY, sx0, dx: 0, dy: 0 });
  }

  arrastrar(ev: PointerEvent): void {
    const a = this.arrastre();
    if (!a || a.pointerId !== ev.pointerId) return;
    // Cerca del borde, el plano se desplaza para alcanzar celdas fuera de la vista.
    const el = this.scroll.nativeElement;
    const r = el.getBoundingClientRect();
    if (ev.clientX > r.right - BORDE_AUTOSCROLL) el.scrollLeft += PASO_AUTOSCROLL;
    else if (ev.clientX < r.left + BORDE_AUTOSCROLL) el.scrollLeft -= PASO_AUTOSCROLL;
    this.arrastre.set({ ...a, dx: ev.clientX - a.x0 + (el.scrollLeft - a.sx0), dy: ev.clientY - a.y0 });
  }

  // Al soltar, la mesa cae en la celda donde quedó su centro.
  soltar(ev: PointerEvent, u: MesaUbicada): void {
    const a = this.arrastre();
    if (!a || a.pointerId !== ev.pointerId) return;
    this.arrastre.set(null);
    const celda = this.celda();
    const paso = celda + this.gap;
    const destino = celdaMasCercana(
      u.col * paso + celda / 2 + a.dx,
      u.fila * paso + celda / 2 + a.dy,
      paso,
      this.dim()
    );
    if (destino.col !== u.col || destino.fila !== u.fila) {
      this.moverMesa.emit({ mesaId: u.mesa.id, destino });
    }
  }

  desplazamiento(mesaId: number): string | null {
    const a = this.arrastre();
    return a && a.mesaId === mesaId ? `translate(${a.dx}px, ${a.dy}px)` : null;
  }
}
