import { ComandaItem } from '../../core/models/comanda.model';

export interface GrupoEnvio {
  envioId: number;
  numero: number;
  items: ComandaItem[];
}

// Productos por enviar (editables) y cada envío con sus productos, en orden.
export function agruparPorEnvio(items: ComandaItem[]): { porEnviar: ComandaItem[]; envios: GrupoEnvio[] } {
  const porEnviar: ComandaItem[] = [];
  const grupos = new Map<number, GrupoEnvio>();
  for (const it of items) {
    if (it.envio_id === null) {
      porEnviar.push(it);
      continue;
    }
    let g = grupos.get(it.envio_id);
    if (!g) {
      g = { envioId: it.envio_id, numero: it.envio_numero ?? 0, items: [] };
      grupos.set(it.envio_id, g);
    }
    g.items.push(it);
  }
  return { porEnviar, envios: [...grupos.values()].sort((a, b) => a.numero - b.numero) };
}

export type EstadoItem = 'pendiente' | 'listo' | 'entregado';

export function estadoItem(it: ComandaItem): EstadoItem {
  if (it.entregado) return 'entregado';
  return it.listo ? 'listo' : 'pendiente';
}
