import { hoyChile, nombreArchivo, resolverPreset } from './reportes.util';

describe('reportes.util', () => {
  describe('resolverPreset', () => {
    it("'hoy' da el mismo día en desde y hasta", () => {
      expect(resolverPreset('hoy', '2026-10-26')).toEqual({ desde: '2026-10-26', hasta: '2026-10-26' });
    });

    it("'7d' son los 7 días que terminan hoy", () => {
      expect(resolverPreset('7d', '2026-10-26')).toEqual({ desde: '2026-10-20', hasta: '2026-10-26' });
    });

    it("'30d' son los 30 días que terminan hoy", () => {
      expect(resolverPreset('30d', '2026-10-26')).toEqual({ desde: '2026-09-27', hasta: '2026-10-26' });
    });

    it("'3m' parte el día siguiente a hoy menos 3 meses", () => {
      expect(resolverPreset('3m', '2026-10-26')).toEqual({ desde: '2026-07-27', hasta: '2026-10-26' });
    });

    it("'6m' cruza el cambio de año", () => {
      expect(resolverPreset('6m', '2026-03-10').desde).toBe('2025-09-11');
    });

    it("'12m' desde el 28 de febrero parte el 1 de marzo del año anterior", () => {
      expect(resolverPreset('12m', '2026-02-28')).toEqual({ desde: '2025-03-01', hasta: '2026-02-28' });
    });

    it('si el mes de destino es más corto, se ajusta a su último día', () => {
      // 31 de mayo menos 3 meses = 28 de febrero (no 3 de marzo); más un día = 1 de marzo.
      expect(resolverPreset('3m', '2026-05-31').desde).toBe('2026-03-01');
    });
  });

  describe('hoyChile', () => {
    it('devuelve la fecha de Chile en formato YYYY-MM-DD', () => {
      // 02:30 UTC del 27 es todavía el 26 en Santiago (UTC-3 en octubre).
      expect(hoyChile(new Date('2026-10-27T02:30:00Z'))).toBe('2026-10-26');
    });

    it('sin argumento usa la fecha actual', () => {
      expect(hoyChile()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });

  describe('nombreArchivo', () => {
    it('lee el nombre entre comillas de Content-Disposition', () => {
      expect(nombreArchivo('attachment; filename="Reporte-Ventas_2026-10-20_2026-10-26.xlsx"', 'x.xlsx')).toBe(
        'Reporte-Ventas_2026-10-20_2026-10-26.xlsx',
      );
    });

    it('acepta el nombre sin comillas', () => {
      expect(nombreArchivo('attachment; filename=Reporte.xlsx', 'x.xlsx')).toBe('Reporte.xlsx');
    });

    it('sin encabezado usa el nombre por defecto', () => {
      expect(nombreArchivo(null, 'Reporte.xlsx')).toBe('Reporte.xlsx');
    });
  });
});
