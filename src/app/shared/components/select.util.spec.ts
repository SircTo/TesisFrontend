import { filtrarOpciones } from './select.util';

describe('filtrarOpciones', () => {
  const opciones = [
    { value: 1, label: 'Pisco sour' },
    { value: 2, label: 'Lomo a lo pobre' },
    { value: 3, label: 'Café cortado' },
    { value: 4, label: 'Ñoquis al pesto' },
  ];

  it('sin texto entrega todas las opciones', () => {
    expect(filtrarOpciones(opciones, '')).toEqual(opciones);
    expect(filtrarOpciones(opciones, '   ')).toEqual(opciones);
  });

  it('busca en cualquier parte del texto, sin distinguir mayúsculas', () => {
    expect(filtrarOpciones(opciones, 'POBRE').map((o) => o.value)).toEqual([2]);
    expect(filtrarOpciones(opciones, 'o').map((o) => o.value)).toEqual([1, 2, 3, 4]);
  });

  it('ignora tildes en ambos lados, pero distingue la ñ', () => {
    expect(filtrarOpciones(opciones, 'cafe').map((o) => o.value)).toEqual([3]);
    expect(filtrarOpciones(opciones, 'pésto').map((o) => o.value)).toEqual([4]);
    expect(filtrarOpciones(opciones, 'noquis')).toEqual([]);
    expect(filtrarOpciones(opciones, 'ñoq').map((o) => o.value)).toEqual([4]);
  });

  it('sin coincidencias entrega una lista vacía', () => {
    expect(filtrarOpciones(opciones, 'xyz')).toEqual([]);
  });
});
