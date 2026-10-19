import { Mesa } from '../../core/models/mesa.model';
import { Zona } from '../../core/models/zona.model';
import {
  CELDA_MAX,
  CELDA_MIN,
  CELDA_MIN_EDICION,
  GAP_PLANO,
  MesaUbicada,
  aPosiciones,
  celdaMasCercana,
  dimensiones,
  fusionarGuardadas,
  mesasDelPlano,
  moverMesa,
  recortar,
  sincronizarEdicion,
  tamanoCelda,
  ubicarMesas,
  zonasDelPlano,
} from './plano.util';

const mesa = (id: number, numero: number, pos: [number, number] | null = null): Mesa => ({
  id,
  numero,
  zona_id: 1,
  estado: 'libre',
  activa: true,
  pos_col: pos ? pos[0] : null,
  pos_fila: pos ? pos[1] : null,
});

const celdaDe = (ubicadas: MesaUbicada[], id: number) => {
  const u = ubicadas.find((x) => x.mesa.id === id)!;
  return [u.col, u.fila];
};

describe('plano.util', () => {
  describe('ubicarMesas', () => {
    it('respeta las posiciones guardadas', () => {
      const u = ubicarMesas([mesa(1, 1, [2, 1]), mesa(2, 2, [0, 0])]);
      expect(celdaDe(u, 1)).toEqual([2, 1]);
      expect(celdaDe(u, 2)).toEqual([0, 0]);
    });

    it('sin posiciones, llena fila por fila en 4 columnas', () => {
      const u = ubicarMesas([1, 2, 3, 4, 5].map((n) => mesa(n, n)));
      expect(celdaDe(u, 1)).toEqual([0, 0]);
      expect(celdaDe(u, 4)).toEqual([3, 0]);
      expect(celdaDe(u, 5)).toEqual([0, 1]);
    });

    it('salta las celdas ya ocupadas', () => {
      const u = ubicarMesas([mesa(1, 1, [0, 0]), mesa(2, 2)]);
      expect(celdaDe(u, 2)).toEqual([1, 0]);
    });

    it('usa el ancho del plano si es mayor a 4 columnas', () => {
      // Mesa 1 en (5,0) → plano de 6 columnas; 2..6 llenan (0..4, 0) y la 7 baja a (0,1).
      const u = ubicarMesas([mesa(1, 1, [5, 0]), ...[2, 3, 4, 5, 6, 7].map((n) => mesa(n, n))]);
      expect(celdaDe(u, 2)).toEqual([0, 0]);
      expect(celdaDe(u, 6)).toEqual([4, 0]);
      expect(celdaDe(u, 7)).toEqual([0, 1]);
    });

    it('si dos mesas comparten celda, la de menor número la conserva', () => {
      const u = ubicarMesas([mesa(1, 7, [0, 0]), mesa(2, 3, [0, 0])]);
      expect(celdaDe(u, 2)).toEqual([0, 0]);
      expect(celdaDe(u, 1)).toEqual([1, 0]);
    });

    it('nunca deja dos mesas en la misma celda', () => {
      const u = ubicarMesas([mesa(1, 1, [1, 0]), mesa(2, 2), mesa(3, 3, [1, 0]), mesa(4, 4)]);
      const claves = u.map((x) => `${x.col},${x.fila}`);
      expect(new Set(claves).size).toBe(4);
    });
  });

  describe('dimensiones', () => {
    it('es 1x1 sin mesas', () => {
      expect(dimensiones([], 0)).toEqual({ cols: 1, filas: 1 });
    });

    it('abarca la mesa más lejana y suma el extra', () => {
      const u = ubicarMesas([mesa(1, 1, [2, 1])]);
      expect(dimensiones(u, 0)).toEqual({ cols: 3, filas: 2 });
      expect(dimensiones(u, 1)).toEqual({ cols: 4, filas: 3 });
    });
  });

  describe('tamanoCelda', () => {
    it('usa el mínimo si aún no se conoce el ancho', () => {
      expect(tamanoCelda(0, 4)).toBe(CELDA_MIN);
    });

    it('reparte el ancho entre las columnas descontando los espacios', () => {
      expect(tamanoCelda(330, 4)).toBe(Math.floor((330 - 3 * GAP_PLANO) / 4));
    });

    it('no baja del mínimo ni sube del máximo', () => {
      expect(tamanoCelda(200, 8)).toBe(CELDA_MIN);
      expect(tamanoCelda(2000, 3)).toBe(CELDA_MAX);
    });

    it('acepta un mínimo menor (edición en celular: la columna extra cabe sin scroll)', () => {
      // 294px útiles y 5 columnas: con el mínimo normal no cabe; con el de edición sí.
      expect(tamanoCelda(294, 5)).toBe(CELDA_MIN);
      expect(tamanoCelda(294, 5, CELDA_MIN_EDICION)).toBe(Math.floor((294 - 4 * GAP_PLANO) / 5));
      expect(tamanoCelda(200, 8, CELDA_MIN_EDICION)).toBe(CELDA_MIN_EDICION);
    });
  });

  describe('celdaMasCercana', () => {
    const dim = { cols: 4, filas: 3 };

    it('convierte coordenadas en celda', () => {
      expect(celdaMasCercana(150, 250, 100, dim)).toEqual({ col: 1, fila: 2 });
    });

    it('acota coordenadas negativas a la primera celda', () => {
      expect(celdaMasCercana(-80, -10, 100, dim)).toEqual({ col: 0, fila: 0 });
    });

    it('acota coordenadas más allá del borde a la última celda', () => {
      expect(celdaMasCercana(5000, 5000, 100, dim)).toEqual({ col: 3, fila: 2 });
    });
  });

  describe('moverMesa', () => {
    const base = () => ubicarMesas([mesa(1, 1, [0, 0]), mesa(2, 2, [1, 0])]);

    it('mueve a una celda libre', () => {
      const u = moverMesa(base(), 1, { col: 3, fila: 2 });
      expect(celdaDe(u, 1)).toEqual([3, 2]);
      expect(celdaDe(u, 2)).toEqual([1, 0]);
    });

    it('intercambia si la celda está ocupada', () => {
      const u = moverMesa(base(), 1, { col: 1, fila: 0 });
      expect(celdaDe(u, 1)).toEqual([1, 0]);
      expect(celdaDe(u, 2)).toEqual([0, 0]);
    });

    it('no modifica el arreglo original', () => {
      const original = base();
      moverMesa(original, 1, { col: 3, fila: 2 });
      expect(celdaDe(original, 1)).toEqual([0, 0]);
    });
  });

  describe('recortar', () => {
    it('lleva la fila y columna mínimas a 0', () => {
      const u = recortar(ubicarMesas([mesa(1, 1, [2, 3]), mesa(2, 2, [4, 5])]));
      expect(celdaDe(u, 1)).toEqual([0, 0]);
      expect(celdaDe(u, 2)).toEqual([2, 2]);
    });

    it('devuelve vacío si no hay mesas', () => {
      expect(recortar([])).toEqual([]);
    });
  });

  describe('sincronizarEdicion', () => {
    it('conserva lo movido, quita las mesas que ya no están y ubica las nuevas en celdas libres', () => {
      const edicion = moverMesa(ubicarMesas([mesa(1, 1), mesa(2, 2)]), 1, { col: 3, fila: 2 });
      const actuales = [{ ...mesa(1, 1), estado: 'ocupada' as const }, mesa(3, 3, [3, 2])];
      const u = sincronizarEdicion(edicion, actuales);
      expect(u.map((x) => x.mesa.id).sort()).toEqual([1, 3]);
      expect(celdaDe(u, 1)).toEqual([3, 2]);
      expect(u.find((x) => x.mesa.id === 1)!.mesa.estado).toBe('ocupada');
      expect(celdaDe(u, 3)).toEqual([0, 0]);
    });
  });

  describe('zonas inactivas con mesas en uso', () => {
    const zona = (id: number, estado: 'activo' | 'inactivo'): Zona => ({ id, nombre: `Z${id}`, estado });
    const en = (id: number, zonaId: number, estado: Mesa['estado'], activa = true): Mesa => ({
      ...mesa(id, id),
      zona_id: zonaId,
      estado,
      activa,
    });

    it('zonasDelPlano incluye las inactivas solo si tienen mesas ocupadas o pagando', () => {
      const zonas = [zona(1, 'inactivo'), zona(2, 'activo'), zona(3, 'inactivo')];
      const mesas = [en(1, 1, 'ocupada'), en(2, 3, 'libre'), en(3, 2, 'libre')];
      expect(zonasDelPlano(zonas, mesas).map((z) => z.id)).toEqual([1, 2]);
    });

    it('zonasDelPlano considera en uso una mesa pagando aunque esté desactivada', () => {
      const zonas = [zona(1, 'inactivo')];
      expect(zonasDelPlano(zonas, [en(1, 1, 'pagando', false)]).map((z) => z.id)).toEqual([1]);
    });

    it('mesasDelPlano muestra las mesas activas de una zona activa', () => {
      const mesas = [en(1, 2, 'libre'), en(2, 2, 'ocupada'), en(3, 2, 'libre', false), en(4, 9, 'libre')];
      expect(mesasDelPlano(zona(2, 'activo'), mesas).map((m) => m.id)).toEqual([1, 2]);
    });

    it('mesasDelPlano muestra solo las mesas en uso de una zona inactiva', () => {
      const mesas = [en(1, 1, 'ocupada'), en(2, 1, 'libre'), en(3, 1, 'pagando', false)];
      expect(mesasDelPlano(zona(1, 'inactivo'), mesas).map((m) => m.id)).toEqual([1, 3]);
    });

    it('mesasDelPlano devuelve vacío sin zona', () => {
      expect(mesasDelPlano(undefined, [en(1, 1, 'ocupada')])).toEqual([]);
    });
  });

  it('aPosiciones arma el cuerpo para el backend', () => {
    const u = ubicarMesas([mesa(7, 1, [2, 1])]);
    expect(aPosiciones(u)).toEqual([{ id: 7, col: 2, fila: 1 }]);
  });

  it('fusionarGuardadas aplica las mesas guardadas y conserva sus items_listos previos', () => {
    const previas: Mesa[] = [{ ...mesa(1, 1, [0, 0]), items_listos: 3 }, { ...mesa(2, 2, [1, 0]), items_listos: 1 }];
    const guardadas = [mesa(1, 1, [2, 1])]; // PUT /zonas/:id/plano no trae items_listos
    const r = fusionarGuardadas(previas, guardadas);
    expect(r[0]).toEqual({ ...mesa(1, 1, [2, 1]), items_listos: 3 });
    expect(r[1]).toBe(previas[1]);
  });
});
