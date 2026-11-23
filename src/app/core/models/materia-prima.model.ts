export type EstadoMateriaPrima = 'activo' | 'inactivo';

export interface MateriaPrima {
  id: number;
  nombre: string;
  unidad_medida: string;
  stock: number;
  stock_minimo: number;
  estado: EstadoMateriaPrima;
  fecha_caducidad: string | null;
  /** Costo por unidad de medida (opcional). */
  costo_unitario?: number | null;
}

export interface MateriaPrimaPorVencer extends MateriaPrima {
  vencido: boolean;
}
