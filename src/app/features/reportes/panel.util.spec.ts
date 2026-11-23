import {
  etiquetaEvolucion,
  etiquetaHora,
  nombreDia,
  ordenarPor,
  participacion,
  recortarExtremos,
  sentidoVariacion,
  textoPeriodo,
  textoPorcentaje,
  textoVariacion,
  tickEvolucion,
  tomarTop,
} from './panel.util';

describe('panel.util', () => {
  describe('nombreDia', () => {
    it('1 es lunes y 7 es domingo', () => {
      expect([1, 2, 3, 4, 5, 6, 7].map(nombreDia)).toEqual(['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']);
    });
  });

  describe('etiquetaHora', () => {
    it('formatea la hora como HH:00', () => {
      expect(etiquetaHora(13)).toBe('13:00');
      expect(etiquetaHora(9)).toBe('09:00');
      expect(etiquetaHora(0)).toBe('00:00');
    });
  });

  describe('etiquetaEvolucion', () => {
    it('por día muestra dd/MM', () => {
      expect(etiquetaEvolucion('2026-11-05', 'dia')).toBe('05/11');
    });

    it('por hora muestra el día y la hora', () => {
      expect(etiquetaEvolucion('2026-11-22 13:00', 'hora')).toBe('22/11 13:00');
    });

    it('por semana dice desde qué día', () => {
      expect(etiquetaEvolucion('2026-11-16', 'semana')).toBe('Semana del 16/11');
    });

    it('por mes muestra el mes abreviado y el año', () => {
      expect(etiquetaEvolucion('2026-01-01', 'mes')).toBe('Ene 2026');
      expect(etiquetaEvolucion('2025-12-14', 'mes')).toBe('Dic 2025');
    });
  });

  describe('tickEvolucion', () => {
    it('por hora el eje solo lleva la hora', () => {
      expect(tickEvolucion('2026-11-22 13:00', 'hora')).toBe('13:00');
    });

    it('por semana el eje lleva solo la fecha de inicio', () => {
      expect(tickEvolucion('2026-11-16', 'semana')).toBe('16/11');
    });

    it('por día y por mes es igual a la etiqueta', () => {
      expect(tickEvolucion('2026-11-05', 'dia')).toBe('05/11');
      expect(tickEvolucion('2026-03-01', 'mes')).toBe('Mar 2026');
    });
  });

  describe('recortarExtremos', () => {
    const f = (hora: number, monto: number, cantidad = monto ? 1 : 0) => ({ hora, monto, cantidad });

    it('quita las filas sin ventas al principio y al final, no las del medio', () => {
      const filas = [f(0, 0), f(1, 0), f(12, 500), f(13, 0), f(14, 300), f(15, 0), f(16, 0)];
      expect(recortarExtremos(filas).map((x) => x.hora)).toEqual([12, 13, 14]);
    });

    it('sin ninguna venta queda vacío', () => {
      expect(recortarExtremos([f(0, 0), f(1, 0)])).toEqual([]);
    });

    it('una fila con cantidad pero monto 0 cuenta como venta', () => {
      expect(recortarExtremos([f(0, 0), f(1, 0, 2), f(2, 0)]).map((x) => x.hora)).toEqual([1]);
    });
  });

  describe('participacion y textoPorcentaje', () => {
    it('calcula la fracción del total', () => {
      expect(participacion(250, 1000)).toBe(0.25);
    });

    it('con total 0 no hay participación', () => {
      expect(participacion(0, 0)).toBeNull();
    });

    it('formatea con coma decimal y un decimal', () => {
      expect(textoPorcentaje(0.5878)).toBe('58,8%');
      expect(textoPorcentaje(1)).toBe('100,0%');
    });

    it('sin valor muestra una raya', () => {
      expect(textoPorcentaje(null)).toBe('—');
    });
  });

  describe('textoVariacion y sentidoVariacion', () => {
    it('baja con signo menos tipográfico', () => {
      expect(textoVariacion(-0.344)).toBe('−34,4%');
      expect(sentidoVariacion(-0.344)).toBe('down');
    });

    it('sube con signo más', () => {
      expect(textoVariacion(0.12)).toBe('+12,0%');
      expect(sentidoVariacion(0.12)).toBe('up');
    });

    it('una variación que redondea a 0 queda neutra y sin signo', () => {
      expect(textoVariacion(-0.0002)).toBe('0,0%');
      expect(sentidoVariacion(-0.0002)).toBeNull();
    });

    it('sin comparación devuelve null', () => {
      expect(textoVariacion(null)).toBeNull();
      expect(sentidoVariacion(null)).toBeNull();
    });
  });

  describe('ordenarPor', () => {
    const filas = [
      { usuario: 'Pedro', monto: 300 },
      { usuario: 'ángela', monto: 100 },
      { usuario: 'María', monto: 300 },
      { usuario: 'Bruno', monto: 200 },
    ];

    it('ordena números de mayor a menor y mantiene el orden original en empates', () => {
      expect(ordenarPor(filas, 'monto', 'desc').map((x) => x.usuario)).toEqual(['Pedro', 'María', 'Bruno', 'ángela']);
    });

    it('ordena textos en español sin importar tildes ni mayúsculas', () => {
      expect(ordenarPor(filas, 'usuario', 'asc').map((x) => x.usuario)).toEqual(['ángela', 'Bruno', 'María', 'Pedro']);
    });

    it('no modifica el arreglo original', () => {
      const copia = [...filas];
      ordenarPor(filas, 'monto', 'asc');
      expect(filas).toEqual(copia);
    });
  });

  describe('tomarTop', () => {
    it('toma los primeros n', () => {
      expect(tomarTop([1, 2, 3, 4], 2)).toEqual([1, 2]);
    });

    it('null es todos', () => {
      expect(tomarTop([1, 2, 3], null)).toEqual([1, 2, 3]);
    });
  });

  describe('textoPeriodo', () => {
    const hoy = '2026-11-22';

    it('hoy', () => {
      expect(textoPeriodo('2026-11-22', '2026-11-22', hoy)).toBe('Hoy');
    });

    it('un día pasado muestra la fecha', () => {
      expect(textoPeriodo('2026-11-02', '2026-11-02', hoy)).toBe('02/11/2026');
    });

    it('un rango corto que termina hoy son los últimos N días', () => {
      expect(textoPeriodo('2026-11-16', '2026-11-22', hoy)).toBe('Últimos 7 días');
      expect(textoPeriodo('2026-10-24', '2026-11-22', hoy)).toBe('Últimos 30 días');
    });

    it('un rango largo o que no termina hoy muestra las fechas', () => {
      expect(textoPeriodo('2026-08-23', '2026-11-22', hoy)).toBe('23/08/2026 – 22/11/2026');
      expect(textoPeriodo('2026-11-01', '2026-11-10', hoy)).toBe('01/11/2026 – 10/11/2026');
    });
  });
});
