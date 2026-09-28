export type EstadoComanda = 'abierta' | 'en_preparacion' | 'entregada' | 'pagada' | 'anulada';

export interface Comanda {
  id: number;
  mesa_id: number;
  tipo_cliente_id: number | null;
  usuario_id: number;
  estado: EstadoComanda;
  descuento_tipo_cliente_porcentaje: number | string | null;
  propina: number;
  observaciones: string | null;
  created_at: string;
  updated_at: string;
}

export interface ComandaItem {
  id: number;
  producto_id: number;
  producto_nombre: string;
  cantidad: number;
  precio_unitario: number;
  descuento_porcentaje: number | string;
  observaciones: string | null;
  entregado: boolean;
  // Envío al que pertenece (null = aún "Por enviar") y si cocina/barra lo marcó listo.
  envio_id: number | null;
  envio_numero: number | null;
  envio_created_at: string | null;
  listo: boolean;
}

export interface ComandaResumen {
  subtotal: number;
  descuento_tipo_cliente: number;
  total: number;
}

export interface ComandaDetallada extends Comanda {
  items: ComandaItem[];
  resumen: ComandaResumen;
}
