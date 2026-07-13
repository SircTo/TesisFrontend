import { Component, EventEmitter, Input, Output } from '@angular/core';

/**
 * Interruptor de estado reutilizable (activo / inactivo).
 * Muestra un switch SVG que refleja el estado y emite `toggle` al pulsarlo.
 *
 * Uso:
 *   <app-estado-toggle [activo]="x.estado === 'activo'" (toggle)="alternar(x)"></app-estado-toggle>
 */
@Component({
  selector: 'app-estado-toggle',
  standalone: true,
  template: `
    <button
      type="button"
      class="toggle"
      [class.on]="activo"
      [disabled]="disabled"
      [attr.aria-label]="activo ? 'Desactivar' : 'Activar'"
      [attr.aria-pressed]="activo"
      [attr.title]="disabled ? null : activo ? 'Desactivar' : 'Activar'"
      (click)="toggle.emit()"
    >
      <svg viewBox="0 0 36 20" width="36" height="20" aria-hidden="true">
        <rect class="track" x="0.5" y="0.5" width="35" height="19" rx="9.5" />
        <circle class="knob" cx="10" cy="10" r="7" />
      </svg>
    </button>
  `,
  styles: [
    `
      .toggle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 44px;
        min-height: 40px;
        padding: 6px 8px;
        background: none;
        border: 0;
        border-radius: 8px;
        cursor: pointer;
        color: inherit;
      }
      .toggle:focus-visible {
        outline: 3px solid rgba(29, 53, 87, 0.35);
        outline-offset: 2px;
      }
      .toggle:disabled {
        cursor: default;
        opacity: 0.45;
      }

      .track {
        fill: var(--color-border);
        stroke: var(--color-muted-2);
        stroke-width: 1;
        transition: fill 0.15s ease;
      }
      .knob {
        fill: #fff;
        transition: transform 0.15s ease;
      }
      .toggle.on .track {
        fill: var(--color-navy);
        stroke: var(--color-navy);
      }
      .toggle.on .knob {
        transform: translateX(16px);
      }

      @media (prefers-reduced-motion: reduce) {
        .track,
        .knob {
          transition: none;
        }
      }
    `,
  ],
})
export class EstadoToggleComponent {
  @Input() activo = false;
  @Input() disabled = false;
  @Output() toggle = new EventEmitter<void>();
}
