import { escalaNavy, montoCompacto } from './paleta';

describe('paleta', () => {
  const navy = '#1d3557';

  beforeEach(() => document.documentElement.style.setProperty('--color-navy', navy));

  it('escalaNavy(1) es solo el navy', () => {
    expect(escalaNavy(1)).toEqual([navy]);
  });

  it('escalaNavy(5) tiene 5 colores distintos y parte en el navy', () => {
    const e = escalaNavy(5);
    expect(e.length).toBe(5);
    expect(new Set(e).size).toBe(5);
    expect(e[0]).toBe(navy);
  });

  it('montoCompacto(1500000) usa coma decimal', () => {
    expect(montoCompacto(1500000)).toContain('1,5');
  });

  it('montoCompacto de un negativo pone el signo menos tipográfico antes del $', () => {
    const t = montoCompacto(-1500000);
    expect(t.startsWith('−$')).toBeTrue();
    expect(t).toContain('1,5');
    expect(t).not.toContain('-');
  });
});
