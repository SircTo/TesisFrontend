import { Mesa } from '../../core/models/mesa.model';
import { Zona } from '../../core/models/zona.model';

// Cálculos del plano de mesas (cuadrícula de celdas enteras). Funciones puras:
// no tocan el DOM ni modifican los arreglos que reciben.

export interface Celda {
  col: number;
  fila: number;
}

export interface MesaUbicada {
  mesa: Mesa;
  col: number;
  fila: number;
}

export interface Dimensiones {
  cols: number;
  filas: number;
}

export interface PosicionMesa {
  id: number;
  col: number;
  fila: number;
}

export const CELDA_MIN = 64;
// En edición se suma una columna vacía; en un celular, con este mínimo cabe sin scroll.
export const CELDA_MIN_EDICION = 48;
export const CELDA_MAX = 120;
export const GAP_PLANO = 10;
export const COLUMNAS_INICIALES = 4;

const clave = (col: number, fila: number) => `${col},${fila}`;

// Una mesa usa su celda guardada si está libre; las demás (sin posición o con
// la celda ya tomada) van a la primera celda libre, fila por fila.
export function ubicarMesas(mesas: Mesa[]): MesaUbicada[] {
  const ordenadas = [...mesas].sort((a, b) => a.numero - b.numero);
  const ocupadas = new Set<string>();
  const ubicadas: MesaUbicada[] = [];
  const pendientes: Mesa[] = [];

  for (const m of ordenadas) {
    if (m.pos_col !== null && m.pos_fila !== null && !ocupadas.has(clave(m.pos_col, m.pos_fila))) {
      ocupadas.add(clave(m.pos_col, m.pos_fila));
      ubicadas.push({ mesa: m, col: m.pos_col, fila: m.pos_fila });
    } else {
      pendientes.push(m);
    }
  }

  const ancho = Math.max(COLUMNAS_INICIALES, ...ubicadas.map((u) => u.col + 1));
  let i = 0;
  for (const m of pendientes) {
    while (ocupadas.has(clave(i % ancho, Math.floor(i / ancho)))) i++;
    const col = i % ancho;
    const fila = Math.floor(i / ancho);
    ocupadas.add(clave(col, fila));
    ubicadas.push({ mesa: m, col, fila });
  }
  return ubicadas;
}

// extra: filas/columnas vacías que se suman en el borde (modo edición).
export function dimensiones(ubicadas: MesaUbicada[], extra: number): Dimensiones {
  const cols = ubicadas.length ? Math.max(...ubicadas.map((u) => u.col)) + 1 : 1;
  const filas = ubicadas.length ? Math.max(...ubicadas.map((u) => u.fila)) + 1 : 1;
  return { cols: cols + extra, filas: filas + extra };
}

// Tamaño de celda para que todas las columnas quepan en el ancho disponible.
export function tamanoCelda(ancho: number, cols: number, minimo = CELDA_MIN): number {
  if (ancho <= 0) return minimo;
  const celda = Math.floor((ancho - GAP_PLANO * (cols - 1)) / cols);
  return Math.min(CELDA_MAX, Math.max(minimo, celda));
}

// x, y: centro de la mesa arrastrada relativo al origen del plano.
// paso: tamaño de celda + espacio entre celdas.
export function celdaMasCercana(x: number, y: number, paso: number, dim: Dimensiones): Celda {
  const acotar = (v: number, max: number) => Math.min(max, Math.max(0, v));
  return {
    col: acotar(Math.floor(x / paso), dim.cols - 1),
    fila: acotar(Math.floor(y / paso), dim.filas - 1),
  };
}

// Si la celda destino la ocupa otra mesa, ambas intercambian lugar.
export function moverMesa(ubicadas: MesaUbicada[], mesaId: number, destino: Celda): MesaUbicada[] {
  const origen = ubicadas.find((u) => u.mesa.id === mesaId);
  if (!origen) return ubicadas;
  return ubicadas.map((u) => {
    if (u.mesa.id === mesaId) return { ...u, col: destino.col, fila: destino.fila };
    if (u.col === destino.col && u.fila === destino.fila) return { ...u, col: origen.col, fila: origen.fila };
    return u;
  });
}

// Quita las filas y columnas vacías de arriba y de la izquierda.
export function recortar(ubicadas: MesaUbicada[]): MesaUbicada[] {
  if (ubicadas.length === 0) return [];
  const minCol = Math.min(...ubicadas.map((u) => u.col));
  const minFila = Math.min(...ubicadas.map((u) => u.fila));
  return ubicadas.map((u) => ({ ...u, col: u.col - minCol, fila: u.fila - minFila }));
}

// Recarga de mesas durante la edición: conserva la celda de las mesas que siguen
// en la zona (con sus datos frescos), quita las que ya no están y ubica las nuevas
// en celdas libres (su posición guardada se ignora para no desplazar lo movido).
export function sincronizarEdicion(edicion: MesaUbicada[], mesas: Mesa[]): MesaUbicada[] {
  const celdas = new Map(edicion.map((u) => [u.mesa.id, u]));
  return ubicarMesas(
    mesas.map((m) => {
      const u = celdas.get(m.id);
      return { ...m, pos_col: u ? u.col : null, pos_fila: u ? u.fila : null };
    })
  );
}

const enUso = (m: Mesa) => m.estado !== 'libre';

// Zonas con pestaña en el plano: las activas y las inactivas que aún tienen
// mesas ocupadas o pagando, para que ninguna comanda abierta quede fuera de alcance.
export function zonasDelPlano(zonas: Zona[], mesas: Mesa[]): Zona[] {
  return zonas.filter((z) => z.estado === 'activo' || mesas.some((m) => m.zona_id === z.id && enUso(m)));
}

// Mesas que se dibujan en el plano de la zona. En una zona inactiva solo las que
// están en uso (no se deben abrir comandas nuevas en ella).
export function mesasDelPlano(zona: Zona | undefined, mesas: Mesa[]): Mesa[] {
  if (!zona) return [];
  const deZona = mesas.filter((m) => m.zona_id === zona.id);
  return zona.estado === 'activo' ? deZona.filter((m) => m.activa) : deZona.filter(enUso);
}

// Aplica la respuesta de guardar el plano. Esa respuesta no trae items_listos:
// se conserva el que ya tenía cada mesa para que el aviso "N listos" no
// desaparezca hasta el siguiente refresco.
export function fusionarGuardadas(mesas: Mesa[], guardadas: Mesa[]): Mesa[] {
  return mesas.map((m) => {
    const g = guardadas.find((a) => a.id === m.id);
    return g ? { ...g, items_listos: g.items_listos ?? m.items_listos } : m;
  });
}

export function aPosiciones(ubicadas: MesaUbicada[]): PosicionMesa[] {
  return ubicadas.map((u) => ({ id: u.mesa.id, col: u.col, fila: u.fila }));
}
