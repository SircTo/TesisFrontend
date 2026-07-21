export type TipoMovimientoStock = 'ingreso' | 'ajuste' | 'venta';

export interface MovimientoStock {
  id: number;
  producto_id: number;
  usuario_id: number | null;
  usuario: string | null;
  tipo: TipoMovimientoStock;
  cantidad: number;
  motivo: string | null;
  created_at: string;
}
