import { textoDaQuantia, lerNumero } from '../metas/quantias';
import { ordemDosNomes, principalDe } from './categorias';
import type { Categoria, Lancamento, Limite, Ocorrencia } from './financas';

export interface DespesaPorPrincipal {
  readonly categoriaId: number;
  readonly nome: string;
  readonly total: number;
}
export interface OrcamentoDoMes {
  readonly categoriaId: number;
  readonly nome: string;
  readonly limite: number;
  readonly gasto: number;
  readonly estouro: boolean;
  readonly largura: number;
}

function somarCentavos(valores: readonly number[]): number {
  return valores.reduce((total, valor) => total + Math.round(valor * 100), 0) / 100;
}

export function totaisDoMes(lancamentos: readonly Lancamento[]): {
  readonly receitas: number;
  readonly despesas: number;
  readonly resultado: number;
} {
  const receitas = somarCentavos(
    lancamentos
      .filter((lancamento) => lancamento.tipo === 'RECEITA')
      .map((lancamento) => lancamento.valor),
  );
  const despesas = somarCentavos(
    lancamentos
      .filter((lancamento) => lancamento.tipo === 'DESPESA')
      .map((lancamento) => lancamento.valor),
  );
  return { receitas, despesas, resultado: Math.round((receitas - despesas) * 100) / 100 };
}

export function despesasPorPrincipal(
  lancamentos: readonly Lancamento[],
  categorias: readonly Categoria[],
): readonly DespesaPorPrincipal[] {
  const porCategoria = new Map<number, number>();
  lancamentos
    .filter((lancamento) => lancamento.tipo === 'DESPESA')
    .forEach((lancamento) => {
      const principal = principalDe(categorias, lancamento.categoriaId);
      if (principal)
        porCategoria.set(
          principal.id,
          (porCategoria.get(principal.id) ?? 0) + Math.round(lancamento.valor * 100),
        );
    });
  return [...porCategoria.entries()]
    .map(([categoriaId, centavos]) => ({
      categoriaId,
      nome: principalDe(categorias, categoriaId)?.nome ?? 'Categoria',
      total: centavos / 100,
    }))
    .sort((a, b) => b.total - a.total || ordemDosNomes(a.nome, b.nome));
}

export function orcamentoDoMes(
  limites: readonly Limite[],
  categorias: readonly Categoria[],
  lancamentos: readonly Lancamento[],
): readonly OrcamentoDoMes[] {
  const gastos = new Map(
    despesasPorPrincipal(lancamentos, categorias).map((linha) => [linha.categoriaId, linha.total]),
  );
  return limites
    .flatMap((limite) => {
      const categoria = categorias.find((item) => item.id === limite.categoriaId);
      if (
        !categoria ||
        categoria.arquivada ||
        categoria.maeId !== null ||
        categoria.tipo !== 'DESPESA'
      )
        return [];
      const gasto = gastos.get(categoria.id) ?? 0;
      return [
        {
          categoriaId: categoria.id,
          nome: categoria.nome,
          limite: limite.limite,
          gasto,
          estouro: gasto > limite.limite,
          largura: Math.min(100, (gasto / limite.limite) * 100),
        },
      ];
    })
    .sort((a, b) => ordemDosNomes(a.nome, b.nome));
}

export function contasAPagar(ocorrencias: readonly Ocorrencia[]): number {
  return somarCentavos(
    ocorrencias
      .filter((ocorrencia) => !ocorrencia.pagamento)
      .map((ocorrencia) => ocorrencia.conta.valor),
  );
}

export function textoDoResultado(valor: number): string {
  return `${valor < 0 ? '−' : ''}${textoDaQuantia('R$', Math.abs(valor))}`;
}

export function valorDoCampo(valor: number): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valor);
}

export { lerNumero };
