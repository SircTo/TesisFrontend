export type TipoMovimientoMateriaPrima = 'ingreso' | 'ajuste';

export interface MovimientoMateriaPrima {
  id: number;
  materia_prima_id: number;
  usuario_id: number | null;
  usuario: string | null;
  tipo: TipoMovimientoMateriaPrima;
  cantidad: number;
  motivo: string | null;
  created_at: string;
}
