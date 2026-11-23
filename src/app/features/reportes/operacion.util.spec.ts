import {
  claseDiferencia,
  fechaHoraChile,
  nombreArea,
  seriesPreparacion,
  textoCantidad,
  textoDiferencia,
  textoMinutos,
  totalDiferencias,
} from './operacion.util';

describe('operacion.util', () => {
  describe('textoMinutos', () => {
    it('un decimal con coma y "min"', () => {
      expect(textoMinutos(12.44)).toBe('12,4 min');
      expect(textoMinutos(7)).toBe('7,0 min');
    });
  });

  describe('nombreArea', () => {
    it('capitaliza cocina y barra', () => {
      expect(nombreArea('cocina')).toBe('Cocina');
      expect(nombreArea('barra')).toBe('Barra');
    });
  });

  describe('seriesPreparacion', () => {
    it('sin datos no hay días ni series', () => {
      expect(seriesPreparacion([])).toEqual({ etiquetas: [], series: [] });
    });

    it('una serie por área (cocina primero), con null en los días sin medición de esa área', () => {
      const r = seriesPreparacion([
        { etiqueta: '2026-10-21', area: 'barra', promedio_min: 4 },
        { etiqueta: '2026-10-20', area: 'cocina', promedio_min: 12.5 },
        { etiqueta: '2026-10-21', area: 'cocina', promedio_min: 14 },
      ]);
      expect(r.etiquetas).toEqual(['2026-10-20', '2026-10-21']);
      expect(r.series).toEqual([
        { area: 'cocina', valores: [12.5, 14] },
        { area: 'barra', valores: [null, 4] },
      ]);
    });

    it('solo barra: una sola serie', () => {
      const r = seriesPreparacion([{ etiqueta: '2026-10-20', area: 'barra', promedio_min: 3 }]);
      expect(r.series.map((s) => s.area)).toEqual(['barra']);
    });
  });

  describe('textoCantidad', () => {
    it('hasta 3 decimales, miles con punto y la unidad', () => {
      expect(textoCantidad(12.3456, 'kg')).toBe('12,346 kg');
      expect(textoCantidad(1500, 'unidades')).toBe('1.500 unidades');
      expect(textoCantidad(0.5, 'litros')).toBe('0,5 litros');
    });

    it('sin unidad no deja un espacio colgando', () => {
      expect(textoCantidad(2, '')).toBe('2');
    });
  });

  describe('diferencias de arqueo', () => {
    it('textoDiferencia: signo menos tipográfico, + en sobrantes y $0 sin signo', () => {
      expect(textoDiferencia(-1500)).toBe('−$1.500');
      expect(textoDiferencia(2000)).toBe('+$2.000');
      expect(textoDiferencia(0)).toBe('$0');
    });

    it('claseDiferencia según el signo', () => {
      expect(claseDiferencia(-1)).toBe('neg');
      expect(claseDiferencia(0)).toBe('cero');
      expect(claseDiferencia(10)).toBe('pos');
    });

    it('totalDiferencias suma cada tipo de pago y el total', () => {
      const t = totalDiferencias([
        { efectivo: -1000, tarjeta: 0, transferencia: 500, total: -500 },
        { efectivo: 200, tarjeta: -300, transferencia: 0, total: -100 },
      ]);
      expect(t).toEqual({ efectivo: -800, tarjeta: -300, transferencia: 500, total: -600 });
    });
  });

  describe('fechaHoraChile', () => {
    it('dd/MM/yyyy HH:mm en hora de Chile (verano, UTC−3)', () => {
      expect(fechaHoraChile('2026-01-15T03:30:00.000Z')).toBe('15/01/2026 00:30');
    });

    it('en invierno (UTC−4)', () => {
      expect(fechaHoraChile('2026-07-01T23:05:00Z')).toBe('01/07/2026 19:05');
    });
  });
});
