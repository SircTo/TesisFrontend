/**
 * Dónde abrir el panel desplegable de un control (select, calendario, selector de mes)
 * para que no se salga de la pantalla: alineado a la derecha del control si no cabe
 * hacia la derecha, y hacia arriba solo si abajo no cabe y arriba sí cabe completo
 * (descontando la cabecera fija, marcada con el atributo data-cabecera-fija).
 */
export interface PosicionPanel {
  derecha: boolean;
  arriba: boolean;
}

const MARGEN = 8;

export function calcularPosicionPanel(control: HTMLElement, anchoPanel: number, altoPanel: number): PosicionPanel {
  const r = control.getBoundingClientRect();
  const derecha = r.left + anchoPanel > window.innerWidth - MARGEN && r.right - anchoPanel >= MARGEN;

  const cabecera = document.querySelector('[data-cabecera-fija]');
  const tope = cabecera ? cabecera.getBoundingClientRect().bottom : 0;
  const espacioAbajo = window.innerHeight - r.bottom;
  const espacioArriba = r.top - tope;
  const arriba = espacioAbajo < altoPanel + MARGEN && espacioArriba >= altoPanel + MARGEN;
  return { derecha, arriba };
}
