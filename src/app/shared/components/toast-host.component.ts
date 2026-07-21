import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';

import { ToastService } from '../services/toast.service';

/**
 * Muestra el mensaje de éxito actual del ToastService. Se monta una sola vez
 * (en el layout principal) para que cualquier sección pueda disparar feedback.
 */
@Component({
  selector: 'app-toast-host',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-host" *ngIf="toastService.actual() as t">
      <p class="toast-msg">{{ t.texto }}</p>
    </div>
  `,
  styles: [
    `
      .toast-host {
        position: fixed; left: 0; right: 0; bottom: 18px; z-index: 200;
        display: flex; justify-content: center; padding: 0 16px; pointer-events: none;
      }
      .toast-msg {
        pointer-events: auto;
        background: #e7f6ee; color: #1a7f47; border: 1px solid #b7e2c8;
        border-radius: var(--radius-sm); padding: 10px 16px;
        font-size: 0.875rem; font-weight: 600; text-align: center; max-width: 90vw;
        box-shadow: var(--shadow-overlay);
        animation: toastIn 0.22s ease-out;
      }
      @keyframes toastIn {
        from { opacity: 0; transform: translateY(8px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @media (prefers-reduced-motion: reduce) {
        .toast-msg { animation: none; }
      }
    `,
  ],
})
export class ToastHostComponent {
  readonly toastService = inject(ToastService);
}
