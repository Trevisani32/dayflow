export type TipoFinanceiro = 'DESPESA' | 'RECEITA';

export interface UsoDaCategoria {
  readonly lancamentosNoMes: number;
  readonly contasFixas: number;
  readonly limite: number | null;
  readonly emUso: boolean;
}

export interface Categoria {
  readonly id: number;
  readonly espacoId: number;
  readonly tipo: TipoFinanceiro;
  readonly maeId: number | null;
  readonly nome: string;
  readonly arquivada: boolean;
  readonly uso: UsoDaCategoria;
}

export interface Lancamento {
  readonly id: number;
  readonly espacoId: number;
  readonly tipo: TipoFinanceiro;
  readonly valor: number;
  readonly data: string;
  readonly categoriaId: number;
  readonly descricao: string;
  readonly contaFixaId: number | null;
  readonly mesDaConta: string | null;
  readonly criadoEm: string;
  readonly atualizadoEm: string;
}

export interface DadosDoLancamento {
  readonly espacoId: number;
  readonly tipo: TipoFinanceiro;
  readonly valor: number;
  readonly data: string;
  readonly categoriaId: number;
  readonly descricao: string;
}

export interface Pagamento {
  readonly mes: string;
  readonly lancamentoId: number;
  readonly valor: number;
  readonly data: string;
}

export interface ContaFixa {
  readonly id: number;
  readonly espacoId: number;
  readonly descricao: string;
  readonly valor: number;
  readonly valorVaria: boolean;
  readonly categoriaId: number;
  readonly diaVencimento: number;
  readonly primeiroMes: string;
  readonly ultimoMes: string | null;
  readonly pagamentos: readonly Pagamento[];
  readonly criadoEm: string;
  readonly atualizadoEm: string;
}

export interface DadosDaConta {
  readonly descricao: string;
  readonly valor: number;
  readonly valorVaria: boolean;
  readonly categoriaId: number;
  readonly diaVencimento: number;
  readonly ultimoMes: string | null;
}

export interface NovaConta extends DadosDaConta {
  readonly espacoId: number;
  readonly inicio: 'ESTE_MES' | 'PROXIMO_MES';
}

export interface Limite {
  readonly categoriaId: number;
  readonly espacoId: number;
  readonly limite: number;
}

export interface MovimentoDoMes {
  readonly mes: string;
  readonly receitas: number;
  readonly despesas: number;
}

export interface FinancaEncontrada {
  readonly tipo: 'LANCAMENTO' | 'CONTA_FIXA';
  readonly id: number;
  readonly espacoId: number;
  readonly titulo: string;
  readonly data: string | null;
}

export interface Ocorrencia {
  readonly conta: ContaFixa;
  readonly mes: string;
  readonly vencimento: string;
  readonly pagamento: Pagamento | null;
}
