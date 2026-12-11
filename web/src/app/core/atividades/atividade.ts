export type Coluna = 'A_FAZER' | 'FAZENDO' | 'FEITO';

export type Prioridade = 'BAIXA' | 'MEDIA' | 'ALTA';

export interface ItemDaAtividade {
  readonly id: number;
  readonly texto: string;
  readonly feito: boolean;
}

export interface Atividade {
  readonly id: number;
  readonly espacoId: number;
  readonly titulo: string;
  readonly descricao: string | null;
  readonly prazo: string | null;
  readonly prazoHora: string | null;
  readonly prioridade: Prioridade;
  readonly coluna: Coluna;
  readonly etiquetas: readonly string[];
  readonly itens: readonly ItemDaAtividade[];
  readonly iniciadaEm: string | null;
  readonly concluidaEm: string | null;
  readonly criadoEm: string;
  readonly atualizadoEm: string;
}

export interface DadosDaAtividade {
  readonly titulo: string;
  readonly descricao: string | null;
  readonly prazo: string | null;
  readonly prazoHora: string | null;
  readonly prioridade: Prioridade;
  readonly etiquetas: readonly string[];
}

export interface NovaAtividade {
  readonly espacoId: number;
  readonly titulo: string;
  readonly prazo: string | null;
  readonly prazoHora: string | null;
  readonly prioridade: Prioridade;
}

export interface AtividadeEncontrada {
  readonly id: number;
  readonly espacoId: number;
  readonly titulo: string;
  readonly coluna: Coluna;
}

export const COLUNAS: readonly { readonly chave: Coluna; readonly nome: string }[] = [
  { chave: 'A_FAZER', nome: 'A fazer' },
  { chave: 'FAZENDO', nome: 'Fazendo' },
  { chave: 'FEITO', nome: 'Feito' },
];

export const NOMES_DAS_PRIORIDADES: Readonly<Record<Prioridade, string>> = {
  BAIXA: 'Baixa',
  MEDIA: 'Média',
  ALTA: 'Alta',
};
