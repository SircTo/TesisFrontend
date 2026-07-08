export type EstadoZona = 'activo' | 'inactivo';

export interface Zona {
  id: number;
  nombre: string;
  descripcion?: string | null;
  estado: EstadoZona;
}
