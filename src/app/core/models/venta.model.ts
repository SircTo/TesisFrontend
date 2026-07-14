import { ComandaItem } from './comanda.model';

export type TipoPago = 'efectivo' | 'tarjeta' | 'transferencia';

export interface Pago {
  id: number;
  venta_id: number;
  tipo_pago: TipoPago;
  monto: number;
}

export interface Venta {
  id: number;
  comanda_id: number;
  usuario_id: number;
  subtotal: number;
  descuento_total: number;
  propina: number;
  total: number;
  created_at: string;
}

export interface VentaDetallada extends Venta {
  pagos: Pago[];
  items: ComandaItem[];
}
