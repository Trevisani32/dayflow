export type Repeticao = 'DIARIA' | 'SEMANAL' | 'MENSAL' | 'ANUAL';

export interface Evento {
  readonly id: number;
  readonly espacoId: number;
  readonly titulo: string;
  readonly data: string;
  readonly inicio: string | null;
  readonly fim: string | null;
  readonly local: string | null;
  readonly descricao: string | null;
  readonly repeticao: Repeticao | null;
  readonly repeteAte: string | null;
  readonly criadoEm: string;
  readonly atualizadoEm: string;
}

export interface DadosDoEvento {
  readonly espacoId: number;
  readonly titulo: string;
  readonly data: string;
  readonly inicio: string | null;
  readonly fim: string | null;
  readonly local: string | null;
  readonly descricao: string | null;
  readonly repeticao: Repeticao | null;
  readonly repeteAte: string | null;
}

export interface Ocorrencia {
  readonly eventoId: number;
  readonly espacoId: number;
  readonly titulo: string;
  readonly data: string;
  readonly inicio: string | null;
  readonly fim: string | null;
  readonly local: string | null;
  readonly repeticao: Repeticao | null;
}

export interface EventoEncontrado {
  readonly id: number;
  readonly espacoId: number;
  readonly titulo: string;
  readonly dia: string;
}

export const NOMES_DAS_REPETICOES: Readonly<Record<Repeticao, string>> = {
  DIARIA: 'Todo dia',
  SEMANAL: 'Toda semana',
  MENSAL: 'Todo mês',
  ANUAL: 'Todo ano',
};
