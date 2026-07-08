export type EstadoCategoria = 'activo' | 'inactivo';

export interface Categoria {
  id: number;
  nombre: string;
  estado: EstadoCategoria;
}
