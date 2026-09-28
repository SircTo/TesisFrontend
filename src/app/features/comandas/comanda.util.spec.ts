import { ComandaItem } from '../../core/models/comanda.model';
import { agruparPorEnvio, estadoItem } from './comanda.util';

const item = (id: number, envio: [number, number] | null, extra: Partial<ComandaItem> = {}): ComandaItem => ({
  id,
  producto_id: id,
  producto_nombre: `P${id}`,
  cantidad: 1,
  precio_unitario: 1000,
  descuento_porcentaje: 0,
  observaciones: null,
  entregado: false,
  envio_id: envio ? envio[0] : null,
  envio_numero: envio ? envio[1] : null,
  envio_created_at: envio ? `2026-09-27T20:0${envio[1]}:00Z` : null,
  listo: false,
  ...extra,
});

describe('comanda.util', () => {
  it('agruparPorEnvio separa lo no enviado y ordena los envíos por número', () => {
    const g = agruparPorEnvio([item(1, [70, 2]), item(2, null), item(3, [60, 1]), item(4, [70, 2])]);
    expect(g.porEnviar.map((i) => i.id)).toEqual([2]);
    expect(g.envios.map((e) => [e.envioId, e.numero, e.items.map((i) => i.id)])).toEqual([
      [60, 1, [3]],
      [70, 2, [1, 4]],
    ]);
  });

  it('agruparPorEnvio conserva la hora de cada envío', () => {
    const g = agruparPorEnvio([item(1, [70, 2]), item(3, [60, 1])]);
    expect(g.envios.map((e) => e.createdAt)).toEqual(['2026-09-27T20:01:00Z', '2026-09-27T20:02:00Z']);
  });

  it('agruparPorEnvio sin productos', () => {
    expect(agruparPorEnvio([])).toEqual({ porEnviar: [], envios: [] });
  });

  it('estadoItem: entregado gana sobre listo, y listo sobre pendiente', () => {
    expect(estadoItem(item(1, [1, 1]))).toBe('pendiente');
    expect(estadoItem(item(1, [1, 1], { listo: true }))).toBe('listo');
    expect(estadoItem(item(1, [1, 1], { listo: true, entregado: true }))).toBe('entregado');
  });
});
