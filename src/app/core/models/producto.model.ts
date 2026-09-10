export type AreaProducto = 'cocina' | 'barra';
export type EstadoProducto = 'activo' | 'inactivo';

export interface Producto {
  id: number;
  nombre: string;
  categoria_id: number | null;
  precio: number;
  stock: number;
  stock_minimo: number;
  disponibilidad: boolean;
  area: AreaProducto;
  estado: EstadoProducto;
  fecha_caducidad: string | null;
}

export interface ProductoPorVencer extends Producto {
  vencido: boolean;
}
