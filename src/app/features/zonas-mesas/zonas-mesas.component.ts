import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { ZonasMesasService } from './zonas-mesas.service';
import { Zona } from '../../core/models/zona.model';
import { Mesa } from '../../core/models/mesa.model';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-zonas-mesas',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="head">
      <h2>Zonas y mesas</h2>
      <p class="sub">Plano del local. Toca una zona para filtrar sus mesas.</p>
    </div>
    <p class="alert" *ngIf="error()">{{ error() }}</p>

    <div class="pills">
      <button type="button" class="pill" [class.on]="zonaFiltro() === null" (click)="seleccionarZona(null)">Todas</button>
      <button
        type="button"
        class="pill"
        *ngFor="let z of zonas()"
        [class.on]="zonaFiltro() === z.id"
        (click)="seleccionarZona(z.id)"
      >
        {{ z.nombre }}
      </button>
    </div>

    <div class="canvas">
      <div class="grid">
        <div class="mesa" [ngClass]="m.estado" *ngFor="let m of mesasFiltradas()">
          <span class="num">{{ m.numero }}</span>
          <span class="est">{{ m.estado }}</span>
        </div>
      </div>
      <p class="empty" *ngIf="mesasFiltradas().length === 0">No hay mesas en esta zona.</p>
    </div>

    <div class="legend">
      <span><i class="dot libre"></i> Libre</span>
      <span><i class="dot ocupada"></i> Ocupada</span>
      <span><i class="dot pagando"></i> Pagando</span>
    </div>

    <!-- Administración (solo administrador) -->
    <section class="admin" *ngIf="auth.tieneRol('administrador')">
      <h3>Administración</h3>
      <div class="cols">
        <div class="card">
          <h4>Nueva mesa</h4>
          <form [formGroup]="formMesa" (ngSubmit)="crearMesa()">
            <label class="field">Número <input class="ctrl" type="number" formControlName="numero" /></label>
            <label class="field">
              Zona
              <select class="ctrl" formControlName="zonaId">
                <option [ngValue]="null" disabled>Selecciona una zona</option>
                <option *ngFor="let z of zonas()" [ngValue]="z.id">{{ z.nombre }}</option>
              </select>
            </label>
            <button class="btn" type="submit">Crear mesa</button>
          </form>
        </div>

        <div class="card">
          <h4>Nueva zona</h4>
          <form [formGroup]="formZona" (ngSubmit)="crearZona()">
            <label class="field">Nombre <input class="ctrl" formControlName="nombre" /></label>
            <label class="field">Descripción <input class="ctrl" formControlName="descripcion" /></label>
            <button class="btn" type="submit">Crear zona</button>
          </form>
        </div>
      </div>

      <div class="card">
        <h4>Zonas</h4>
        <table class="tbl">
          <thead><tr><th>Nombre</th><th>Descripción</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            <tr *ngFor="let z of zonas()">
              <td>{{ z.nombre }}</td>
              <td>{{ z.descripcion }}</td>
              <td><span class="badge" [class.off]="z.estado !== 'activo'">{{ z.estado }}</span></td>
              <td>
                <button class="btn-ghost" type="button" (click)="alternarEstadoZona(z)">
                  {{ z.estado === 'activo' ? 'Desactivar' : 'Activar' }}
                </button>
              </td>
            </tr>
            <tr *ngIf="zonas().length === 0"><td colspan="4">No hay zonas.</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: [
    `
      .head { margin-bottom: 14px; }
      h2 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
      .sub { margin: 4px 0 0; color: var(--color-muted); font-size: 0.9rem; }
      .alert {
        background: var(--color-danger-bg); color: var(--color-danger-strong);
        border: 1px solid #f5c2c2; border-radius: var(--radius-sm); padding: 9px 12px; font-size: 0.875rem;
      }

      .pills { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
      .pill {
        min-height: 40px; padding: 0 16px; border-radius: var(--radius-pill);
        border: 1px solid var(--color-border); background: var(--color-surface);
        color: var(--color-ink-2); font: inherit; font-size: 0.9rem; font-weight: 600; cursor: pointer;
      }
      .pill.on { background: var(--color-navy); border-color: var(--color-navy); color: #fff; }

      .canvas {
        background-color: var(--color-canvas);
        background-image: radial-gradient(var(--color-muted-2) 1px, transparent 1.4px);
        background-size: 18px 18px;
        border: 1px solid var(--color-border); border-radius: var(--radius-md);
        padding: 20px; overflow: hidden;
      }
      .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(116px, 1fr)); gap: 14px; }
      .mesa {
        aspect-ratio: 1 / 1; min-height: 116px; border-radius: var(--radius-sm);
        border: 1px solid var(--color-border); background: var(--color-surface);
        padding: 12px; display: flex; flex-direction: column; justify-content: space-between;
      }
      .mesa .num { font-size: 1.9rem; font-weight: 800; line-height: 1; letter-spacing: -0.02em; color: var(--color-ink-2); }
      .mesa .est { font-size: 0.8rem; color: var(--color-muted); text-transform: capitalize; }
      .mesa.libre .num { color: var(--color-muted); }
      .mesa.ocupada { background: var(--color-occupied); border-color: var(--color-navy); }
      .mesa.ocupada .num, .mesa.ocupada .est { color: var(--color-navy); }
      .mesa.pagando { background: var(--color-danger-bg); border-color: var(--color-danger); }
      .mesa.pagando .num, .mesa.pagando .est { color: var(--color-danger-strong); }
      .empty { color: var(--color-muted); font-size: 0.9rem; margin: 8px 2px 0; }

      .legend { display: flex; gap: 16px; flex-wrap: wrap; margin: 12px 2px 0; font-size: 0.82rem; color: var(--color-muted); }
      .legend span { display: inline-flex; align-items: center; gap: 7px; }
      .dot { width: 13px; height: 13px; border-radius: 4px; border: 1px solid var(--color-border); }
      .dot.libre { background: var(--color-surface); }
      .dot.ocupada { background: var(--color-occupied); border-color: var(--color-navy); }
      .dot.pagando { background: var(--color-danger-bg); border-color: var(--color-danger); }

      .admin { margin-top: 28px; border-top: 1px solid var(--color-border); padding-top: 20px; }
      h3 { font-size: 1.05rem; font-weight: 700; margin: 0 0 14px; }
      h4 { font-size: 0.9rem; font-weight: 700; margin: 0 0 12px; }
      .cols { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; margin-bottom: 14px; }
      @media (max-width: 620px) { .cols { grid-template-columns: 1fr; } }
      .card { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: 16px; }
      .card form { display: flex; flex-direction: column; gap: 10px; }

      .field { display: flex; flex-direction: column; gap: 5px; font-size: 0.8125rem; font-weight: 600; color: var(--color-ink-2); }
      .ctrl {
        min-height: 44px; padding: 0 12px; border: 1px solid var(--color-border);
        border-radius: var(--radius-sm); font: inherit; font-weight: 400; color: var(--color-ink); background: var(--color-surface);
      }
      .ctrl:focus { outline: none; border-color: var(--color-navy); box-shadow: 0 0 0 3px rgba(29, 53, 87, 0.15); }

      .btn {
        min-height: var(--tap-target); padding: 0 18px; border: 0; border-radius: 10px;
        background: var(--color-navy); color: #fff; font: inherit; font-weight: 600; cursor: pointer; align-self: flex-start;
      }
      .btn:hover { background: var(--color-navy-strong); }
      .btn-ghost {
        min-height: 38px; padding: 0 12px; border: 1px solid var(--color-border); border-radius: 8px;
        background: var(--color-surface); color: var(--color-ink-2); font: inherit; font-size: 0.85rem; font-weight: 600; cursor: pointer;
      }
      .btn-ghost:hover { background: var(--color-canvas); }

      .tbl { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
      .tbl th { text-align: left; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--color-muted); font-weight: 600; padding: 6px 10px; }
      .tbl td { padding: 10px; border-top: 1px solid var(--color-border); color: var(--color-ink-2); }
      .badge { font-size: 0.75rem; font-weight: 600; text-transform: capitalize; color: var(--color-navy); background: var(--color-occupied); border-radius: 999px; padding: 3px 10px; }
      .badge.off { color: var(--color-muted); background: var(--color-canvas); }

      @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
    `,
  ],
})
export class ZonasMesasComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ZonasMesasService);
  readonly auth = inject(AuthService);

  readonly zonas = signal<Zona[]>([]);
  readonly mesas = signal<Mesa[]>([]);
  readonly error = signal<string | null>(null);
  readonly zonaFiltro = signal<number | null>(null);

  readonly formZona = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    descripcion: [''],
  });

  readonly formMesa = this.fb.nonNullable.group({
    numero: [null as number | null, [Validators.required, Validators.min(1)]],
    zonaId: [null as number | null, [Validators.required]],
  });

  ngOnInit(): void {
    this.cargarZonas();
    this.cargarMesas();
  }

  seleccionarZona(id: number | null): void {
    this.zonaFiltro.set(id);
  }

  mesasFiltradas(): Mesa[] {
    const f = this.zonaFiltro();
    return f === null ? this.mesas() : this.mesas().filter((m) => m.zona_id === f);
  }

  nombreZona(id: number): string {
    return this.zonas().find((z) => z.id === id)?.nombre ?? '—';
  }

  cargarZonas(): void {
    this.service.listarZonas().subscribe({
      next: (lista) => this.zonas.set(lista),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las zonas.'),
    });
  }

  cargarMesas(): void {
    this.service.listarMesas().subscribe({
      next: (lista) => this.mesas.set(lista),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudieron cargar las mesas.'),
    });
  }

  crearZona(): void {
    if (this.formZona.invalid) {
      this.formZona.markAllAsTouched();
      return;
    }
    this.error.set(null);
    this.service.crearZona(this.formZona.getRawValue()).subscribe({
      next: () => {
        this.formZona.reset();
        this.cargarZonas();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo crear la zona.'),
    });
  }

  alternarEstadoZona(z: Zona): void {
    const estado = z.estado === 'activo' ? 'inactivo' : 'activo';
    this.error.set(null);
    this.service.actualizarZona(z.id, { estado }).subscribe({
      next: () => this.cargarZonas(),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cambiar el estado de la zona.'),
    });
  }

  crearMesa(): void {
    if (this.formMesa.invalid) {
      this.formMesa.markAllAsTouched();
      return;
    }
    const { numero, zonaId } = this.formMesa.getRawValue();
    this.error.set(null);
    this.service.crearMesa({ numero: numero as number, zona_id: zonaId as number }).subscribe({
      next: () => {
        this.formMesa.reset();
        this.cargarMesas();
      },
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo crear la mesa.'),
    });
  }
}
