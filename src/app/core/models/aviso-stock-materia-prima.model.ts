export interface AvisoStockMateriaPrima {
  id: number;
  materia_prima_id: number;
  stock_al_generar: number;
  estado: 'pendiente' | 'resuelto';
  created_at: string;
  resuelto_at: string | null;
}
