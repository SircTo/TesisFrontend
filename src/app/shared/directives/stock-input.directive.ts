import { Directive, ElementRef, HostListener, inject } from '@angular/core';
import { NgControl } from '@angular/forms';

/**
 * Ajustes de UX para inputs numéricos de stock:
 *  - No permite valores negativos (bloquea "-", "+", "e" y clampa a 0).
 *  - Si el campo está en su 0 por defecto, al enfocarlo se borra para escribir cómodo.
 *  - Al salir vacío, vuelve a 0.
 *
 * Uso: <input type="number" min="0" appStockInput formControlName="stock" />
 */
@Directive({
  selector: 'input[appStockInput]',
  standalone: true,
})
export class StockInputDirective {
  private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef);
  private readonly ngControl = inject(NgControl, { optional: true });

  @HostListener('focus')
  onFocus(): void {
    if (this.el.nativeElement.value === '0') {
      this.el.nativeElement.value = '';
    }
  }

  @HostListener('blur')
  onBlur(): void {
    if (this.el.nativeElement.value === '') {
      this.fijar(0);
    }
  }

  @HostListener('input')
  onInput(): void {
    const valor = this.el.nativeElement.value;
    if (valor !== '' && Number(valor) < 0) {
      this.fijar(0);
    }
  }

  @HostListener('keydown', ['$event'])
  onKeydown(e: KeyboardEvent): void {
    if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') {
      e.preventDefault();
    }
  }

  private fijar(valor: number): void {
    this.el.nativeElement.value = String(valor);
    this.ngControl?.control?.setValue(valor);
  }
}
