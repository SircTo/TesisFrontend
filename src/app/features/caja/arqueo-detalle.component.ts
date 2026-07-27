import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { CajaService } from '../../core/services/caja.service';
import { Arqueo } from '../../core/models/caja.model';
import { ClpPipe } from '../../shared/pipes/clp.pipe';

@Component({
  selector: 'app-arqueo-detalle',
  standalone: true,
  imports: [CommonModule, RouterLink, ClpPipe],
  template: `
    <div class="head no-imprimir">
      <h2>Arqueo de caja</h2>
      <div class="acciones">
        <a class="ui-btn ui-btn--secondary ui-btn--sm" routerLink="/caja/historial">Volver al historial</a>
        <button class="ui-btn ui-btn--primary ui-btn--sm" type="button" *ngIf="arqueo()" (click)="imprimir()">
          Imprimir
        </button>
      </div>
    </div>
    <p class="ui-alert no-imprimir" *ngIf="error()">{{ error() }}</p>
    <p class="muted no-imprimir" *ngIf="cargando()">Cargando…</p>

    <div class="recibo" *ngIf="arqueo() as a">
      <header>
        <p class="marca">sjmr</p>
        <p class="titulo">Arqueo de Caja: #{{ a.numero }}</p>
      </header>

      <section>
        <h4>Apertura</h4>
        <p>Fecha: {{ a.apertura.fecha | date: 'dd/MM/yy HH:mm:ss' }}</p>
        <p>Monto inicial: {{ a.apertura.monto_inicial | clp }}</p>
      </section>

      <section *ngIf="a.cierre as c">
        <h4>Cierre</h4>
        <p>Fecha: {{ c.fecha | date: 'dd/MM/yy HH:mm:ss' }}</p>
      </section>

      <section>
        <h4>Ingresos</h4>
        <p class="linea"><span>Total</span><span class="mono">{{ a.ingresos.total | clp }}</span></p>
        <p class="sub-linea"><span>Ventas</span><span class="mono">{{ a.ingresos.ventas.total | clp }}</span></p>
        <p class="detalle" *ngFor="let t of tiposPago"><span>{{ etiqueta(t) }}</span><span class="mono">{{ a.ingresos.ventas.por_tipo[t] | clp }}</span></p>
        <p class="sub-linea"><span>Propinas</span><span class="mono">{{ a.ingresos.propinas.total | clp }}</span></p>
        <p class="detalle" *ngFor="let t of tiposPago"><span>{{ etiqueta(t) }}</span><span class="mono">{{ a.ingresos.propinas.por_tipo[t] | clp }}</span></p>
      </section>

      <section>
        <h4>Egresos</h4>
        <p class="linea"><span>Total</span><span class="mono">{{ a.egresos.total | clp }}</span></p>
        <p class="sub-linea"><span>Gastos</span><span class="mono">{{ a.egresos.gastos.total | clp }}</span></p>
        <p class="sub-linea"><span>Retiros</span><span class="mono">{{ a.egresos.retiros.total | clp }}</span></p>
      </section>

      <hr />

      <section>
        <h4>Resumen</h4>
        <p class="linea"><span>Monto inicial</span><span class="mono">{{ a.apertura.monto_inicial | clp }}</span></p>
        <p class="linea"><span>Ingresos</span><span class="mono">{{ a.ingresos.total | clp }}</span></p>
        <p class="linea"><span>Egresos</span><span class="mono">{{ a.egresos.total | clp }}</span></p>
        <p class="linea total"><span>Total caja (teórico)</span><span class="mono">{{ a.teorico.total | clp }}</span></p>
        <p class="detalle" *ngFor="let t of tiposPago"><span>{{ etiqueta(t) }}</span><span class="mono">{{ a.teorico.por_tipo[t] | clp }}</span></p>

        <ng-container *ngIf="a.contado as contado">
          <p class="linea total"><span>Total caja (contado)</span><span class="mono">{{ contado.total | clp }}</span></p>
          <p class="detalle" *ngFor="let t of tiposPago"><span>{{ etiqueta(t) }}</span><span class="mono">{{ contado.por_tipo[t] | clp }}</span></p>
        </ng-container>
      </section>

      <section *ngIf="a.diferencia as d">
        <h4>Diferencia</h4>
        <p class="linea"><span>Total</span><span class="mono">{{ d.total | clp }}</span></p>
        <p class="detalle" *ngFor="let t of tiposPago"><span>{{ etiqueta(t) }}</span><span class="mono">{{ d.por_tipo[t] | clp }}</span></p>
      </section>

      <p class="obs" *ngIf="a.observaciones">{{ a.observaciones }}</p>
    </div>
  `,
  styles: [
    `
      .head { margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
      h2 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; margin: 0; }
      .acciones { display: flex; gap: 8px; }
      .muted { color: var(--color-muted); font-size: 0.9rem; }

      .recibo {
        max-width: 380px; margin: 0 auto; background: var(--color-surface);
        border: 1px solid var(--color-border); border-radius: var(--radius-md);
        padding: 20px; font-family: var(--font-mono); font-size: 0.85rem;
      }
      .recibo header { text-align: center; margin-bottom: 14px; }
      .marca { margin: 0; font-weight: 700; }
      .titulo { margin: 4px 0 0; font-weight: 700; }
      .recibo h4 { margin: 16px 0 6px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.03em; }
      .recibo section:first-of-type h4 { margin-top: 0; }
      .recibo p { margin: 2px 0; }
      .linea { display: flex; justify-content: space-between; font-weight: 700; }
      .linea.total { border-top: 1px dashed var(--color-border); padding-top: 4px; margin-top: 4px; }
      .sub-linea { display: flex; justify-content: space-between; padding-left: 8px; }
      .detalle { display: flex; justify-content: space-between; padding-left: 16px; color: var(--color-muted); font-size: 0.8rem; }
      .mono { font-variant-numeric: tabular-nums; }
      .obs { margin-top: 14px; font-style: italic; color: var(--color-muted); }
      hr { border: none; border-top: 1px dashed var(--color-border); margin: 14px 0; }

      @media print {
        .recibo { border: none; max-width: none; padding: 0; }
      }
    `,
  ],
})
export class ArqueoDetalleComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly cajaService = inject(CajaService);

  readonly tiposPago = ['efectivo', 'tarjeta', 'transferencia'] as const;
  readonly arqueo = signal<Arqueo | null>(null);
  readonly error = signal<string | null>(null);
  readonly cargando = signal(false);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.cargando.set(true);
    this.cajaService.obtenerArqueo(id).subscribe({
      next: (a) => {
        this.arqueo.set(a);
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo cargar el arqueo.');
      },
    });
  }

  etiqueta(t: 'efectivo' | 'tarjeta' | 'transferencia'): string {
    return { efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia' }[t];
  }

  imprimir(): void {
    window.print();
  }
}
