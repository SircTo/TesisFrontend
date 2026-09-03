export type TipoPago = 'efectivo' | 'tarjeta' | 'transferencia';
export type TipoMovimiento = 'gasto' | 'retiro';

export interface CajaSesion {
  id: number;
  estado: 'abierta' | 'cerrada';
  monto_inicial: number;
  apertura_usuario_id: number;
  apertura_at: string;
  cierre_usuario_id: number | null;
  cierre_at: string | null;
  observaciones: string | null;
}

export interface PorTipo {
  efectivo: number;
  tarjeta: number;
  transferencia: number;
}

export interface Arqueo {
  numero: number;
  apertura: { fecha: string; responsable_id: number; monto_inicial: number };
  cierre: { fecha: string; responsable_id: number } | null;
  ingresos: {
    total: number;
    ventas: { total: number; por_tipo: PorTipo };
    propinas: { total: number; por_tipo: PorTipo };
    por_tipo: PorTipo;
  };
  egresos: {
    total: number;
    gastos: { total: number; por_tipo: PorTipo };
    retiros: { total: number; por_tipo: PorTipo };
    por_tipo: PorTipo;
  };
  teorico: { total: number; por_tipo: PorTipo };
  contado: { total: number; por_tipo: PorTipo } | null;
  diferencia: { total: number; por_tipo: PorTipo } | null;
  observaciones: string | null;
}

export interface UltimoCierre {
  numero: number;
  cierre_at: string;
  monto_contado_efectivo: number | null;
}

export interface CajaActual {
  sesion: CajaSesion | null;
  arqueo?: Arqueo;
  ultimoCierre?: UltimoCierre | null;
}

export interface CajaMovimiento {
  id: number;
  caja_sesion_id: number;
  tipo: TipoMovimiento;
  tipo_pago: TipoPago;
  monto: number;
  descripcion: string | null;
  usuario_id: number;
  created_at: string;
  tiene_adjunto: boolean;
}

export interface ConteoInput {
  tipo_pago: TipoPago;
  monto_contado: number;
}

export interface NuevoMovimiento {
  tipo: TipoMovimiento;
  tipo_pago?: TipoPago;
  monto: number;
  descripcion?: string;
}
