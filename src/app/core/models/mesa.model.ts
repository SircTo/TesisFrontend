export type EstadoMesa = 'libre' | 'ocupada' | 'pagando';

export interface Mesa {
  id: number;
  numero: number;
  zona_id: number;
  estado: EstadoMesa;
  activa: boolean;
}
