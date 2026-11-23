import { colorToken } from '../../shared/graficos/paleta';

/** Colores de los gráficos de paneles, leídos de los tokens CSS (con respaldo si aún no cargan). */
export function colores() {
  return {
    navy: colorToken('--color-navy') || '#1d3557',
    rojo: colorToken('--color-danger') || '#e10717',
    grilla: colorToken('--color-border') || '#e2e8f0',
    tinta: colorToken('--color-ink') || '#0f172a',
    superficie: colorToken('--color-surface') || '#ffffff',
  };
}

/** Tooltip sobrio: fondo tinta, cifras en la fuente mono. */
export function tooltipBase(tinta: string) {
  return {
    backgroundColor: tinta,
    padding: 10,
    cornerRadius: 8,
    boxPadding: 4,
    titleFont: { weight: 600 as const },
    bodyFont: { family: colorToken('--font-mono') || undefined },
  };
}
