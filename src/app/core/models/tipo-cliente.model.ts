export type EstadoTipoCliente = 'activo' | 'inactivo';

export interface TipoCliente {
  id: number;
  nombre: string;
  // La API lo entrega como texto (NUMERIC, p.ej. "10.00"); se muestra tal cual.
  porcentaje_descuento: number | string;
  estado: EstadoTipoCliente;
}
