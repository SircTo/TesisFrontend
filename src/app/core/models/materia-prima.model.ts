export type EstadoMateriaPrima = 'activo' | 'inactivo';

export interface MateriaPrima {
  id: number;
  nombre: string;
  unidad_medida: string;
  stock: number;
  stock_minimo: number;
  estado: EstadoMateriaPrima;
}
