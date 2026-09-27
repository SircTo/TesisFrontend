import { ESPERA_AMBAR_MIN, ESPERA_ROJA_MIN, colorEspera, enviosNuevos, minutosDesde } from './kds.util';

describe('kds.util', () => {
  const base = Date.parse('2026-09-27T20:00:00Z');
  const hace = (min: number) => new Date(base - min * 60000).toISOString();

  it('minutosDesde redondea hacia abajo y nunca es negativo', () => {
    expect(minutosDesde(hace(7.9), base)).toBe(7);
    expect(minutosDesde(new Date(base + 60000).toISOString(), base)).toBe(0);
  });

  it('colorEspera: normal, ámbar y rojo según los umbrales', () => {
    expect(colorEspera(hace(ESPERA_AMBAR_MIN - 1), base)).toBe('normal');
    expect(colorEspera(hace(ESPERA_AMBAR_MIN), base)).toBe('ambar');
    expect(colorEspera(hace(ESPERA_ROJA_MIN - 1), base)).toBe('ambar');
    expect(colorEspera(hace(ESPERA_ROJA_MIN), base)).toBe('rojo');
  });

  it('enviosNuevos devuelve solo los que no estaban', () => {
    expect(enviosNuevos([1, 2], [2, 3, 4])).toEqual([3, 4]);
    expect(enviosNuevos([1, 2], [1])).toEqual([]);
  });
});
