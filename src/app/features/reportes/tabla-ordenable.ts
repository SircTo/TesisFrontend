import { Signal, WritableSignal, computed, signal } from '@angular/core';

import { Direccion, ordenarPor, tomarTop } from './panel.util';

/** Top N + orden por columna en el cliente, sobre filas que ya vienen ordenadas por su ranking. */
export class TablaOrdenable<T> {
  readonly top: WritableSignal<number | null>;
  readonly orden: WritableSignal<{ col: keyof T; dir: Direccion }>;
  readonly filas: Signal<T[]>;

  constructor(
    private readonly origen: Signal<T[]>,
    inicial: { col: keyof T; dir: Direccion },
    private readonly textos: (keyof T)[],
    topInicial: number | null = 10
  ) {
    this.top = signal(topInicial);
    this.orden = signal(inicial);
    // El Top se toma sobre el ranking que entrega el backend; el orden elegido se aplica dentro de ese Top.
    this.filas = computed(() => {
      const { col, dir } = this.orden();
      return ordenarPor(tomarTop(this.origen(), this.top()), col, dir);
    });
  }

  get total(): number {
    return this.origen().length;
  }

  ordenar(col: keyof T): void {
    const o = this.orden();
    // Los textos parten de A a Z; los números, de mayor a menor.
    const dir: Direccion = o.col === col ? (o.dir === 'asc' ? 'desc' : 'asc') : this.textos.includes(col) ? 'asc' : 'desc';
    this.orden.set({ col, dir });
  }

  aria(col: keyof T): 'ascending' | 'descending' | 'none' {
    const o = this.orden();
    return o.col !== col ? 'none' : o.dir === 'asc' ? 'ascending' : 'descending';
  }

  icono(col: keyof T): string {
    const o = this.orden();
    if (o.col !== col) return 'matUnfoldMoreOutline';
    return o.dir === 'asc' ? 'matExpandLessOutline' : 'matExpandMoreOutline';
  }
}
