export type EstadoMateriaPrima = 'activo' | 'inactivo';

export interface MateriaPrima {
  id: number;
  nombre: string;
  unidad_medida: string;
  stock: number;
  stock_minimo: number;
  estado: EstadoMateriaPrima;
  fecha_caducidad: string | null;
}

export interface MateriaPrimaPorVencer extends MateriaPrima {
  vencido: boolean;
}
