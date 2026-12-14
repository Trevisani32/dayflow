import { Lista } from './lista';

export function aplicarMovimentoDoItem(
  lista: Lista,
  itemId: number,
  antesDe: number | null,
): Lista {
  if (itemId === antesDe) return lista;
  const indice = lista.itens.findIndex((item) => item.id === itemId);
  if (indice < 0) return lista;
  const itens = [...lista.itens];
  const [item] = itens.splice(indice, 1);
  if (antesDe !== null) {
    const destino = itens.findIndex((atual) => atual.id === antesDe);
    if (destino < 0) return lista;
    itens.splice(destino, 0, item);
  } else {
    itens.push(item);
  }
  return { ...lista, itens };
}

export function desmarcarTodos(lista: Lista): Lista {
  return { ...lista, itens: lista.itens.map((item) => ({ ...item, feito: false })) };
}

export function ordenarListas(listas: readonly Lista[]): Lista[] {
  return [...listas].sort(
    (a, b) => Date.parse(b.criadoEm) - Date.parse(a.criadoEm) || b.id - a.id,
  );
}
