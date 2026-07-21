import { Injectable, signal } from '@angular/core';

export interface ToastMensaje {
  texto: string;
  id: number;
}

/**
 * Feedback transitorio de "acción completada" (crear, guardar, eliminar, etc.).
 * Se muestra vía <app-toast-host>, montado una vez en el layout principal.
 *
 * Uso: this.toast.exito('Producto creado.');
 */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private contador = 0;
  private timer?: ReturnType<typeof setTimeout>;

  readonly actual = signal<ToastMensaje | null>(null);

  exito(texto: string): void {
    const id = ++this.contador;
    this.actual.set({ texto, id });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      // No borra un mensaje más nuevo si ya se reemplazó mientras esperaba.
      if (this.actual()?.id === id) this.actual.set(null);
    }, 2500);
  }
}
