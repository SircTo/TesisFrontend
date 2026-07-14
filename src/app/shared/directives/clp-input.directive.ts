import { Directive, ElementRef, HostListener, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Formatea un input de precio como pesos chilenos MIENTRAS se escribe ($ y miles con punto),
 * pero mantiene en el form control el valor numérico puro. Solo admite dígitos (no negativos).
 *
 * Uso: <input type="text" inputmode="numeric" appClpInput formControlName="precio" />
 */
@Directive({
  selector: 'input[appClpInput]',
  standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => ClpInputDirective), multi: true }],
})
export class ClpInputDirective implements ControlValueAccessor {
  private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef);
  private readonly fmt = new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  });

  private onChange: (valor: number | null) => void = () => {};
  private onTouched: () => void = () => {};

  @HostListener('input', ['$event.target.value'])
  handleInput(valor: string): void {
    const digitos = valor.replace(/\D/g, '');
    const num = digitos ? parseInt(digitos, 10) : null;
    this.el.nativeElement.value = num === null ? '' : this.fmt.format(num);
    this.onChange(num);
  }

  @HostListener('blur')
  handleBlur(): void {
    this.onTouched();
  }

  writeValue(valor: number | null): void {
    const n = Number(valor);
    this.el.nativeElement.value = valor === null || valor === undefined || Number.isNaN(n) ? '' : this.fmt.format(n);
  }

  registerOnChange(fn: (valor: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(deshabilitado: boolean): void {
    this.el.nativeElement.disabled = deshabilitado;
  }
}
