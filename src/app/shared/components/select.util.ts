// Para buscar: minúsculas y sin tildes ("café" = "cafe"), pero la ñ se mantiene ("ñoquis" ≠ "noquis").
function normalizar(texto: string): string {
  return texto
    .toLocaleLowerCase('es')
    .replace(/ñ/g, '\u0001')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0001/g, 'ñ');
}

/** Opciones cuya etiqueta contiene el texto buscado (sin texto, todas). */
export function filtrarOpciones<T extends { label: string }>(opciones: T[], texto: string): T[] {
  const buscado = normalizar(texto.trim());
  if (!buscado) return opciones;
  return opciones.filter((o) => normalizar(o.label).includes(buscado));
}
