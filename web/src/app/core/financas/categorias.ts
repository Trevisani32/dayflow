import { nomeNormalizado } from '../../shared/validadores/validadores';
import type { Categoria, TipoFinanceiro } from './financas';

export interface CategoriaNaArvore {
  readonly categoria: Categoria;
  readonly nivel: 0 | 1;
  readonly nomeCompleto: string;
}

export interface OpcaoDeCategoria {
  readonly id: number;
  readonly rotulo: string;
}

export function chaveDoNome(nome: string): string {
  return nomeNormalizado(nome.replace(/\s+/gu, ' '));
}

export function ordemDosNomes(a: string, b: string): number {
  return a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });
}

function ordenar(categorias: readonly Categoria[]): readonly Categoria[] {
  return [...categorias].sort((a, b) => ordemDosNomes(a.nome, b.nome) || a.id - b.id);
}

export function nomeCompleto(categorias: readonly Categoria[], id: number): string {
  const categoria = categorias.find((item) => item.id === id);
  if (!categoria) return 'Categoria';
  if (categoria.maeId === null) return categoria.nome;
  return `${categorias.find((item) => item.id === categoria.maeId)?.nome ?? 'Categoria'} › ${categoria.nome}`;
}

export function arvore(
  categorias: readonly Categoria[],
  tipo: TipoFinanceiro,
  arquivadas: boolean,
): readonly CategoriaNaArvore[] {
  const doTipo = categorias.filter((categoria) => categoria.tipo === tipo);
  const principais = ordenar(
    doTipo.filter((categoria) => categoria.maeId === null && categoria.arquivada === arquivadas),
  );
  const resultado: CategoriaNaArvore[] = [];
  const incluidas = new Set<number>();
  principais.forEach((principal) => {
    resultado.push({ categoria: principal, nivel: 0, nomeCompleto: principal.nome });
    incluidas.add(principal.id);
    ordenar(
      doTipo.filter((filha) => filha.maeId === principal.id && filha.arquivada === arquivadas),
    ).forEach((filha) => {
      resultado.push({
        categoria: filha,
        nivel: 1,
        nomeCompleto: `${principal.nome} › ${filha.nome}`,
      });
      incluidas.add(filha.id);
    });
  });
  ordenar(
    doTipo.filter(
      (categoria) =>
        categoria.maeId !== null &&
        categoria.arquivada === arquivadas &&
        !incluidas.has(categoria.id),
    ),
  ).forEach((filha) => {
    resultado.push({
      categoria: filha,
      nivel: 1,
      nomeCompleto: nomeCompleto(categorias, filha.id),
    });
  });
  return resultado;
}

export function opcoesDeCategoria(
  categorias: readonly Categoria[],
  tipo: TipoFinanceiro,
  atual: number | null,
): readonly OpcaoDeCategoria[] {
  const ativas = arvore(categorias, tipo, false);
  const opcoes = ativas.map(({ categoria, nivel }) => ({
    id: categoria.id,
    rotulo: `${nivel ? ' ' : ''}${categoria.nome}`,
  }));
  const categoriaAtual =
    atual === null ? null : (categorias.find((categoria) => categoria.id === atual) ?? null);
  if (categoriaAtual && !opcoes.some((opcao) => opcao.id === categoriaAtual.id)) {
    return [
      { id: categoriaAtual.id, rotulo: nomeCompleto(categorias, categoriaAtual.id) },
      ...opcoes,
    ];
  }
  return opcoes;
}

export function principalDe(categorias: readonly Categoria[], id: number): Categoria | null {
  const categoria = categorias.find((item) => item.id === id) ?? null;
  if (!categoria) return null;
  return categoria.maeId === null
    ? categoria
    : (categorias.find((item) => item.id === categoria.maeId) ?? null);
}

export function ativaComNome(
  categorias: readonly Categoria[],
  tipo: TipoFinanceiro,
  nome: string,
): Categoria | null {
  const chave = chaveDoNome(nome);
  return (
    categorias.find(
      (categoria) =>
        categoria.tipo === tipo &&
        categoria.maeId === null &&
        !categoria.arquivada &&
        chaveDoNome(categoria.nome) === chave,
    ) ?? null
  );
}
