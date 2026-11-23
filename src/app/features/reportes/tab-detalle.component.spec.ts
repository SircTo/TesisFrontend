import { SimpleChange } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER, of, throwError } from 'rxjs';

import { TabDetalleComponent } from './tab-detalle.component';
import { ReportesService } from './reportes.service';
import { InventarioService } from '../inventario/inventario.service';
import { UsuariosService } from '../usuarios/usuarios.service';

describe('TabDetalleComponent: filas del listado', () => {
  let service: jasmine.SpyObj<ReportesService>;
  let c: TabDetalleComponent;

  const venta = { id: 1, total: 5000 } as any;
  const item = { id: 2, nombre: 'Pisco' } as any;

  const cambiarPeriodo = (desde: string, hasta: string, primera = false) => {
    const anterior = c.periodo;
    c.periodo = { desde, hasta } as any;
    c.ngOnChanges({ periodo: new SimpleChange(anterior, c.periodo, primera) });
  };

  beforeEach(() => {
    service = jasmine.createSpyObj<ReportesService>('ReportesService', ['ventas', 'stock', 'movimientos']);
    TestBed.configureTestingModule({
      providers: [
        { provide: ReportesService, useValue: service },
        { provide: InventarioService, useValue: { listarProductos: () => of([]) } },
        { provide: UsuariosService, useValue: { listar: () => of([]) } },
      ],
    });
    c = TestBed.runInInjectionContext(() => new TabDetalleComponent());
  });

  it('al fallar la consulta no deja las filas ni el total del período anterior', () => {
    service.ventas.and.returnValue(of({ data: [venta], total: 1 }) as any);
    cambiarPeriodo('2026-10-20', '2026-10-26', true);
    expect(c.ventas().length).toBe(1);
    expect(c.consultado()).toBeTrue();

    service.ventas.and.returnValue(throwError(() => ({ error: { message: 'Falló' } })));
    cambiarPeriodo('2026-10-27', '2026-10-27');

    expect(c.error()).toBe('Falló');
    expect(c.ventas()).toEqual([]);
    expect(c.total()).toBe(0);
    expect(c.consultado()).toBeFalse();
  });

  it('al cambiar de listado no muestra las filas viejas de ese listado mientras carga', () => {
    service.ventas.and.returnValue(of({ data: [venta], total: 1 }) as any);
    service.stock.and.returnValue(of({ data: [item], total: 1 }) as any);
    cambiarPeriodo('2026-10-20', '2026-10-26', true);
    c.cambiarListado('stock');
    expect(c.stock().length).toBe(1);

    c.cambiarListado('ventas');
    service.stock.and.returnValue(NEVER);
    c.cambiarListado('stock');

    expect(c.cargando()).toBeTrue();
    expect(c.stock()).toEqual([]);
    expect(c.consultado()).toBeFalse();
  });
});
