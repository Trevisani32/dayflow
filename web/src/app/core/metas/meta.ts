export type Ilustracao = 'MONTANHA' | 'CASA';
export type Medida = 'ETAPAS' | 'NUMERO';
export type SituacaoDaMeta = 'ATIVA' | 'PAUSADA' | 'CONCLUIDA' | 'ABANDONADA';

export interface Sonho {
  readonly id: number;
  readonly espacoId: number;
  readonly nome: string;
  readonly descricao: string | null;
  readonly ilustracao: Ilustracao;
  readonly criadoEm: string;
  readonly atualizadoEm: string;
}

export interface EtapaDaMeta { readonly id: number; readonly texto: string; readonly feito: boolean }

export interface Meta {
  readonly id: number;
  readonly espacoId: number;
  readonly sonhoId: number | null;
  readonly titulo: string;
  readonly prazo: string | null;
  readonly medida: Medida;
  readonly situacao: SituacaoDaMeta;
  readonly unidade: string | null;
  readonly alvo: number | null;
  readonly valorAtual: number | null;
  readonly etapas: readonly EtapaDaMeta[];
  readonly criadoEm: string;
  readonly atualizadoEm: string;
}

export interface RegistroDaMeta { readonly id: number; readonly data: string; readonly valor: number }
export interface MetaComRegistros { readonly meta: Meta; readonly registros: readonly RegistroDaMeta[] }

export interface NovaMeta {
  readonly espacoId: number;
  readonly titulo: string;
  readonly prazo: string | null;
  readonly sonhoId: number | null;
  readonly medida: Medida;
  readonly etapas?: readonly string[];
  readonly unidade?: string;
  readonly alvo?: number;
  readonly valorInicial?: number;
}

export interface DadosDaMeta {
  readonly espacoId: number;
  readonly titulo: string;
  readonly prazo: string | null;
  readonly sonhoId: number | null;
  readonly unidade?: string;
  readonly alvo?: number;
}

export interface DadosDoSonho {
  readonly espacoId: number;
  readonly nome: string;
  readonly descricao: string | null;
  readonly ilustracao: Ilustracao;
}

export interface MetaEncontrada {
  readonly tipo: 'META' | 'SONHO';
  readonly id: number;
  readonly espacoId: number;
  readonly titulo: string;
  readonly situacao: SituacaoDaMeta | null;
}

export const SITUACOES: readonly { readonly chave: SituacaoDaMeta; readonly nome: string }[] = [
  { chave: 'ATIVA', nome: 'Ativa' },
  { chave: 'PAUSADA', nome: 'Pausada' },
  { chave: 'CONCLUIDA', nome: 'Concluída' },
  { chave: 'ABANDONADA', nome: 'Abandonada' },
];
