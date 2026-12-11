import { Atividade, COLUNAS, Coluna } from './atividade';

export function porColuna(lista: readonly Atividade[]): Record<Coluna, Atividade[]> {
  const colunas: Record<Coluna, Atividade[]> = { A_FAZER: [], FAZENDO: [], FEITO: [] };
  for (const atividade of lista) colunas[atividade.coluna].push(atividade);
  return colunas;
}

export function aplicarMovimento(
  lista: readonly Atividade[],
  id: number,
  coluna: Coluna,
  antesDe: number | null,
  agora: Date,
): Atividade[] {
  const atividade = lista.find((item) => item.id === id);
  if (!atividade) return [...lista];
  const restantes = lista.filter((item) => item.id !== id);
  const instante = agora.toISOString();
  const movida: Atividade = {
    ...atividade,
    coluna,
    iniciadaEm: coluna === 'FAZENDO' ? (atividade.iniciadaEm ?? instante) : atividade.iniciadaEm,
    concluidaEm:
      coluna === 'FEITO' ? (atividade.coluna === 'FEITO' ? atividade.concluidaEm : instante) : null,
  };
  const referencia = restantes.find((item) => item.id === antesDe && item.coluna === coluna);
  const indice = referencia
    ? restantes.indexOf(referencia)
    : restantes.reduce((ultimo, item, atual) => (item.coluna === coluna ? atual + 1 : ultimo), -1) +
      1;
  restantes.splice(indice < 0 ? restantes.length : indice, 0, movida);
  return restantes;
}

export function semEfeito(
  lista: readonly Atividade[],
  id: number,
  coluna: Coluna,
  antesDe: number | null,
): boolean {
  const atividade = lista.find((item) => item.id === id);
  if (!atividade || atividade.coluna !== coluna || antesDe === id)
    return !!atividade && atividade.coluna === coluna;
  const naColuna = lista.filter((item) => item.coluna === coluna);
  const indice = naColuna.findIndex((item) => item.id === id);
  return (
    (antesDe === null && indice === naColuna.length - 1) || naColuna[indice + 1]?.id === antesDe
  );
}

export function movimentoPeloTeclado(
  colunas: Record<Coluna, readonly Atividade[]>,
  id: number,
  tecla: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight',
): { readonly coluna: Coluna; readonly antesDe: number | null } | null {
  const colunaAtual = COLUNAS.find((item) =>
    colunas[item.chave].some((atividade) => atividade.id === id),
  );
  if (!colunaAtual) return null;
  const indiceDaColuna = COLUNAS.findIndex((item) => item.chave === colunaAtual.chave);
  const itens = colunas[colunaAtual.chave];
  const indice = itens.findIndex((atividade) => atividade.id === id);
  if (tecla === 'ArrowUp') {
    return indice > 0 ? { coluna: colunaAtual.chave, antesDe: itens[indice - 1].id } : null;
  }
  if (tecla === 'ArrowDown') {
    return indice < itens.length - 1
      ? { coluna: colunaAtual.chave, antesDe: itens[indice + 2]?.id ?? null }
      : null;
  }
  const destino = COLUNAS[indiceDaColuna + (tecla === 'ArrowRight' ? 1 : -1)];
  return destino ? { coluna: destino.chave, antesDe: null } : null;
}
