/** Paleta de gráficos: navy como serie principal, escala tonal de navy y gris para "Otros". */

export const GRIS_OTROS = '#cbd5e1';

/** Lee un token CSS de :root, p. ej. colorToken('--color-navy'). */
export function colorToken(nombre: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
}

function aRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function aHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

/** n tonos del navy al gris claro (--color-muted-2), interpolados linealmente. */
export function escalaNavy(n: number): string[] {
  const navy = colorToken('--color-navy') || '#1d3557';
  const fin = colorToken('--color-muted-2') || '#94a3b8';
  if (n <= 1) return n === 1 ? [navy] : [];
  const a = aRgb(navy);
  const b = aRgb(fin);
  return Array.from({ length: n }, (_, i) => {
    if (i === 0) return navy;
    const t = i / (n - 1);
    return aHex([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
  });
}

const FORMATO_COMPACTO = new Intl.NumberFormat('es-CL', { notation: 'compact', maximumFractionDigits: 1 });

/** 1500000 → '$1,5 M'; los negativos con el signo menos tipográfico antes del $ ('−$1,5 M'). */
export function montoCompacto(v: number): string {
  const texto = '$' + FORMATO_COMPACTO.format(Math.abs(v));
  return v < 0 ? '−' + texto : texto;
}
