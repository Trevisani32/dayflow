import type { Atividade } from '../atividades/atividade';
import type { Meta } from '../metas/meta';
import { Ocorrencia, Repeticao } from './evento';
import { textoDaQuantia } from '../metas/quantias';

export interface ContaDoCalendario {
  readonly contaId: number;
  readonly mes: string;
  readonly espacoId: number;
  readonly titulo: string;
  readonly data: string;
  readonly valor: number;
  readonly paga: boolean;
}

export interface ItemDoCalendario {
  readonly chave: string;
  readonly tipo: 'evento' | 'prazo' | 'conta' | 'meta';
  readonly id: number;
  readonly espacoId: number;
  readonly titulo: string;
  readonly data: string;
  readonly hora: string | null;
  readonly fim: string | null;
  readonly local: string | null;
  readonly repeticao: Repeticao | null;
  readonly valor?: number;
  readonly paga?: boolean;
}

export interface GrupoDaAgenda {
  readonly chave: string;
  readonly titulo: string | null;
  readonly itens: readonly ItemDoCalendario[];
}

export function compararItens(a: ItemDoCalendario, b: ItemDoCalendario): number {
  const horaA = a.tipo === 'evento' ? (a.hora ?? '') : '';
  const horaB = b.tipo === 'evento' ? (b.hora ?? '') : '';
  return (
    horaA.localeCompare(horaB) ||
    ({ evento: 0, prazo: 1, conta: 2, meta: 3 }[a.tipo] -
      { evento: 0, prazo: 1, conta: 2, meta: 3 }[b.tipo]) ||
    a.titulo.localeCompare(b.titulo, 'pt-BR') ||
    a.id - b.id
  );
}

export function itensDoPeriodo(
  ocorrencias: readonly Ocorrencia[],
  atividades: readonly Atividade[],
  ids: readonly number[],
  de: string,
  ate: string,
  metas: readonly Pick<Meta, 'id' | 'espacoId' | 'titulo' | 'prazo' | 'situacao'>[] = [],
  contas: readonly ContaDoCalendario[] = [],
): ReadonlyMap<string, readonly ItemDoCalendario[]> {
  const selecionados = new Set(ids);
  const porDia = new Map<string, ItemDoCalendario[]>();
  const adicionar = (item: ItemDoCalendario): void => {
    if (!selecionados.has(item.espacoId) || item.data < de || item.data > ate) return;
    const itens = porDia.get(item.data) ?? [];
    itens.push(item);
    porDia.set(item.data, itens);
  };

  ocorrencias.forEach((ocorrencia) =>
    adicionar({
      chave: `evento:${ocorrencia.eventoId}:${ocorrencia.data}`,
      tipo: 'evento',
      id: ocorrencia.eventoId,
      espacoId: ocorrencia.espacoId,
      titulo: ocorrencia.titulo,
      data: ocorrencia.data,
      hora: ocorrencia.inicio,
      fim: ocorrencia.fim,
      local: ocorrencia.local,
      repeticao: ocorrencia.repeticao,
    }),
  );
  atividades.forEach((atividade) => {
    if (!atividade.prazo || atividade.coluna === 'FEITO') return;
    adicionar({
      chave: `prazo:${atividade.id}`,
      tipo: 'prazo',
      id: atividade.id,
      espacoId: atividade.espacoId,
      titulo: atividade.titulo,
      data: atividade.prazo,
      hora: atividade.prazoHora,
      fim: atividade.prazoHora,
      local: null,
      repeticao: null,
    });
  });
  metas.forEach((meta) => {
if (!meta.prazo || meta.situacao === 'CONCLUIDA' || meta.situacao === 'ABANDONADA') return;
    adicionar({ chave: `meta:${meta.id}`, tipo: 'meta', id: meta.id, espacoId: meta.espacoId, titulo: meta.titulo, data: meta.prazo, hora: null, fim: null, local: null, repeticao: null });
  });
  contas.forEach((conta) =>
    adicionar({
      chave: `conta:${conta.contaId}:${conta.mes}`,
      tipo: 'conta',
      id: conta.contaId,
      espacoId: conta.espacoId,
      titulo: conta.titulo,
      data: conta.data,
      hora: null,
      fim: null,
      local: null,
      repeticao: null,
      valor: conta.valor,
      paga: conta.paga,
    }),
  );
  return new Map(
    [...porDia.entries()].map(([data, itens]) => [data, itens.sort(compararItens)] as const),
  );
}

export function rotuloDoItem(item: ItemDoCalendario): string {
  if (item.tipo === 'prazo') return `Prazo: ${item.titulo}`;
  if (item.tipo === 'meta') return `Meta: ${item.titulo}`;
  if (item.tipo === 'conta') return `${item.titulo} ${textoDaQuantia('R$', item.valor ?? 0)}`;
  return item.hora ? `${item.hora} ${item.titulo}` : item.titulo;
}

export function textoDaRepeticao(repeticao: Repeticao): string {
  return {
    DIARIA: 'todo dia',
    SEMANAL: 'toda semana',
    MENSAL: 'todo mês',
    ANUAL: 'todo ano',
  }[repeticao];
}
