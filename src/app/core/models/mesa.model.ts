export type EstadoMesa = 'libre' | 'ocupada' | 'pagando';

export interface Mesa {
  id: number;
  numero: number;
  zona_id: number;
  estado: EstadoMesa;
  activa: boolean;
  // Celda en el plano de su zona; null = sin ubicar (se auto-ubica).
  pos_col: number | null;
  pos_fila: number | null;
  // Productos listos por retirar de la comanda activa (solo en GET /mesas).
  items_listos?: number;
}
