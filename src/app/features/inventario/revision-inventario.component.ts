import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { InventarioService } from './inventario.service';

@Component({
  selector: 'app-revision-inventario',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  // HTML plano y sin estilos a propósito: el diseño se define más adelante.
  template: `
    <h2>Revisión de inventario</h2>
    <p *ngIf="error()">{{ error() }}</p>
    <p *ngIf="mensaje()">{{ mensaje() }}</p>
    <p>Ingresa el stock real contado por producto. Si coincide con el sistema, déjalo igual.</p>

    <form [formGroup]="form" (ngSubmit)="guardar()">
      <table>
        <thead>
          <tr><th>Producto</th><th>Stock sistema</th><th>Stock real</th><th>Diferencia</th></tr>
        </thead>
        <tbody formArrayName="items">
          <tr *ngFor="let it of items.controls; let i = index" [formGroupName]="i">
            <td>{{ it.value.nombre }}</td>
            <td>{{ it.value.stockSistema }}</td>
            <td><input type="number" formControlName="stockReal" /></td>
            <td>{{ (it.value.stockReal ?? it.value.stockSistema) - it.value.stockSistema }}</td>
          </tr>
          <tr *ngIf="items.length === 0"><td colspan="4">No hay productos.</td></tr>
        </tbody>
      </table>
      <button type="submit" [disabled]="guardando()">Guardar revisión</button>
    </form>
  `,
})
export class RevisionInventarioComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(InventarioService);

  readonly error = signal<string | null>(null);
  readonly mensaje = signal<string | null>(null);
  readonly guardando = signal(false);

  readonly form = this.fb.group({ items: this.fb.array<FormGroup>([]) });

  get items(): FormArray {
    return this.form.get('items') as FormArray;
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.service.listarProductos().subscribe({
      next: (lista) => {
        this.items.clear();
        for (const p of lista) {
          this.items.push(
            this.fb.group({
              productoId: [p.id],
              nombre: [p.nombre],
              stockSistema: [p.stock],
              stockReal: [p.stock, [Validators.required, Validators.min(0)]],
            })
          );
        }
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar los productos.'),
    });
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const cambios = this.items.controls
      .map((c) => c.value)
      .filter((v) => v.stockReal !== v.stockSistema)
      .map((v) => ({ producto_id: v.productoId, stock_real: v.stockReal }));

    if (cambios.length === 0) {
      this.mensaje.set('No hay diferencias que corregir.');
      return;
    }

    this.guardando.set(true);
    this.error.set(null);
    this.mensaje.set(null);
    this.service.revisarInventario(cambios).subscribe({
      next: (r) => {
        this.guardando.set(false);
        this.mensaje.set(`Revisión guardada: ${r.corregidos} producto(s) corregido(s).`);
        this.cargar();
      },
      error: (err) => {
        this.guardando.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo guardar la revisión.');
      },
    });
  }
}
