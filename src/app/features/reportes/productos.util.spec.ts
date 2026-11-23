import {
  MAX_PRODUCTOS,
  agregarSeleccion,
  coloresSeries,
  depurarSeleccion,
  filasEvolucion,
  productosDeCategoria,
  recortarEvolucion,
  textoCobertura,
  topeSegmentos,
} from './productos.util';
import { GRIS_OTROS, escalaNavy } from '../../shared/graficos/paleta';

describe('productos.util', () => {
  const catalogo = [
    { id: 1, nombre: 'Pisco sour', categoria_id: 2 },
    { id: 2, nombre: 'Lomo a lo pobre', categoria_id: 1 },
    { id: 3, nombre: 'Bebida en lata', categoria_id: null },
    { id: 4, nombre: 'Cerveza artesanal', categoria_id: 2 },
    { id: 5, nombre: 'Ñoquis', categoria_id: 1 },
    { id: 6, nombre: 'empanada de pino', categoria_id: 3 },
  ];

  describe('productosDeCategoria', () => {
    it('sin categoría entrega todos, ordenados por nombre sin distinguir mayúsculas', () => {
      expect(productosDeCategoria(catalogo, null).map((p) => p.id)).toEqual([3, 4, 6, 2, 5, 1]);
    });

    it('con categoría entrega solo los de esa categoría', () => {
      expect(productosDeCategoria(catalogo, 2).map((p) => p.id)).toEqual([4, 1]);
      expect(productosDeCategoria(catalogo, 9)).toEqual([]);
    });
  });

  describe('depurarSeleccion', () => {
    it('sin categoría no quita nada', () => {
      expect(depurarSeleccion([1, 2, 3], catalogo, null)).toEqual([1, 2, 3]);
    });

    it('quita los productos que no son de la categoría, manteniendo el orden', () => {
      expect(depurarSeleccion([4, 2, 1, 3], catalogo, 2)).toEqual([4, 1]);
    });

    it('con categoría quita los productos que no están en el catálogo', () => {
      expect(depurarSeleccion([1, 99], catalogo, 2)).toEqual([1]);
    });
  });

  describe('agregarSeleccion', () => {
    it('agrega al final sin repetir', () => {
      expect(agregarSeleccion([1, 2], 3)).toEqual([1, 2, 3]);
      expect(agregarSeleccion([1, 2], 2)).toEqual([1, 2]);
    });

    it(`no pasa de ${MAX_PRODUCTOS} productos`, () => {
      const llenos = Array.from({ length: MAX_PRODUCTOS }, (_, i) => i + 1);
      expect(agregarSeleccion(llenos, 99)).toEqual(llenos);
    });
  });

  describe('coloresSeries', () => {
    beforeEach(() => document.documentElement.style.setProperty('--color-navy', '#1d3557'));

    it('escala de navy para los productos y gris para "Otros"', () => {
      const series = [{ producto_id: 1 }, { producto_id: 2 }, { producto_id: 3 }, { producto_id: null }];
      expect(coloresSeries(series)).toEqual([...escalaNavy(3), GRIS_OTROS]);
    });

    it('sin "Otros" la escala cubre todas las series', () => {
      expect(coloresSeries([{ producto_id: 7 }, { producto_id: 8 }])).toEqual(escalaNavy(2));
    });
  });

  describe('topeSegmentos', () => {
    it('da, por tramo, la última serie con cantidad (la que va arriba de la pila)', () => {
      const series = [{ cantidades: [1, 2, 0, 0] }, { cantidades: [3, 0, 0, 1] }, { cantidades: [0, 0, 0, 2] }];
      expect(topeSegmentos(series, 4)).toEqual([1, 0, -1, 2]);
    });

    it('sin series no hay topes', () => {
      expect(topeSegmentos([], 2)).toEqual([-1, -1]);
    });
  });

  describe('filasEvolucion', () => {
    it('una fila por tramo con la cantidad de cada serie y el total', () => {
      const series = [{ cantidades: [10, 12] }, { cantidades: [80, 0] }];
      expect(filasEvolucion(['2026-11-16', '2026-11-17'], series)).toEqual([
        { etiqueta: '2026-11-16', cantidades: [10, 80], total: 90 },
        { etiqueta: '2026-11-17', cantidades: [12, 0], total: 12 },
      ]);
    });

    it('sin etiquetas no hay filas', () => {
      expect(filasEvolucion([], [])).toEqual([]);
    });
  });

  describe('recortarEvolucion', () => {
    it('quita los tramos sin ventas del principio y del final; los del medio se mantienen', () => {
      const e = {
        etiquetas: ['h0', 'h1', 'h2', 'h3', 'h4'],
        series: [
          { nombre: 'A', cantidades: [0, 2, 0, 1, 0] },
          { nombre: 'B', cantidades: [0, 0, 0, 3, 0] },
        ],
      };
      expect(recortarEvolucion(e)).toEqual({
        etiquetas: ['h1', 'h2', 'h3'],
        series: [
          { nombre: 'A', cantidades: [2, 0, 1] },
          { nombre: 'B', cantidades: [0, 0, 3] },
        ],
      });
    });

    it('sin ventas en ningún tramo no deja tramos', () => {
      const e = { etiquetas: ['h0', 'h1'], series: [{ cantidades: [0, 0] }] };
      expect(recortarEvolucion(e)).toEqual({ etiquetas: [], series: [{ cantidades: [] }] });
    });
  });

  describe('textoCobertura', () => {
    it('describe la parte de las ventas con costo', () => {
      expect(textoCobertura(0.64)).toBe('basado en el 64,0% de las ventas');
      expect(textoCobertura(0)).toBe('basado en el 0,0% de las ventas');
    });

    it('null (sin ventas en el período) no inventa una cobertura', () => {
      expect(textoCobertura(null)).toBe('sin ventas en el período');
    });
  });
});
