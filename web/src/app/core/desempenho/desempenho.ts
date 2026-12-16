import type { Meta } from '../metas/meta';

export interface AtividadeConcluida {
  readonly id: number;
  readonly espacoId: number;
  readonly titulo: string;
  readonly prazo: string | null;
  readonly etiquetas: readonly string[];
  readonly iniciadaEm: string | null;
  readonly concluidaEm: string;
  readonly criadoEm: string;
}

export type Periodo = 4 | 12;

export interface Janela {
  readonly indice: number;
  readonly inicio: string;
  readonly fim: string;
  readonly atual: boolean;
  readonly curto: string;
  readonly longo: string;
}

export interface Entrega {
  readonly atividade: AtividadeConcluida;
  readonly noPrazo: boolean;
  readonly dias: number;
  readonly area: string;
}

export interface DiaDoItem {
  readonly data: string;
  readonly semana: number;
  readonly minutosRegistrados: number;
  readonly minutosDeReuniao: number;
  readonly entregas: readonly Entrega[];
}

export interface Agregado {
  readonly horas: number;
  readonly concluidas: number;
  readonly noPrazo: number;
  readonly diasParaConcluir: number | null;
  readonly diasComHoras: number;
  readonly entregas: readonly Entrega[];
}

export interface ResumoDoItem {
  readonly periodo: Agregado;
  readonly anterior: Agregado | null;
  readonly semanas: readonly (Agregado & { readonly indice: number })[];
  readonly porDia: readonly { readonly dia: number; readonly minutos: number; readonly ocorrencias: number }[];
  readonly sequencia: number;
  readonly fimDeSemana: number;
}

export interface LinhaDeTempo {
  readonly chave: string;
  readonly nome: string;
  readonly horas: number;
}

export interface Delta {
  readonly texto: string;
  readonly classe: 'bom' | 'ruim' | 'neutro';
}

export interface Destaque {
  readonly icone: string;
  readonly partes: readonly { readonly texto: string; readonly forte: boolean }[];
}

export interface MetaNoRitmo {
  readonly meta: Meta;
  readonly progresso: number;
  readonly esperado: number | null;
  readonly ok: boolean;
}
